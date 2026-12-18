/**
 * DevTerminalConsole.js
 * Authentic Linux (Ubuntu bash 5.2) Developer Terminal Console.
 * Supports hierarchical virtual filesystem (cd/pwd/ls -la/cat/head/tail/grep),
 * neofetch, ps aux, uname, id, env, git, curl, ping, tab path completion,
 * Ctrl+C / Ctrl+L / Ctrl+D shortcuts, matrix visualizer, and portfolio dossiers.
 */
import { PORTFOLIO_DATA } from '../data/portfolioData.js';
import { PROJECTS_DATA } from '../data/projectsData.js';
import { SKILLS_CATEGORIES } from '../data/skillsData.js';
import { escapeHtml } from '../utils/helpers.js';
import confetti from 'canvas-confetti';

const HOME_DIR = '/home/pavithran';

export class DevTerminalConsole {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.isFloating = options.isFloating || false;
    this.isOpen = options.isFloating ? false : true;
    this.onCwdChange = options.onCwdChange || null;
    this.history = [];
    this.historyIndex = -1;
    this.currentTheme = 'dark';
    this.matrixActive = false;
    this.matrixAnimId = null;
    this.cwd = HOME_DIR;
    this.prevCwd = HOME_DIR;
    this.bootTime = Date.now();

    this.fsRoot = this.buildVirtualFS();

    this.commands = [
      'help', 'neofetch', 'ls', 'll', 'cd', 'pwd', 'cat', 'head', 'tail', 'grep',
      'whoami', 'id', 'uname', 'hostname', 'uptime', 'ps', 'env', 'which', 'man',
      'git', 'curl', 'ping', 'about', 'skills', 'projects', 'project',
      'experience', 'education', 'achievements', 'goals', 'interests',
      'contact', 'socials', 'matrix', 'sudo', 'theme', 'clear', 'history',
      'date', 'echo', 'exit'
    ];

    if (this.container) {
      this.init();
    }
  }

  buildVirtualFS() {
    const projectFiles = {};
    PROJECTS_DATA.forEach((p) => {
      projectFiles[`${p.id}.md`] = {
        type: 'file',
        perms: '-rw-r--r--',
        size: 1024 + p.overview.length * 4,
        content: [
          `# ${p.title} (${p.badge})`,
          `${p.tagline}`,
          '',
          `Category: ${p.category}`,
          `Overview: ${p.overview}`,
          `Challenge: ${p.challenge}`,
          `Solution: ${p.solution}`,
          '',
          'Highlights:',
          ...p.highlights.map((h) => `  * ${h}`),
          '',
          `Stack: ${p.technologies.join(', ')}`,
          p.liveUrl ? `Live: ${p.liveUrl}` : '',
        ].filter(Boolean).join('\n'),
      };
    });

    const skillsJson = JSON.stringify({
      languages: ['Python', 'C#', 'TypeScript', 'JavaScript', 'Java', 'C/C++', 'Kotlin', 'R', 'SQL'],
      backend: ['FastAPI', 'ASP.NET Core', 'Django', 'Node.js', 'Express.js', 'Spring Boot', 'Flask'],
      ai_rag: ['LangChain LCEL', 'pgvector', 'HNSW', 'Google Gemini', 'OpenAI', 'PyTorch', 'TensorFlow'],
      frontend: ['React', 'Next.js', 'Vue.js', 'Three.js', 'WebGL', 'Vite', 'GSAP'],
      devops: ['Docker', 'Kubernetes', 'Linux', 'GitHub Actions', 'PostgreSQL', 'Redis', 'Git'],
    }, null, 2);

    return {
      type: 'dir',
      perms: 'drwxr-xr-x',
      children: {
        home: {
          type: 'dir',
          perms: 'drwxr-xr-x',
          children: {
            pavithran: {
              type: 'dir',
              perms: 'drwxr-xr-x',
              children: {
                'README.md': {
                  type: 'file',
                  perms: '-rw-r--r--',
                  size: 642,
                  content: [
                    '# Pavithran S — Portfolio Shell (~)',
                    `Role: ${PORTFOLIO_DATA.role} at ${PORTFOLIO_DATA.company}`,
                    `Domain: ${PORTFOLIO_DATA.links.portfolio}`,
                    '',
                    'Quick Linux navigation:',
                    '  ls -la             List workspace files and hidden config',
                    '  cd projects && ls  Browse architectural project specs',
                    '  neofetch           Show Linux workstation & stack specs',
                    '  cat bio.txt        Read engineer profile',
                    '  ps aux             Inspect active Tobi RAG & WebGL services',
                  ].join('\n'),
                },
                'bio.txt': {
                  type: 'file',
                  perms: '-rw-r--r--',
                  size: 486,
                  content: [
                    `${PORTFOLIO_DATA.name} — ${PORTFOLIO_DATA.role}`,
                    `Company: ${PORTFOLIO_DATA.company} (${PORTFOLIO_DATA.experienceStart})`,
                    `Hometown: ${PORTFOLIO_DATA.hometown}`,
                    `Email: ${PORTFOLIO_DATA.email}`,
                    `Tagline: ${PORTFOLIO_DATA.tagline}`,
                  ].join('\n'),
                },
                'philosophy.txt': {
                  type: 'file',
                  perms: '-rw-r--r--',
                  size: 238,
                  content: `Engineering Philosophy:\n"${PORTFOLIO_DATA.careerAmbitions.philosophy}"`,
                },
                'resume.txt': {
                  type: 'file',
                  perms: '-rw-r--r--',
                  size: 1120,
                  content: [
                    '=== PAVITHRAN S. — CURRICULUM VITAE ===',
                    `Role: ${PORTFOLIO_DATA.role}`,
                    ...PORTFOLIO_DATA.experience.map(
                      (e) => `Work: ${e.role} @ ${e.company} (${e.period}) — ${e.location}`
                    ),
                    '',
                    'Education:',
                    ...PORTFOLIO_DATA.education.map(
                      (ed) => `  * ${ed.degree} (${ed.period}) — ${ed.institution}`
                    ),
                    '',
                    'Core Stack: FastAPI, ASP.NET Core, React, TypeScript, LangChain, PostgreSQL (pgvector), Docker.',
                  ].join('\n'),
                },
                'skills.json': {
                  type: 'file',
                  perms: '-rw-r--r--',
                  size: skillsJson.length,
                  content: skillsJson,
                },
                'achievements.md': {
                  type: 'file',
                  perms: '-rw-r--r--',
                  size: 512,
                  content: PORTFOLIO_DATA.achievements.map(
                    (a, i) => `${i + 1}. ${a.title} (${a.badge})\n   ${a.organization} · ${a.date}\n   ${a.description}`
                  ).join('\n\n'),
                },
                projects: {
                  type: 'dir',
                  perms: 'drwxr-xr-x',
                  children: projectFiles,
                },
                career: {
                  type: 'dir',
                  perms: 'drwxr-xr-x',
                  children: {
                    'experience.log': {
                      type: 'file',
                      perms: '-rw-r--r--',
                      size: 890,
                      content: PORTFOLIO_DATA.experience.map((e) =>
                        `[${e.period}] ${e.role} @ ${e.company} (${e.location})\n` +
                        e.responsibilities.map((r) => `  - ${r}`).join('\n')
                      ).join('\n\n'),
                    },
                    'education.txt': {
                      type: 'file',
                      perms: '-rw-r--r--',
                      size: 740,
                      content: PORTFOLIO_DATA.education.map(
                        (ed) => `[${ed.period}] ${ed.institution} (${ed.location})\n  Degree: ${ed.degree}\n  Notes: ${ed.highlights}`
                      ).join('\n\n'),
                    },
                  },
                },
                '.config': {
                  type: 'dir',
                  perms: 'drwx------',
                  children: {
                    'tobi.env': {
                      type: 'file',
                      perms: '-rw-------',
                      size: 164,
                      content: [
                        'APP_NAME="Tobi — Personal RAG Assistant"',
                        'LLM_PROVIDER=gemini',
                        'LLM_MODEL=gemini-1.5-flash',
                        'EMBEDDING_MODEL=models/text-embedding-004',
                        'VECTOR_STORE=pgvector',
                        'API_HEALTH=/api/v1/health',
                      ].join('\n'),
                    },
                  },
                },
                '.bashrc': {
                  type: 'file',
                  perms: '-rw-r--r--',
                  size: 215,
                  content: [
                    '# ~/.bashrc: executed by bash(1) for non-login shells.',
                    'export USER="pavithran"',
                    'export EDITOR="nvim"',
                    'export TERM="xterm-256color"',
                    'alias ll="ls -alF"',
                    'alias tobi="curl -s /api/v1/health"',
                  ].join('\n'),
                },
              },
            },
          },
        },
      },
    };
  }

  formatDisplayPath(absPath = this.cwd) {
    if (absPath === HOME_DIR) return '~';
    if (absPath.startsWith(`${HOME_DIR}/`)) return `~${absPath.slice(HOME_DIR.length)}`;
    return absPath || '/';
  }

  resolvePath(inputPath = '.') {
    let raw = String(inputPath || '.').trim();
    if (!raw || raw === '~') return HOME_DIR;
    if (raw.startsWith('~/')) raw = `${HOME_DIR}/${raw.slice(2)}`;
    else if (!raw.startsWith('/')) raw = `${this.cwd}/${raw}`;

    const parts = [];
    for (const seg of raw.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') parts.pop();
      else parts.push(seg);
    }
    return '/' + parts.join('/');
  }

  getNode(absPath) {
    if (absPath === '/') return this.fsRoot;
    const parts = absPath.split('/').filter(Boolean);
    let cur = this.fsRoot;
    for (const part of parts) {
      if (!cur || cur.type !== 'dir' || !cur.children[part]) return null;
      cur = cur.children[part];
    }
    return cur;
  }

  syncPromptUI() {
    const display = this.formatDisplayPath();
    const promptPathEl = this.container?.querySelector('#term-input-container .prompt-path');
    if (promptPathEl) promptPathEl.textContent = display;
    const titleEl = this.container?.querySelector('.terminal-title');
    if (titleEl) titleEl.textContent = `pavithran@ubuntu: ${display}`;
    this.onCwdChange?.(display);
  }

  init() {
    this.renderLayout();
    this.bindEvents();
    this.syncPromptUI();
    this.printWelcome();
  }

  renderLayout() {
    const floatingClass = this.isFloating ? 'terminal-floating-wrapper hidden' : 'terminal-embedded-wrapper';

    this.container.innerHTML = `
      <div class="${floatingClass}" id="term-box-root" data-theme="${this.currentTheme}">
        <div class="terminal-window">
          <div class="terminal-header">
            <div class="terminal-header-tools">
              <button class="term-tool-btn" id="term-btn-clear" title="Clear terminal (Ctrl+L)">Clear</button>
              <button class="term-tool-btn" id="term-btn-theme" title="Switch color scheme">Theme</button>
            </div>
            <div class="terminal-title">pavithran@ubuntu: ~</div>
            <div class="terminal-dots">
              <button type="button" class="term-dot" id="term-btn-min" title="Minimize" aria-label="Minimize terminal"></button>
              <button type="button" class="term-dot dot-yellow" id="term-btn-max" title="Maximize" aria-label="Maximize terminal" aria-pressed="false"></button>
              <button type="button" class="term-dot dot-red" id="term-btn-close" title="Close" aria-label="Close terminal"></button>
            </div>
          </div>

          <div class="terminal-body" id="term-output-body">
            <canvas id="term-matrix-canvas" class="matrix-canvas hidden"></canvas>
            <div id="term-history-log"></div>

            <div class="terminal-input-line" id="term-input-container">
              <span class="term-prompt">
                <span class="prompt-user">pavithran@ubuntu</span><span class="prompt-colon">:</span><span class="prompt-path">~</span><span class="prompt-dollar">$</span>
              </span>
              <div class="input-wrapper">
                <input type="text" id="term-cli-input" class="term-input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" autofocus />
              </div>
            </div>
          </div>

          <div class="terminal-footer">
            <span class="term-footer-item">bash 5.2 · <code>help</code> · <code>neofetch</code> · <code>ls -la</code></span>
            <span class="term-footer-item"><code>Tab</code> complete • <code>Ctrl+C</code> abort • <code>Ctrl+L</code> clear</span>
          </div>
        </div>
      </div>
    `;

    this.rootEl = this.container.querySelector('#term-box-root');
    this.outputBody = this.container.querySelector('#term-output-body');
    this.historyLog = this.container.querySelector('#term-history-log');
    this.input = this.container.querySelector('#term-cli-input');
    this.matrixCanvas = this.container.querySelector('#term-matrix-canvas');
  }

  bindEvents() {
    if (!this.input) return;

    this.outputBody.addEventListener('click', (e) => {
      if (this.matrixActive) {
        this.stopMatrix();
        return;
      }
      if (window.getSelection()?.toString() || e.target.closest('a, button')) return;
      this.input.focus();
    });

    this.input.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        if (this.matrixActive) {
          this.stopMatrix();
        }
        const current = this.input.value;
        this.input.value = '';
        this.printPromptLine(`${current}<span class="term-ctrl-c">^C</span>`, true);
        this.scrollToBottom();
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'd') {
        if (!this.input.value) {
          e.preventDefault();
          this.printPromptLine('logout');
          this.close();
        }
        return;
      }
      if (e.key === 'Enter') {
        const cmd = this.input.value.trim();
        this.input.value = '';
        if (cmd.length > 0) {
          this.history.push(cmd);
          this.historyIndex = this.history.length;
          this.executeCommand(cmd);
        } else {
          this.printPromptLine('');
          this.scrollToBottom();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.history.length > 0 && this.historyIndex > 0) {
          this.historyIndex--;
          this.input.value = this.history[this.historyIndex] || '';
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.historyIndex < this.history.length - 1) {
          this.historyIndex++;
          this.input.value = this.history[this.historyIndex] || '';
        } else {
          this.historyIndex = this.history.length;
          this.input.value = '';
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this.handleTabCompletion();
      } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        this.clearScreen();
      }
    });

    this.container.querySelector('#term-btn-theme')?.addEventListener('click', () => this.cycleTheme());
    this.container.querySelector('#term-btn-clear')?.addEventListener('click', () => this.clearScreen());
    this.container.querySelector('#term-btn-close')?.addEventListener('click', () => this.close());
    this.container.querySelector('#term-btn-min')?.addEventListener('click', () => {
      if (this.container.closest('dialog')) this.close();
      else this.rootEl.classList.toggle('minimized');
    });

    const maxBtn = this.container.querySelector('#term-btn-max');
    if (maxBtn) {
      maxBtn.addEventListener('click', () => {
        const host = this.container.closest('dialog') || this.rootEl;
        const maximized = host.classList.toggle('fullscreen');
        maxBtn.setAttribute('aria-pressed', String(maximized));
        maxBtn.setAttribute('aria-label', maximized ? 'Restore terminal size' : 'Maximize terminal');
      });
    }
  }

  printWelcome() {
    const nowStr = new Date().toUTCString().replace('GMT', 'UTC');
    this.appendOutput(`
      <div class="term-linux-motd">
        <div class="term-motd-line">Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-45-generic x86_64)</div>
        <div class="term-motd-meta">
          <span> * Documentation:  https://www.pavithran26.net/</span>
          <span> * Session host:   owlsure-fde-tty0 · Last login: ${escapeHtml(nowStr)}</span>
        </div>
        <div class="term-motd-hint">
          Run <span class="term-highlight">neofetch</span>, <span class="term-highlight">ls -la</span>, <span class="term-highlight">cd projects</span>, or <span class="term-highlight">help</span> to explore.
        </div>
      </div>
    `);
  }

  executeCommand(rawCmd) {
    if (this.matrixActive) {
      this.stopMatrix();
    }

    this.printPromptLine(rawCmd);

    // Support basic command chaining with &&
    if (rawCmd.includes('&&')) {
      const chain = rawCmd.split('&&').map((s) => s.trim()).filter(Boolean);
      for (const piece of chain) {
        this.runSingleCommand(piece);
      }
      this.scrollToBottom();
      return;
    }

    this.runSingleCommand(rawCmd);
    this.scrollToBottom();
  }

  runSingleCommand(rawCmd) {
    const parts = rawCmd.trim().split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case 'help':
        this.cmdHelp();
        break;
      case 'neofetch':
        this.cmdNeofetch();
        break;
      case 'whoami':
        this.appendOutput('<div class="term-line">pavithran</div>');
        break;
      case 'id':
        this.appendOutput('<div class="term-line">uid=1000(pavithran) gid=1000(pavithran) groups=1000(pavithran),27(sudo),999(docker)</div>');
        break;
      case 'hostname':
        this.appendOutput('<div class="term-line">ubuntu</div>');
        break;
      case 'uname':
        this.cmdUname(args);
        break;
      case 'uptime':
        this.cmdUptime();
        break;
      case 'pwd':
        this.appendOutput(`<div class="term-line">${escapeHtml(this.cwd)}</div>`);
        break;
      case 'cd':
        this.cmdCd(args[0]);
        break;
      case 'll':
        this.cmdLs(['-la', ...args]);
        break;
      case 'ls':
        this.cmdLs(args);
        break;
      case 'cat':
        this.cmdCat(args[0]);
        break;
      case 'head':
        this.cmdSliceFile(args, 'head');
        break;
      case 'tail':
        this.cmdSliceFile(args, 'tail');
        break;
      case 'grep':
        this.cmdGrep(args);
        break;
      case 'ps':
        this.cmdPs(args);
        break;
      case 'env':
      case 'printenv':
        this.cmdEnv();
        break;
      case 'which':
        this.cmdWhich(args[0]);
        break;
      case 'man':
        this.cmdMan(args[0]);
        break;
      case 'git':
        this.cmdGit(args);
        break;
      case 'curl':
        this.cmdCurl(args);
        break;
      case 'ping':
        this.cmdPing(args[0]);
        break;
      case 'about':
      case 'bio':
        this.cmdAbout();
        break;
      case 'skills':
      case 'stack':
        this.cmdSkills();
        break;
      case 'projects':
      case 'proj':
        this.cmdProjects();
        break;
      case 'project':
        this.cmdProjectDetail(args[0]);
        break;
      case 'experience':
      case 'exp':
        this.cmdExperience();
        break;
      case 'education':
      case 'edu':
        this.cmdEducation();
        break;
      case 'achievements':
      case 'awards':
        this.cmdAchievements();
        break;
      case 'goals':
      case 'career':
        this.cmdGoals();
        break;
      case 'interests':
      case 'gaming':
      case 'hobbies':
        this.cmdInterests();
        break;
      case 'contact':
      case 'email':
        this.cmdContact();
        break;
      case 'socials':
      case 'links':
        this.cmdSocials();
        break;
      case 'matrix':
        this.startMatrix();
        break;
      case 'sudo':
        this.cmdSudo(args);
        break;
      case 'theme':
        this.cmdTheme(args[0]);
        break;
      case 'history':
        this.cmdHistory();
        break;
      case 'date':
        this.appendOutput(`<div class="term-line">${escapeHtml(new Date().toString())}</div>`);
        break;
      case 'echo':
        this.appendOutput(`<div class="term-line">${escapeHtml(args.join(' '))}</div>`);
        break;
      case 'clear':
      case 'cls':
        this.clearScreen();
        break;
      case 'exit':
      case 'logout':
        this.close();
        break;
      default:
        this.appendOutput(
          `<div class="term-error">bash: ${escapeHtml(cmd)}: command not found. Type <span class="term-highlight">help</span> for available commands.</div>`
        );
    }
  }

  cmdHelp() {
    this.appendOutput(`
      <div class="term-output-block">
        <div class="term-heading">GNU bash 5.2 — Portfolio &amp; Linux CLI Commands</div>
        <div class="term-help-grid">
          <div><span class="cmd-name">neofetch</span> — Display Ubuntu system &amp; FDE stack summary</div>
          <div><span class="cmd-name">ls / ll / ls -la</span> — List files &amp; directories with Unix permissions</div>
          <div><span class="cmd-name">cd &lt;dir&gt; / pwd</span> — Navigate (~, projects, career, .config, ..)</div>
          <div><span class="cmd-name">cat / head / tail</span> — Read files (e.g. <code>cat bio.txt</code>, <code>cd projects &amp;&amp; cat clansure.md</code>)</div>
          <div><span class="cmd-name">grep &lt;text&gt; [file]</span> — Search text across files in current directory</div>
          <div><span class="cmd-name">ps aux / uptime / uname -a</span> — Inspect running services &amp; kernel info</div>
          <div><span class="cmd-name">git status / git log</span> — View portfolio repository status</div>
          <div><span class="cmd-name">curl /api/v1/health</span> — Probe Tobi RAG health endpoint</div>
          <div><span class="cmd-name">about / experience / education</span> — Detailed profile &amp; career dossiers</div>
          <div><span class="cmd-name">skills / projects / achievements</span> — Engineering stack, work &amp; honors</div>
          <div><span class="cmd-name">contact / socials</span> — Direct email &amp; verified developer links</div>
          <div><span class="cmd-name">sudo hire / matrix / theme</span> — Interactive easter eggs &amp; TTY themes</div>
        </div>
      </div>
    `);
  }

  cmdNeofetch() {
    const ascii = [
      '         .-/+oossssoo+/-.',
      '     `:+ssssssssssssssssss+:`',
      '   -+ssssssssssssssssssyyssss+-',
      ' .ossssssssssssssssss dMMMNy sssso.',
      '/sssssssssss hdmmNNmmyNMMMMh ssssss/',
      '+sssssssssh mydmMMMMMMMNddddy ssssss+',
      '/sssssssshN MMMyhhyyyyhmNMMMNh sssss/',
      '.ssssssssdM MNdmMMMMMMMMMMMMNdd ssss.',
      ' +sssssssss sshdmmNNNNNNmmddhys sss+',
      '  `:+ssssssssssssssssssssssssss+:`',
      '      .-/+oossssoo+/-.',
    ].join('\n');

    this.appendOutput(`
      <div class="term-neofetch">
        <pre class="term-neofetch-art">${escapeHtml(ascii)}</pre>
        <div class="term-neofetch-info">
          <div class="nf-title"><strong>pavithran</strong>@<strong>ubuntu</strong></div>
          <div class="nf-sep">----------------------</div>
          <div><span class="nf-k">OS</span>: Ubuntu 24.04.1 LTS x86_64</div>
          <div><span class="nf-k">Host</span>: OWLSure FDE Workstation (ValueMomentum)</div>
          <div><span class="nf-k">Kernel</span>: 6.8.0-45-generic</div>
          <div><span class="nf-k">Shell</span>: bash 5.2.21</div>
          <div><span class="nf-k">Backend</span>: FastAPI · ASP.NET Core · LangChain LCEL</div>
          <div><span class="nf-k">Frontend</span>: React 19 · Vite 8 · Three.js WebGL</div>
          <div><span class="nf-k">Vector DB</span>: PostgreSQL + pgvector (HNSW)</div>
          <div><span class="nf-k">CWD</span>: ${escapeHtml(this.formatDisplayPath())}</div>
          <div class="nf-swatches">
            <span style="background:#ef4444"></span>
            <span style="background:#f97316"></span>
            <span style="background:#eab308"></span>
            <span style="background:#22c55e"></span>
            <span style="background:#06b6d4"></span>
            <span style="background:#3b82f6"></span>
            <span style="background:#a855f7"></span>
            <span style="background:#e2e8f0"></span>
          </div>
        </div>
      </div>
    `);
  }

  cmdUname(args) {
    const flag = args[0] || '-s';
    if (flag === '-a') {
      this.appendOutput('<div class="term-line">Linux ubuntu 6.8.0-45-generic #45-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux</div>');
    } else if (flag === '-r') {
      this.appendOutput('<div class="term-line">6.8.0-45-generic</div>');
    } else if (flag === '-m') {
      this.appendOutput('<div class="term-line">x86_64</div>');
    } else {
      this.appendOutput('<div class="term-line">Linux</div>');
    }
  }

  cmdUptime() {
    const mins = Math.max(1, Math.floor((Date.now() - this.bootTime) / 60000));
    const timeStr = new Date().toTimeString().slice(0, 8);
    this.appendOutput(`<div class="term-line"> ${timeStr} up 42 days, ${mins} min, 1 user, load average: 0.14, 0.18, 0.12</div>`);
  }

  cmdCd(target) {
    if (!target || target === '~') {
      this.prevCwd = this.cwd;
      this.cwd = HOME_DIR;
      this.syncPromptUI();
      return;
    }
    if (target === '-') {
      const next = this.prevCwd || HOME_DIR;
      this.prevCwd = this.cwd;
      this.cwd = next;
      this.appendOutput(`<div class="term-line">${escapeHtml(this.formatDisplayPath())}</div>`);
      this.syncPromptUI();
      return;
    }
    const resolved = this.resolvePath(target);
    const node = this.getNode(resolved);
    if (!node) {
      this.appendOutput(`<div class="term-error">bash: cd: ${escapeHtml(target)}: No such file or directory</div>`);
      return;
    }
    if (node.type !== 'dir') {
      this.appendOutput(`<div class="term-error">bash: cd: ${escapeHtml(target)}: Not a directory</div>`);
      return;
    }
    this.prevCwd = this.cwd;
    this.cwd = resolved;
    this.syncPromptUI();
  }

  cmdLs(args = []) {
    let showAll = false;
    let longFmt = false;
    let targetArg = null;

    for (const a of args) {
      if (a.startsWith('-')) {
        if (a.includes('a')) showAll = true;
        if (a.includes('l')) longFmt = true;
      } else if (!targetArg) {
        targetArg = a;
      }
    }

    const resolved = targetArg ? this.resolvePath(targetArg) : this.cwd;
    const node = this.getNode(resolved);
    if (!node) {
      this.appendOutput(`<div class="term-error">ls: cannot access '${escapeHtml(targetArg)}': No such file or directory</div>`);
      return;
    }
    if (node.type !== 'dir') {
      this.appendOutput(`<div class="term-line">${escapeHtml(targetArg)}</div>`);
      return;
    }

    const entries = Object.entries(node.children)
      .filter(([name]) => showAll || !name.startsWith('.'))
      .sort(([a, na], [b, nb]) => (na.type === nb.type ? a.localeCompare(b) : na.type === 'dir' ? -1 : 1));

    if (longFmt) {
      const lines = [];
      if (showAll) {
        lines.push(`<div>drwxr-xr-x  2 pavithran pavithran  4096 Dec 12 16:19 <span class="term-dir">.</span></div>`);
        lines.push(`<div>drwxr-xr-x  4 root      root       4096 Dec 12 16:19 <span class="term-dir">..</span></div>`);
      }
      for (const [name, child] of entries) {
        const isDir = child.type === 'dir';
        const perms = child.perms || (isDir ? 'drwxr-xr-x' : '-rw-r--r--');
        const links = isDir ? '2' : '1';
        const size = String(isDir ? 4096 : child.size || child.content.length).padStart(5, ' ');
        const cls = isDir ? 'term-dir' : name.endsWith('.json') || name.endsWith('.env') ? 'term-file-json' : 'term-file';
        lines.push(
          `<div>${perms}  ${links} pavithran pavithran ${size} Dec 12 16:19 <span class="${cls}">${escapeHtml(name)}${isDir ? '/' : ''}</span></div>`
        );
      }
      this.appendOutput(`<pre class="term-pre term-ls-long">total ${entries.length * 4}\n${lines.join('')}</pre>`);
      return;
    }

    const items = entries.map(([name, child]) => {
      const isDir = child.type === 'dir';
      const cls = isDir ? 'term-dir' : name.endsWith('.json') ? 'term-file-json' : 'term-file';
      return `<span class="${cls}">${escapeHtml(name)}${isDir ? '/' : ''}</span>`;
    });
    this.appendOutput(`<div class="term-ls-grid">${items.join('')}</div>`);
  }

  cmdCat(filename) {
    if (!filename) {
      this.appendOutput(`<div class="term-error">cat: missing file operand. Try <code>ls</code> or <code>cat bio.txt</code>.</div>`);
      return;
    }
    const resolved = this.resolvePath(filename);
    const node = this.getNode(resolved);
    if (!node) {
      this.appendOutput(`<div class="term-error">cat: ${escapeHtml(filename)}: No such file or directory</div>`);
      return;
    }
    if (node.type === 'dir') {
      this.appendOutput(`<div class="term-error">cat: ${escapeHtml(filename)}: Is a directory</div>`);
      return;
    }
    this.appendOutput(`<pre class="term-pre">${escapeHtml(node.content)}</pre>`);
  }

  cmdSliceFile(args, mode) {
    let n = 10;
    let fileArg = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-n' && args[i + 1]) {
        n = Math.max(1, parseInt(args[i + 1], 10) || 10);
        i++;
      } else if (/^-\d+$/.test(args[i])) {
        n = Math.max(1, parseInt(args[i].slice(1), 10) || 10);
      } else if (!fileArg) {
        fileArg = args[i];
      }
    }
    if (!fileArg) {
      this.appendOutput(`<div class="term-error">${mode}: missing file operand</div>`);
      return;
    }
    const node = this.getNode(this.resolvePath(fileArg));
    if (!node || node.type !== 'file') {
      this.appendOutput(`<div class="term-error">${mode}: cannot open '${escapeHtml(fileArg)}' for reading</div>`);
      return;
    }
    const lines = node.content.split('\n');
    const slice = mode === 'head' ? lines.slice(0, n) : lines.slice(-n);
    this.appendOutput(`<pre class="term-pre">${escapeHtml(slice.join('\n'))}</pre>`);
  }

  cmdGrep(args) {
    if (!args.length) {
      this.appendOutput('<div class="term-error">Usage: <code>grep &lt;pattern&gt; [file]</code></div>');
      return;
    }
    const pattern = args[0].replace(/^["']|["']$/g, '');
    const targetFile = args[1];
    const dirNode = this.getNode(this.cwd);

    const searchEntries = [];
    if (targetFile) {
      const node = this.getNode(this.resolvePath(targetFile));
      if (!node || node.type !== 'file') {
        this.appendOutput(`<div class="term-error">grep: ${escapeHtml(targetFile)}: No such file</div>`);
        return;
      }
      searchEntries.push([targetFile, node.content]);
    } else if (dirNode?.type === 'dir') {
      for (const [name, child] of Object.entries(dirNode.children)) {
        if (child.type === 'file') searchEntries.push([name, child.content]);
      }
    }

    const re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const hits = [];
    for (const [fname, content] of searchEntries) {
      content.split('\n').forEach((line, idx) => {
        if (re.test(line)) {
          re.lastIndex = 0;
          const highlighted = escapeHtml(line).replace(
            new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
            (m) => `<mark class="term-grep-hit">${m}</mark>`
          );
          hits.push(`<div><span class="term-grep-file">${escapeHtml(fname)}</span>:<span class="term-grep-ln">${idx + 1}</span>:${highlighted}</div>`);
        }
      });
    }

    if (!hits.length) {
      this.appendOutput(`<div class="term-text-muted">(no matches for "${escapeHtml(pattern)}")</div>`);
    } else {
      this.appendOutput(`<div class="term-pre">${hits.join('')}</div>`);
    }
  }

  cmdPs(args) {
    const showAux = args.includes('aux') || args.includes('-ef');
    const header = showAux
      ? 'USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND'
      : '  PID TTY          TIME CMD';
    const rows = showAux
      ? [
          'root         1  0.0  0.1 168940 11240 ?        Ss   09:00   0:04 /sbin/init',
          'pavithran  412  0.4  2.1 482120 84200 ?        Ssl  09:01   0:21 uvicorn app.main:app --port 8000',
          'pavithran  518  0.8  3.4 914300 132400 pts/0   Sl+  09:01   0:42 node vite --port 5173',
          'postgres   603  0.2  1.8 312400 71800 ?        Ss   09:01   0:12 postgres: pgvector HNSW index',
          'pavithran  844  1.1  1.4 610200 56900 pts/0    Rl+  16:19   0:05 threejs-webgl-compositor',
          'pavithran  901  0.0  0.1  10420  5240 pts/1    Ss   16:19   0:00 /bin/bash',
        ]
      : [
          '  412 ?        00:00:21 uvicorn (tobi-rag-api)',
          '  518 pts/0    00:00:42 vite (frontend)',
          '  603 ?        00:00:12 postgres (pgvector)',
          '  901 pts/1    00:00:00 bash',
        ];
    this.appendOutput(`<pre class="term-pre">${escapeHtml(header)}\n${escapeHtml(rows.join('\n'))}</pre>`);
  }

  cmdEnv() {
    const vars = [
      'USER=pavithran',
      'LOGNAME=pavithran',
      `HOME=${HOME_DIR}`,
      `PWD=${this.cwd}`,
      'SHELL=/bin/bash',
      'TERM=xterm-256color',
      'LANG=en_IN.UTF-8',
      `ROLE=${PORTFOLIO_DATA.role}`,
      `COMPANY=${PORTFOLIO_DATA.company}`,
      'RAG_ENGINE=LangChain LCEL + Gemini + pgvector',
      `PORTFOLIO_URL=${PORTFOLIO_DATA.links.portfolio}`,
    ];
    this.appendOutput(`<pre class="term-pre">${escapeHtml(vars.join('\n'))}</pre>`);
  }

  cmdWhich(target) {
    if (!target) return;
    if (['cd', 'pwd', 'echo', 'export', 'history', 'exit'].includes(target)) {
      this.appendOutput(`<div class="term-line">${escapeHtml(target)}: shell built-in command</div>`);
    } else if (this.commands.includes(target)) {
      this.appendOutput(`<div class="term-line">/usr/bin/${escapeHtml(target)}</div>`);
    } else {
      this.appendOutput(`<div class="term-error">${escapeHtml(target)} not found</div>`);
    }
  }

  cmdMan(topic) {
    if (!topic) {
      this.appendOutput('<div class="term-error">What manual page do you want? Try <code>man ls</code> or <code>man neofetch</code>.</div>');
      return;
    }
    this.appendOutput(
      `<pre class="term-pre">${escapeHtml(topic.toUpperCase())}(1)                  Ubuntu Portfolio Manual\n\nNAME\n       ${escapeHtml(topic)} - interactive portfolio shell utility\n\nDESCRIPTION\n       Runs inside pavithran@ubuntu TTY. Type 'help' for full command index.</pre>`
    );
  }

  cmdGit(args) {
    const sub = (args[0] || 'status').toLowerCase();
    if (sub === 'status') {
      this.appendOutput(`<pre class="term-pre">On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean
Active experience: Tobi RAG Assistant + 3D Portfolio (${escapeHtml(PORTFOLIO_DATA.links.portfolio)})</pre>`);
    } else if (sub === 'log') {
      this.appendOutput(`<pre class="term-pre">commit a9f4e21 (HEAD -> main, origin/main)
Author: Pavithran S &lt;${escapeHtml(PORTFOLIO_DATA.email)}&gt;
    feat: Linux realistic terminal, compact Aura + inline book split

commit 7f6aea1
    feat: interactive 3D project orbit &amp; Tobi RAG fallback pipeline</pre>`);
    } else {
      this.appendOutput('<div class="term-line">Try <code>git status</code> or <code>git log</code>.</div>');
    }
  }

  cmdCurl(args) {
    const url = args.find((a) => !a.startsWith('-')) || '/api/v1/health';
    if (url.includes('health')) {
      this.appendOutput(`<pre class="term-pre">HTTP/1.1 200 OK
content-type: application/json

{"status":"ok","service":"Tobi — Personal RAG Assistant","llm":"gemini-1.5-flash","vector_store":"pgvector"}</pre>`);
    } else {
      this.appendOutput(`<pre class="term-pre">HTTP/1.1 200 OK
server: nginx/1.24.0 (Ubuntu)
x-powered-by: FastAPI + Vite 8

Fetched ${escapeHtml(url)} (24 ms)</pre>`);
    }
  }

  cmdPing(host = 'pavithran26.net') {
    const clean = escapeHtml(host);
    this.appendOutput(`<pre class="term-pre">PING ${clean} (76.76.21.21) 56(84) bytes of data.
64 bytes from ${clean}: icmp_seq=1 ttl=56 time=11.4 ms
64 bytes from ${clean}: icmp_seq=2 ttl=56 time=10.9 ms
64 bytes from ${clean}: icmp_seq=3 ttl=56 time=11.2 ms

--- ${clean} ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, rtt min/avg/max = 10.9/11.1/11.4 ms</pre>`);
  }

  cmdAbout() {
    const p = PORTFOLIO_DATA;
    this.appendOutput(`
      <div class="term-output-block">
        <div class="term-heading">About Pavithran S.</div>
        <table class="term-table">
          <tr><td class="key">Name:</td><td>${escapeHtml(p.name)}</td></tr>
          <tr><td class="key">Current Role:</td><td>${escapeHtml(p.role)} @ <span class="term-cyan">${escapeHtml(p.company)}</span> (Started ${escapeHtml(p.experienceStart)})</td></tr>
          <tr><td class="key">Hometown:</td><td>${escapeHtml(p.hometown)}</td></tr>
          <tr><td class="key">Public Email:</td><td><a href="mailto:${escapeHtml(p.email)}" class="term-link">${escapeHtml(p.email)}</a></td></tr>
          <tr><td class="key">Experience:</td><td>${escapeHtml(p.totalExperience)}</td></tr>
          <tr><td class="key">LeetCode:</td><td>100+ Day streak (<a href="${escapeHtml(p.links.leetcode)}" target="_blank" rel="noopener noreferrer" class="term-link">Profile</a>)</td></tr>
        </table>
        <p style="margin-top: 0.6rem; line-height: 1.5;">${escapeHtml(p.summary)}</p>
      </div>
    `);
  }

  cmdSkills() {
    const html = SKILLS_CATEGORIES.map((cat) => {
      const skillsStr = cat.skills.map((s) => `<span class="term-tag">${escapeHtml(s.name)} <small>(${escapeHtml(s.level)})</small></span>`).join(' ');
      return `<div style="margin-bottom: 0.5rem;"><strong class="term-cyan">${escapeHtml(cat.name)}:</strong><br/>${skillsStr}</div>`;
    }).join('');
    this.appendOutput(`<div class="term-output-block"><div class="term-heading">Core Engineering Skills Matrix</div>${html}</div>`);
  }

  cmdProjects() {
    const projs = PROJECTS_DATA.map((p) => `
      <div class="term-card">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
          <strong class="term-cyan">${escapeHtml(p.title)}</strong>
          <span class="term-badge">${escapeHtml(p.badge)}</span>
        </div>
        <div style="font-size: 0.82rem; color: #a78bfa; margin: 0.2rem 0;">${escapeHtml(p.tagline)}</div>
        <p style="font-size: 0.82rem; margin: 0.25rem 0;">${escapeHtml(p.overview)}</p>
        <div style="font-size: 0.76rem; color: #94a3b8;"><strong>Stack:</strong> ${escapeHtml(p.technologies.slice(0, 7).join(' • '))} · <code>project ${escapeHtml(p.id)}</code></div>
      </div>
    `).join('');
    this.appendOutput(`<div class="term-output-block"><div class="term-heading">Projects &amp; Systems</div>${projs}</div>`);
  }

  cmdProjectDetail(id) {
    if (!id) {
      this.appendOutput(`<div class="term-line">Usage: <code>project &lt;${escapeHtml(PROJECTS_DATA.map((p) => p.id).join(' | '))}&gt;</code></div>`);
      return;
    }
    const cleanId = id.toLowerCase();
    const proj = PROJECTS_DATA.find((p) => p.id.includes(cleanId) || cleanId.includes(p.id));
    if (!proj) {
      this.appendOutput(`<div class="term-error">Project not found: ${escapeHtml(id)}</div>`);
      return;
    }
    const bullets = proj.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('');
    this.appendOutput(`
      <div class="term-output-block">
        <div class="term-heading">Project Blueprint: ${escapeHtml(proj.title)}</div>
        <div style="color: #a78bfa; font-weight: 600;">"${escapeHtml(proj.tagline)}"</div>
        <p style="margin: 0.4rem 0;">${escapeHtml(proj.overview)}</p>
        <p><strong>Problem:</strong> ${escapeHtml(proj.challenge)}</p>
        <p><strong>Solution:</strong> ${escapeHtml(proj.solution)}</p>
        <ul style="padding-left: 1.2rem; margin: 0.35rem 0; font-size: 0.84rem;">${bullets}</ul>
        <p><strong>Technologies:</strong> ${escapeHtml(proj.technologies.join(', '))}</p>
        ${proj.liveUrl ? `<p><strong>Live:</strong> <a href="${escapeHtml(proj.liveUrl)}" target="_blank" rel="noopener noreferrer" class="term-link">${escapeHtml(proj.liveUrl)}</a></p>` : ''}
      </div>
    `);
  }

  cmdExperience() {
    const html = PORTFOLIO_DATA.experience.map((exp) => `
      <div class="term-card">
        <div style="display: flex; justify-content: space-between; gap: 8px;">
          <strong class="term-cyan">${escapeHtml(exp.role)}</strong>
          <span style="color: #94a3b8; font-size: 0.8rem;">${escapeHtml(exp.period)}</span>
        </div>
        <div style="color: #f59e0b; font-size: 0.84rem;">${escapeHtml(exp.company)} • ${escapeHtml(exp.location)}</div>
        <ul style="padding-left: 1.2rem; margin: 0.35rem 0; font-size: 0.82rem;">${exp.responsibilities.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
      </div>
    `).join('');
    this.appendOutput(`<div class="term-output-block"><div class="term-heading">Professional Work History</div>${html}</div>`);
  }

  cmdEducation() {
    const html = PORTFOLIO_DATA.education.map((edu) => `
      <div class="term-card">
        <div style="display: flex; justify-content: space-between; gap: 8px;">
          <strong class="term-cyan">${escapeHtml(edu.degree)}</strong>
          <span class="term-badge">${escapeHtml(edu.badge)}</span>
        </div>
        <div style="color: #a78bfa; font-size: 0.84rem;">${escapeHtml(edu.institution)} • ${escapeHtml(edu.location)}</div>
        <div style="color: #94a3b8; font-size: 0.78rem;">${escapeHtml(edu.period)}</div>
        <p style="margin-top: 0.3rem; font-size: 0.82rem;">${escapeHtml(edu.highlights)}</p>
      </div>
    `).join('');
    this.appendOutput(`<div class="term-output-block"><div class="term-heading">Educational Journey</div>${html}</div>`);
  }

  cmdAchievements() {
    const html = PORTFOLIO_DATA.achievements.map((ach) => `
      <div class="term-card">
        <div style="display: flex; justify-content: space-between; gap: 8px;">
          <strong class="term-cyan">${escapeHtml(ach.title)}</strong>
          <span class="term-badge">${escapeHtml(ach.badge)}</span>
        </div>
        <div style="color: #f59e0b; font-size: 0.84rem;">${escapeHtml(ach.organization)} (${escapeHtml(ach.date)})</div>
        <p style="margin-top: 0.3rem; font-size: 0.82rem;">${escapeHtml(ach.description)}</p>
      </div>
    `).join('');
    this.appendOutput(`<div class="term-output-block"><div class="term-heading">Honors &amp; Competitions</div>${html}</div>`);
  }

  cmdGoals() {
    const roadmap = PORTFOLIO_DATA.careerAmbitions.roadmap.map((r) => `
      <div style="margin-bottom: 0.4rem;">
        <span class="term-cyan"><strong>[${escapeHtml(r.step)}]</strong> ${escapeHtml(r.title)}</span> —
        <span style="color: #cbd5e1; font-size: 0.84rem;">${escapeHtml(r.desc)}</span>
      </div>
    `).join('');
    this.appendOutput(`<div class="term-output-block"><div class="term-heading">Career Roadmap</div>${roadmap}</div>`);
  }

  cmdInterests() {
    const p = PORTFOLIO_DATA.interests;
    const games = p.gaming.map((g) => `<span class="term-tag">${escapeHtml(g.name)} (${escapeHtml(g.tag)})</span>`).join(' ');
    this.appendOutput(`
      <div class="term-output-block">
        <div class="term-heading">Interests &amp; Practice</div>
        <p><strong>Gaming:</strong> ${games}</p>
        <p><strong>Coding:</strong> ${escapeHtml(p.coding)}</p>
      </div>
    `);
  }

  cmdContact() {
    this.appendOutput(`
      <div class="term-output-block">
        <div class="term-heading">Contact Channels</div>
        <p><strong>Email:</strong> <a href="mailto:${escapeHtml(PORTFOLIO_DATA.email)}" class="term-link">${escapeHtml(PORTFOLIO_DATA.email)}</a></p>
        <p><strong>Location:</strong> ${escapeHtml(PORTFOLIO_DATA.location)}</p>
        <p><strong>GitHub:</strong> <a href="${escapeHtml(PORTFOLIO_DATA.links.github)}" target="_blank" rel="noopener noreferrer" class="term-link">${escapeHtml(PORTFOLIO_DATA.links.github)}</a></p>
        <p><strong>LinkedIn:</strong> <a href="${escapeHtml(PORTFOLIO_DATA.links.linkedin)}" target="_blank" rel="noopener noreferrer" class="term-link">${escapeHtml(PORTFOLIO_DATA.links.linkedin)}</a></p>
      </div>
    `);
  }

  cmdSocials() {
    const l = PORTFOLIO_DATA.links;
    this.appendOutput(`
      <div class="term-output-block">
        <div class="term-heading">Verified Public Profiles</div>
        <div class="term-socials-grid">
          <div><a href="${escapeHtml(l.github)}" target="_blank" rel="noopener noreferrer" class="term-link">GitHub</a></div>
          <div><a href="${escapeHtml(l.linkedin)}" target="_blank" rel="noopener noreferrer" class="term-link">LinkedIn</a></div>
          <div><a href="${escapeHtml(l.leetcode)}" target="_blank" rel="noopener noreferrer" class="term-link">LeetCode</a></div>
          <div><a href="${escapeHtml(l.codechef)}" target="_blank" rel="noopener noreferrer" class="term-link">CodeChef</a></div>
          <div><a href="${escapeHtml(l.hackerrank)}" target="_blank" rel="noopener noreferrer" class="term-link">HackerRank</a></div>
          <div><a href="${escapeHtml(l.geeksforgeeks)}" target="_blank" rel="noopener noreferrer" class="term-link">GeeksforGeeks</a></div>
          <div><a href="${escapeHtml(l.youtube)}" target="_blank" rel="noopener noreferrer" class="term-link">YouTube (@be_a_techiegamer)</a></div>
          <div><a href="${escapeHtml(l.portfolio)}" target="_blank" rel="noopener noreferrer" class="term-link">Portfolio</a></div>
        </div>
      </div>
    `);
  }

  cmdSudo(args) {
    const subCmd = args.join(' ').toLowerCase();
    if (subCmd.includes('hire')) {
      try {
        confetti({ particleCount: 80, spread: 80, origin: { y: 0.6 }, colors: ['#10b981', '#34d399', '#00ff88'] });
      } catch {}
      this.appendOutput(`
        <div class="term-output-block" style="border: 1px solid #10b981; background: rgba(16, 185, 129, 0.08); padding: 0.9rem; border-radius: 8px;">
          <div style="font-weight: 700; color: #34d399;">[sudo] access granted for pavithran: Offer Initialized!</div>
          <p style="margin: 0.45rem 0;">Ready to build dependable full-stack &amp; applied AI systems with your team.</p>
          <a href="mailto:${escapeHtml(PORTFOLIO_DATA.email)}?subject=Engineering%20Role" class="term-link">Send Interview Email ↗</a>
        </div>
      `);
    } else {
      this.appendOutput(`<div class="term-error">pavithran is not in the sudoers file for <code>${escapeHtml(args[0] || 'root')}</code>. Try <code>sudo hire</code>.</div>`);
    }
  }

  cmdTheme(themeName) {
    const validThemes = ['dark', 'cyberpunk', 'matrix', 'dracula', 'amber'];
    if (!themeName) {
      this.appendOutput(`<div class="term-line">Current theme: <strong>${this.currentTheme}</strong>. Available: ${validThemes.join(', ')}</div>`);
      return;
    }
    const clean = themeName.toLowerCase();
    if (validThemes.includes(clean)) {
      this.setTheme(clean);
      this.appendOutput(`<div class="term-line">Switched terminal theme to <span class="term-cyan">${escapeHtml(clean)}</span>.</div>`);
    } else {
      this.appendOutput(`<div class="term-error">Unknown theme: ${escapeHtml(themeName)}. Choose from: ${validThemes.join(', ')}</div>`);
    }
  }

  cycleTheme() {
    const themes = ['dark', 'cyberpunk', 'matrix', 'dracula', 'amber'];
    this.setTheme(themes[(themes.indexOf(this.currentTheme) + 1) % themes.length]);
  }

  setTheme(theme) {
    this.currentTheme = theme;
    this.rootEl?.setAttribute('data-theme', theme);
  }

  cmdHistory() {
    const html = this.history.map((cmd, i) => `<div>${String(i + 1).padStart(4, ' ')}  ${escapeHtml(cmd)}</div>`).join('');
    this.appendOutput(`<pre class="term-pre">${html}</pre>`);
  }

  handleTabCompletion() {
    const raw = this.input.value;
    const trimmedLeft = raw.replace(/^\s+/, '');
    if (!trimmedLeft) return;

    const endsWithSpace = /\s$/.test(raw);
    const parts = trimmedLeft.trim().split(/\s+/);

    if (parts.length === 1 && !endsWithSpace) {
      const matches = this.commands.filter((c) => c.startsWith(parts[0].toLowerCase()));
      if (matches.length === 1) {
        this.input.value = `${matches[0]} `;
      } else if (matches.length > 1) {
        this.appendOutput(`<div class="term-line term-text-muted">${matches.join('   ')}</div>`);
        this.scrollToBottom();
      }
      return;
    }

    // Complete path argument in current directory or subdirectory
    const arg = endsWithSpace ? '' : parts[parts.length - 1];
    const lastSlash = arg.lastIndexOf('/');
    const dirPart = lastSlash >= 0 ? arg.slice(0, lastSlash + 1) : '';
    const prefix = lastSlash >= 0 ? arg.slice(lastSlash + 1) : arg;
    const targetDir = this.resolvePath(dirPart || '.');
    const dirNode = this.getNode(targetDir);
    if (!dirNode || dirNode.type !== 'dir') return;

    const names = Object.keys(dirNode.children).filter(
      (n) => (prefix.startsWith('.') || !n.startsWith('.')) && n.startsWith(prefix)
    );
    if (names.length === 1) {
      const hit = names[0];
      const suffix = dirNode.children[hit].type === 'dir' ? '/' : '';
      const before = endsWithSpace ? `${trimmedLeft}` : `${parts.slice(0, -1).join(' ')} `;
      this.input.value = `${before}${dirPart}${hit}${suffix}`;
    } else if (names.length > 1) {
      this.appendOutput(`<div class="term-line term-text-muted">${names.join('   ')}</div>`);
      this.scrollToBottom();
    }
  }

  startMatrix() {
    if (!this.matrixCanvas) return;
    this.matrixActive = true;
    this.matrixCanvas.classList.remove('hidden');

    const canvas = this.matrixCanvas;
    const ctx = canvas.getContext('2d');
    canvas.width = this.outputBody.clientWidth;
    canvas.height = this.outputBody.clientHeight;

    const chars = '01ABCDEFGHIJKLMNOPQRSTUVWXYZアイウエオカキクケコ';
    const fontSize = 14;
    const drops = Array.from({ length: Math.floor(canvas.width / fontSize) }, () => Math.floor(Math.random() * -30));

    const draw = () => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#00ff66';
      ctx.font = `${fontSize}px monospace`;
      drops.forEach((y, i) => {
        ctx.fillText(chars.charAt(Math.floor(Math.random() * chars.length)), i * fontSize, y * fontSize);
        drops[i] = y * fontSize > canvas.height && Math.random() > 0.975 ? 0 : y + 1;
      });
      this.matrixAnimId = requestAnimationFrame(draw);
    };
    draw();
    this.appendOutput('<div class="term-line" style="color: #00ff66;">MATRIX PROTOCOL ACTIVE — Press Ctrl+C or click screen to exit.</div>');
    this.scrollToBottom();
  }

  stopMatrix() {
    if (!this.matrixActive) return;
    this.matrixActive = false;
    if (this.matrixAnimId) cancelAnimationFrame(this.matrixAnimId);
    this.matrixAnimId = null;
    this.matrixCanvas?.classList.add('hidden');
  }

  printPromptLine(cmd, allowRawHtml = false) {
    const display = this.formatDisplayPath();
    const safeCmd = allowRawHtml ? cmd : escapeHtml(cmd);
    const lineHtml = `
      <div class="term-history-entry">
        <span class="term-prompt">
          <span class="prompt-user">pavithran@ubuntu</span><span class="prompt-colon">:</span><span class="prompt-path">${escapeHtml(display)}</span><span class="prompt-dollar">$</span>
        </span>
        <span class="term-entered-cmd">${safeCmd}</span>
      </div>
    `;
    this.historyLog.insertAdjacentHTML('beforeend', lineHtml);
  }

  appendOutput(html) {
    this.historyLog.insertAdjacentHTML('beforeend', html);
  }

  clearScreen() {
    if (this.historyLog) this.historyLog.innerHTML = '';
    this.input?.focus();
  }

  scrollToBottom() {
    if (this.outputBody) this.outputBody.scrollTop = this.outputBody.scrollHeight;
  }

  open() {
    this.isOpen = true;
    this.rootEl?.classList.remove('hidden');
    if (this.input) setTimeout(() => this.input.focus(), 100);
  }

  close() {
    if (this.isFloating) {
      this.isOpen = false;
      this.rootEl?.classList.add('hidden');
    } else {
      this.clearScreen();
    }
  }

  toggle() {
    if (this.isOpen && this.isFloating) this.close();
    else this.open();
  }
}
