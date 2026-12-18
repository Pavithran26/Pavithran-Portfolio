import test from 'node:test';
import assert from 'node:assert/strict';
import { RAGService, RAG_HEALTH_STATE } from '../src/services/ragService.js';

test('RAGService.warmup deduplicates concurrent pings, retries transient failures, and notifies subscribers', async t => {
  RAGService.resetHealthState();
  t.after(() => RAGService.resetHealthState());

  const observedStates = [];
  const unsubscribe = RAGService.subscribeHealth(state => observedStates.push(state));
  t.after(unsubscribe);

  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, '/api/v1/health');
    attempts += 1;
    if (attempts === 1) {
      return { ok: false, status: 503, statusText: 'Service Unavailable' };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok' })
    };
  });

  const firstRun = RAGService.warmup({ retries: 2, retryDelayMs: 5, timeoutMs: 200 });
  const duplicateRun = RAGService.warmup({ retries: 2, retryDelayMs: 5, timeoutMs: 200 });
  assert.equal(firstRun, duplicateRun);

  const result = await firstRun;
  assert.equal(result.ok, true);
  assert.equal(result.state, RAG_HEALTH_STATE.READY);
  assert.equal(RAGService.isReady(), true);
  assert.equal(attempts, 2);
  assert.deepEqual(observedStates, [
    RAG_HEALTH_STATE.IDLE,
    RAG_HEALTH_STATE.WARMING,
    RAG_HEALTH_STATE.READY
  ]);
});

test('RAGService.warmup transitions cleanly to offline after exhausting retries', async t => {
  RAGService.resetHealthState();
  t.after(() => RAGService.resetHealthState());

  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Network offline');
  });

  const result = await RAGService.warmup({ retries: 2, retryDelayMs: 5, timeoutMs: 200 });
  assert.equal(result.ok, false);
  assert.equal(result.state, RAG_HEALTH_STATE.OFFLINE);
  assert.equal(RAGService.isWarming(), false);
});

test('RAGService.query waits cleanly when warmup is in flight and serves live answer once ready', async t => {
  RAGService.resetHealthState();
  t.after(() => RAGService.resetHealthState());

  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
    calls.push(url);
    if (url.endsWith('/api/v1/health')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok' })
      };
    }
    assert.equal(url, '/api/v1/rag/query');
    assert.deepEqual(JSON.parse(options.body), { query: 'Who is Pavithran?', top_k: 4 });
    return {
      ok: true,
      status: 200,
      json: async () => ({ answer: 'Forward Deployed Engineer at OWLSure.', sources: [] })
    };
  });

  RAGService.warmup({ retries: 1, timeoutMs: 200 });
  const response = await RAGService.query('Who is Pavithran?', 4);
  assert.equal(response.answer, 'Forward Deployed Engineer at OWLSure.');
  assert.deepEqual(calls, ['/api/v1/health', '/api/v1/rag/query']);
});

test('RAGService.query returns polite out-of-scope apology instead of unrelated chunks when offline', async t => {
  RAGService.resetHealthState();
  t.after(() => RAGService.resetHealthState());

  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Network offline');
  });

  const response = await RAGService.query('What is the weather on Mars tomorrow?', 4);
  assert.match(response.answer, /sorry/i);
  assert.match(response.answer, /soon as possible/i);
  assert.deepEqual(response.sources, []);
});
