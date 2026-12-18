/**
 * ragService.js
 * Client service to query the FastAPI LangChain RAG backend with a grounded
 * local knowledge-base retriever fallback from verified portfolio data.
 */
import { PORTFOLIO_DATA } from '../data/portfolioData.js';
import { PROJECTS_DATA } from '../data/projectsData.js';
import { PRODUCTION_CORE_STACK, SKILLS_CATEGORIES } from '../data/skillsData.js';

const getApiBase = () => {
  const envUrl = import.meta.env?.VITE_API_BASE_URL;
  return envUrl ? envUrl.replace(/\/$/, '') : '';
};

const isLocalDevHost = () =>
  typeof window !== 'undefined' &&
  /^(localhost|127\.0\.0\.1)$/i.test(window.location?.hostname || '');

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const RAG_HEALTH_STATE = Object.freeze({
  IDLE: 'idle',
  WARMING: 'warming',
  READY: 'ready',
  OFFLINE: 'offline'
});

let healthState = RAG_HEALTH_STATE.IDLE;
let warmupPromise = null;
const healthListeners = new Set();

function notifyHealthListeners() {
  for (const listener of healthListeners) {
    try {
      listener(healthState);
    } catch {
      // Ignore subscriber errors so health state propagation stays resilient.
    }
  }
}

function setHealthState(nextState) {
  if (healthState === nextState) return;
  healthState = nextState;
  notifyHealthListeners();
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'did', 'do', 'does',
  'for', 'from', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or',
  'tell', 'that', 'the', 'this', 'to', 'what', 'when', 'where', 'which', 'who',
  'why', 'with', 'you', 'your', 'about', 'pavithran', 'pavi', 'dawn', 'tobi'
]);

const tokenize = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9.#+]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));

const INTENT_RULES = [
  { pattern: /\b(hi|hello|hey|who|about|bio|intro|yourself|background)\b/i, tags: ['bio', 'experience'] },
  { pattern: /\b(work|experience|job|role|company|owlsure|valuemomentum|adhoc|career|fde)\b/i, tags: ['experience'] },
  { pattern: /\b(project|projects|built|build|clansure|companion|sattam|erp|prismiq|rag|ai)\b/i, tags: ['project', 'bio'] },
  { pattern: /\b(skill|skills|stack|tech|technology|language|python|c#|dotnet|react|fastapi|langchain|pgvector|docker)\b/i, tags: ['skills', 'project'] },
  { pattern: /\b(education|college|school|degree|msc|bsc|ngp|psg|kongu|vellampatti|study)\b/i, tags: ['education'] },
  { pattern: /\b(award|awards|achievement|hackathon|kalam|mission|winner|prize|recognition)\b/i, tags: ['achievement'] },
  { pattern: /\b(cert|certificate|certification|anthropic|mcp|claude|training|java)\b/i, tags: ['certification'] },
  { pattern: /\b(contact|email|mail|mobile|phone|number|numbers|whatsapp|call|github|linkedin|leetcode|reach|hire|website|available|availability|freelance)\b/i, tags: ['contact', 'bio'] },
  { pattern: /\b(goal|goals|future|ambition|roadmap|hobby|hobbies|game|games|gaming|play|racing|anime|movie|movies|series|show|shows|watch|watched|dj|fan|follow|follows|inspire|inspiration|nature|apj|kalam|vallalar|ramalinga|adigalar|food|eat|curd|buttermilk|interest|interests|like|likes|philosophy|naruto|tobi|language|languages|tamil|english|city)\b/i, tags: ['ambition', 'interests', 'bio'] }
];

let cachedDocs = null;

function buildKnowledgeDocs() {
  if (cachedDocs) return cachedDocs;
  const docs = [];

  docs.push({
    tag: 'bio',
    title: `${PORTFOLIO_DATA.name} — Profile Overview`,
    snippet: `${PORTFOLIO_DATA.role} · Software Engineer at ${PORTFOLIO_DATA.experience?.[0]?.company || 'OWLSure'}. Based in ${PORTFOLIO_DATA.workCity || PORTFOLIO_DATA.location}.`,
    body: [
      `**${PORTFOLIO_DATA.name}** is a **Software Engineer at ${PORTFOLIO_DATA.experience?.[0]?.company || 'OWLSure'}** (while **${PORTFOLIO_DATA.role}** is his independent/personal engineering identity, unrelated to OWLSure).`,
      `- **Work City & Hometown**: ${PORTFOLIO_DATA.workCity || PORTFOLIO_DATA.location} (Hometown: ${PORTFOLIO_DATA.hometown})`,
      `- **Languages**: ${(PORTFOLIO_DATA.languages || ['Tamil', 'English']).join(', ')}`,
      `- **Availability**: ${PORTFOLIO_DATA.availability || 'Open to freelance, consulting, and hackathon mentoring'}`,
      `- **About Tobi**: Named after Tobi from *Naruto*, whom Pavithran admires.`
    ].join('\n'),
    searchText: `${PORTFOLIO_DATA.name} ${PORTFOLIO_DATA.role} ${PORTFOLIO_DATA.tagline} ${PORTFOLIO_DATA.workCity || ''} ${PORTFOLIO_DATA.location} ${PORTFOLIO_DATA.hometown} tamil english open freelance consulting naruto tobi`
  });

  (PORTFOLIO_DATA.experience || []).forEach((job) => {
    docs.push({
      tag: 'experience',
      title: `${job.role} · ${job.company}`,
      snippet: `${job.period} · ${job.location}`,
      body: [
        `**${job.role}** at **${job.company}** (${job.period})`,
        `- **Location / Domain**: ${job.location} — ${job.domain}`,
        ...(job.projects?.length ? [`- **Projects**: ${job.projects.join(', ')}`] : []),
        ...(job.responsibilities || []).slice(0, 3).map((item) => `- ${item}`)
      ].join('\n'),
      searchText: `${job.role} ${job.company} ${job.period} ${job.domain} ${(job.projects || []).join(' ')} ${(job.responsibilities || []).join(' ')}`
    });
  });

  (PROJECTS_DATA || []).forEach((project) => {
    docs.push({
      tag: 'project',
      title: `${project.title} — ${project.badge || project.category}`,
      snippet: project.tagline || project.overview,
      body: [
        `**${project.title}** — *${project.tagline}*`,
        project.overview,
        `- **Stack**: ${(project.technologies || []).slice(0, 8).join(', ')}`,
        ...(project.highlights || []).slice(0, 2).map((h) => `- ${h}`),
        ...(project.liveUrl ? [`- **Live URL**: ${project.liveUrl}`] : [])
      ].join('\n'),
      searchText: `${project.title} ${project.tagline} ${project.category} ${project.overview} ${(project.technologies || []).join(' ')} ${(project.highlights || []).join(' ')}`
    });
  });

  (PORTFOLIO_DATA.education || []).forEach((edu) => {
    docs.push({
      tag: 'education',
      title: `${edu.institution} (${edu.badge})`,
      snippet: `${edu.degree} · ${edu.period}`,
      body: [
        `**${edu.institution}** — ${edu.degree} (${edu.period})`,
        ...(edu.location ? [`- **Location**: ${edu.location}`] : []),
        `- ${edu.highlights}`
      ].join('\n'),
      searchText: `${edu.institution} ${edu.degree} ${edu.period} ${edu.location || ''} ${edu.badge} ${edu.highlights}`
    });
  });

  (PORTFOLIO_DATA.achievements || []).forEach((ach) => {
    docs.push({
      tag: 'achievement',
      title: ach.title,
      snippet: `${ach.organization} · ${ach.date}`,
      body: `**${ach.title}** (${ach.organization}, ${ach.date})\n- ${ach.description}`,
      searchText: `${ach.title} ${ach.organization} ${ach.date} ${ach.location} ${ach.description}`
    });
  });

  docs.push({
    tag: 'certification',
    title: 'Anthropic, Technical & Training Certifications',
    snippet: `${(PORTFOLIO_DATA.certificationsPdf || []).length} Anthropic certifications + HP LIFE, GUVI & Java training.`,
    body: [
      `**Verified Credentials**:`,
      `- **Anthropic Certifications**: ${(PORTFOLIO_DATA.certificationsPdf || []).map((c) => c.title).join(', ')}`,
      `- **Additional Certificates**: ${(PORTFOLIO_DATA.certifications || []).map((c) => c.title).join(', ')}`,
      ...(PORTFOLIO_DATA.training || []).map((t) => `- **${t.title}** (${t.organization}, ${t.date}) — ID: ${t.certificate}`)
    ].join('\n'),
    searchText: `anthropic claude mcp agent skills subagents certificate training java hp life guvi ${(PORTFOLIO_DATA.certificationsPdf || []).map((c) => c.title).join(' ')}`
  });

  const coreStackList = PRODUCTION_CORE_STACK.map((s) => `${s.name} (${s.role})`).join(', ');
  const catSummary = SKILLS_CATEGORIES.map((c) => `${c.shortName || c.name}: ${(c.skills || c.items || []).slice(0, 5).map((s) => s.name || s).join(', ')}`).join(' | ');
  docs.push({
    tag: 'skills',
    title: 'Core Engineering & AI Tech Stack',
    snippet: coreStackList,
    body: [
      `**Core Production Stack**: ${coreStackList}`,
      ...SKILLS_CATEGORIES.slice(0, 4).map((cat) => {
        const names = (cat.skills || cat.items || []).slice(0, 6).map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean);
        return names.length ? `- **${cat.name}**: ${names.join(', ')}` : `- **${cat.name}**: ${cat.description}`;
      })
    ].join('\n'),
    searchText: `${coreStackList} ${catSummary}`
  });

  docs.push({
    tag: 'ambition',
    title: 'Career Roadmap & Engineering Goals',
    snippet: 'Software Engineer -> Master Developer -> Solution Architect + Certified Ethical Hacker (CEH)',
    body: [
      `**Engineering Roadmap**:`,
      ...(PORTFOLIO_DATA.careerAmbitions?.roadmap || []).map((step) => `- **${step.step} — ${step.title}**: ${step.desc}`)
    ].join('\n'),
    searchText: 'roadmap goals future ambition master developer solution architect ceh ethical hacker'
  });

  docs.push({
    tag: 'interests',
    title: 'Interests, Hobbies, Anime, Movies & Games',
    snippet: 'Gaming (Pokémon GO, Solo Leveling: ARISE, Boom Beach, Clash of Clans), coding, racing, anime, movies/series, DJ.',
    body: [
      `**Hobbies & Beyond Code**:`,
      `- **Hobbies**: ${(PORTFOLIO_DATA.interests?.hobbies || ['Gaming', 'Coding', 'Racing', 'Anime', 'Movies & Series', 'DJ']).join(', ')}`,
      `- **Games Played**: ${(PORTFOLIO_DATA.interests?.gaming || []).map((g) => `${g.name} (${g.type})`).join(', ')}`,
      `- **Anime Watched**: ${(PORTFOLIO_DATA.interests?.anime || []).join(', ')}`,
      `- **Movies & Series**: ${(PORTFOLIO_DATA.interests?.moviesAndSeries || []).join(', ')}`,
      `- **Coding**: ${PORTFOLIO_DATA.interests?.coding}`,
      `- **Fandom**: ${PORTFOLIO_DATA.interests?.fandom}`,
      `- **Nature & Inspirations**: ${PORTFOLIO_DATA.interests?.natureAndInspirations}`,
      `- **Food Preferences**: ${PORTFOLIO_DATA.interests?.food}`,
      ...(PORTFOLIO_DATA.interests?.passions || []).map((p) => `- ${p}`)
    ].join('\n'),
    searchText: `interests hobbies game games gaming play pokemon go clash of clans boom beach solo leveling arise racing anime movies series show watch watched dj fan follow inspiration nature apj abdul kalam vallalar ramalinga adigalar food eat curd buttermilk demon slayer naruto attack on titan wind breaker transformers jujutsu kaisen fullmetal alchemist brotherhood vinland saga chainsaw man bleach thousand year blood war dragon ball z slime godfather money heist peaky blinders game of thrones pirates caribbean lord rings sandman moon knight harry potter leetcode ${(PORTFOLIO_DATA.interests?.passions || []).join(' ')}`
  });

  docs.push({
    tag: 'contact',
    title: 'Contact & Developer Profiles',
    snippet: `${PORTFOLIO_DATA.phone} · ${PORTFOLIO_DATA.email}`,
    body: [
      `**Connect with Pavithran S**:`,
      `- **Primary Mobile / WhatsApp**: ${PORTFOLIO_DATA.phone || '+917845911687'}`,
      `- **Secondary Mobile**: ${PORTFOLIO_DATA.secondaryPhone || '+917397658927'}`,
      `- **Primary Email**: ${PORTFOLIO_DATA.email}`,
      `- **Secondary Email**: ${PORTFOLIO_DATA.secondaryEmail || 'pavithran2004cs@gmail.com'}`,
      `- **Website**: ${PORTFOLIO_DATA.website || PORTFOLIO_DATA.links?.portfolio}`,
      `- **GitHub**: ${PORTFOLIO_DATA.links?.github}`,
      `- **LinkedIn**: ${PORTFOLIO_DATA.links?.linkedin}`,
      `- **LeetCode**: ${PORTFOLIO_DATA.links?.leetcode}`
    ].join('\n'),
    searchText: `contact email mail mobile phone whatsapp number reach hire ${PORTFOLIO_DATA.phone} ${PORTFOLIO_DATA.secondaryPhone} ${PORTFOLIO_DATA.email} ${PORTFOLIO_DATA.secondaryEmail} ${PORTFOLIO_DATA.links?.portfolio} github linkedin leetcode`
  });

  cachedDocs = docs;
  return docs;
}

export function queryLocalKnowledgeBase(question, topK = 4) {
  const docs = buildKnowledgeDocs();
  const qLower = String(question || '').toLowerCase();
  const tokens = tokenize(question);

  const intentTags = new Set();
  INTENT_RULES.forEach((rule) => {
    if (rule.pattern.test(qLower)) {
      rule.tags.forEach((tag) => intentTags.add(tag));
    }
  });

  const scored = docs.map((doc, idx) => {
    let score = 0;
    const haystack = `${doc.title} ${doc.searchText}`.toLowerCase();

    if (intentTags.has(doc.tag)) score += 6;

    tokens.forEach((token) => {
      if (doc.title.toLowerCase().includes(token)) score += 5;
      else if (haystack.includes(token)) score += 2.5;
    });

    if (tokens.length === 0 && doc.tag === 'bio') score += 4;
    if (doc.tag === 'bio' && intentTags.size === 0 && score > 0) score += 1.5;

    return { doc, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

  const maxResults = Math.max(1, Math.min(4, topK));
  const selected = [];
  const selectedIndices = new Set();

  // First guarantee at least one highest-scoring match per detected intent tag
  intentTags.forEach((tag) => {
    if (selected.length >= maxResults) return;
    const match = scored.find((item) => item.doc.tag === tag && item.score > 0 && !selectedIndices.has(item.idx));
    if (match) {
      selected.push(match.doc);
      selectedIndices.add(match.idx);
    }
  });

  // Fill remaining slots with top overall matches
  for (const item of scored) {
    if (selected.length >= maxResults) break;
    if (item.score > 0 && !selectedIndices.has(item.idx)) {
      selected.push(item.doc);
      selectedIndices.add(item.idx);
    }
  }

  const isGreeting = /\b(hi|hello|hey|who are you|tobi|introduce|assistant)\b/i.test(qLower) || tokens.length === 0;
  const introLine = "Hi! I'm Tobi, personal RAG assistant of Pavithran S — you can ask me anything about Pavithran.";
  const topScore = scored[0]?.score || 0;

  if (!isGreeting && topScore <= 0) {
    return {
      answer: "I'm sorry, I can't help right now based on your question — I'll try as soon as possible! Meanwhile, feel free to ask about Pavithran's work, projects, skills, interests, or contact details.",
      sources: [],
      mode: 'local-fallback'
    };
  }

  const finalDocs = selected.length ? selected : [];
  if (!finalDocs.length && isGreeting) {
    return { answer: introLine, sources: [], mode: 'local-knowledge-base' };
  }
  const bodyText = finalDocs.map((doc) => doc.body).join('\n\n');
  const answer = isGreeting ? `${introLine}\n\n${bodyText}` : bodyText;
  const sources = finalDocs.map((doc) => ({
    title: doc.title,
    snippet: doc.snippet
  }));

  return { answer, sources, mode: 'local-knowledge-base' };
}

export class RAGService {
  static getHealthState() {
    return healthState;
  }

  static isReady() {
    return healthState === RAG_HEALTH_STATE.READY;
  }

  static isWarming() {
    return healthState === RAG_HEALTH_STATE.WARMING;
  }

  static subscribeHealth(listener) {
    if (typeof listener !== 'function') return () => {};
    healthListeners.add(listener);
    try {
      listener(healthState);
    } catch {
      // Ignore initial callback error
    }
    return () => healthListeners.delete(listener);
  }

  static resetHealthState() {
    warmupPromise = null;
    setHealthState(RAG_HEALTH_STATE.IDLE);
  }

  static warmup({ force = false, retries, timeoutMs, retryDelayMs } = {}) {
    if (!force && healthState === RAG_HEALTH_STATE.READY) {
      return Promise.resolve({ ok: true, state: healthState });
    }
    if (!force && warmupPromise) {
      return warmupPromise;
    }

    const apiBase = getApiBase();
    const localWithoutRemote = isLocalDevHost() && !apiBase;
    const maxAttempts = retries ?? (localWithoutRemote ? 1 : 3);
    const attemptTimeoutMs = timeoutMs ?? (localWithoutRemote ? 2500 : 18000);
    const delayBetweenAttemptsMs = retryDelayMs ?? (localWithoutRemote ? 300 : 1500);

    setHealthState(RAG_HEALTH_STATE.WARMING);

    const runWarmup = async () => {
      try {
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const data = await RAGService.checkHealth({ timeoutMs: attemptTimeoutMs });
          if (data) {
            return { ok: true, state: healthState, data };
          }
          if (attempt < maxAttempts) {
            await waitMs(delayBetweenAttemptsMs);
          }
        }
        if (healthState !== RAG_HEALTH_STATE.READY) {
          setHealthState(RAG_HEALTH_STATE.OFFLINE);
        }
        return { ok: false, state: healthState };
      } finally {
        if (warmupPromise === currentPromise) {
          warmupPromise = null;
        }
      }
    };

    const currentPromise = runWarmup();
    warmupPromise = currentPromise;
    return currentPromise;
  }

  static async query(question, topK = 4, { signal } = {}) {
    if (signal?.aborted) {
      throw signal.reason || new DOMException('Aborted', 'AbortError');
    }

    if (healthState === RAG_HEALTH_STATE.WARMING && warmupPromise) {
      await new Promise((resolve, reject) => {
        let settled = false;
        const onAbort = () => {
          if (settled) return;
          settled = true;
          reject(signal?.reason || new DOMException('Aborted', 'AbortError'));
        };
        signal?.addEventListener('abort', onAbort, { once: true });
        Promise.resolve(warmupPromise).finally(() => {
          if (settled) return;
          settled = true;
          signal?.removeEventListener('abort', onAbort);
          resolve();
        });
      });
    }

    const request = new AbortController();
    const abort = () => request.abort(signal?.reason);
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });

    const isLocalHost = isLocalDevHost() && !getApiBase();
    const timeoutMs = isLocalHost ? 3500 : 35000;

    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      request.abort();
    }, timeoutMs);

    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/api/v1/rag/query`, {
        method: 'POST',
        signal: request.signal,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          query: question,
          top_k: topK
        })
      });

      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();
      if (data && (typeof data.answer === 'string' || typeof data.response === 'string')) {
        setHealthState(RAG_HEALTH_STATE.READY);
        return data;
      }
      throw new Error('Invalid RAG payload');
    } catch (error) {
      if (signal?.aborted && !timedOut) {
        throw error;
      }
      // Backend unreachable or sleeping: seamlessly serve grounded local portfolio knowledge base.
      return queryLocalKnowledgeBase(question, topK);
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }

  static async checkHealth({ signal, timeoutMs = 15000 } = {}) {
    const request = new AbortController();
    const abort = () => request.abort(signal?.reason);
    if (signal?.aborted) return null;
    signal?.addEventListener('abort', abort, { once: true });

    const timeout = timeoutMs > 0 ? setTimeout(() => request.abort(), timeoutMs) : null;

    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/api/v1/health`, {
        method: 'GET',
        signal: request.signal,
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        setHealthState(RAG_HEALTH_STATE.READY);
        return data;
      }
      return null;
    } catch {
      return null;
    } finally {
      if (timeout) clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }
}
