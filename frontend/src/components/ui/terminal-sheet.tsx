import * as React from 'react';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { DevTerminalConsole } from '../DevTerminalConsole.js';
import { PORTFOLIO_DATA as profile } from '../../data/portfolioData.js';
import '../../styles/terminal-sheet.css';

// Shared body scroll lock matching the VengeanceUI ShareSheet interaction model
let bodyScrollLocks = 0;
let bodyOverflowBeforeLock = '';
function lockBodyScroll() {
  if (bodyScrollLocks === 0) {
    bodyOverflowBeforeLock = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  bodyScrollLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    bodyScrollLocks -= 1;
    if (bodyScrollLocks === 0) {
      document.body.style.overflow = bodyOverflowBeforeLock;
    }
  };
}

const subscribeToMount = () => () => {};
const getClientMountSnapshot = () => true;
const getServerMountSnapshot = () => false;

const sheetTransition = { type: 'spring' as const, stiffness: 410, damping: 34 };

type IconName =
  | 'help'
  | 'about'
  | 'projects'
  | 'skills'
  | 'matrix'
  | 'more'
  | 'close'
  | 'back'
  | 'arrow'
  | 'check'
  | 'experience'
  | 'education'
  | 'achievements'
  | 'resume'
  | 'clear'
  | 'link';

function SheetIcon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    help: (
      <>
        <polyline points="4 17 10 11 4 5" />
        <line x1="12" y1="19" x2="20" y2="19" />
      </>
    ),
    about: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </>
    ),
    projects: (
      <>
        <rect x="3" y="4" width="18" height="14" rx="2.5" />
        <path d="m8 11 2.5 2.5L16 8" />
      </>
    ),
    skills: (
      <>
        <path d="m16 18 6-6-6-6" />
        <path d="m8 6-6 6 6 6" />
      </>
    ),
    matrix: (
      <>
        <path d="M5 4v16M12 4v16M19 4v16" />
        <circle cx="5" cy="9" r="1.4" fill="currentColor" />
        <circle cx="12" cy="14" r="1.4" fill="currentColor" />
        <circle cx="19" cy="7" r="1.4" fill="currentColor" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r=".8" fill="currentColor" />
        <circle cx="12" cy="12" r=".8" fill="currentColor" />
        <circle cx="19" cy="12" r=".8" fill="currentColor" />
      </>
    ),
    close: <path d="M6 6l12 12M18 6 6 18" />,
    back: <path d="m14 5-7 7 7 7" />,
    arrow: <path d="m9 5 7 7-7 7" />,
    check: <path d="m5 12 4.5 4.5L19 7" />,
    experience: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </>
    ),
    education: (
      <>
        <path d="m3 9 9-4 9 4-9 4-9-4Z" />
        <path d="M7 11.5v4.5c0 1.8 2.2 3 5 3s5-1.2 5-3v-4.5" />
      </>
    ),
    achievements: (
      <>
        <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
        <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
      </>
    ),
    resume: (
      <>
        <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z" />
        <path d="M14 2v5h5M9 13h6M9 17h4" />
      </>
    ),
    clear: (
      <>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      </>
    ),
    link: (
      <>
        <path d="m10 13 4-4" />
        <path d="M8.5 16.3 6.6 18A3.2 3.2 0 0 1 2 13.4l4.4-4.5A3.2 3.2 0 0 1 11 9" />
        <path d="M15.5 7.7 17.4 6A3.2 3.2 0 0 1 22 10.6l-4.4 4.5A3.2 3.2 0 0 1 13 15" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

const quickCommands: Array<{ icon: IconName; label: string; cmd: string | 'more' }> = [
  { icon: 'help', label: 'Help', cmd: 'help' },
  { icon: 'about', label: 'About', cmd: 'about' },
  { icon: 'projects', label: 'Projects', cmd: 'projects' },
  { icon: 'skills', label: 'Skills', cmd: 'skills' },
  { icon: 'matrix', label: 'Matrix', cmd: 'matrix' },
  { icon: 'more', label: 'More', cmd: 'more' },
];

export interface TerminalSheetProps {
  open: boolean;
  onClose: () => void;
  onTerminalInstance?: (instance: DevTerminalConsole | null) => void;
}

export function TerminalSheet({ open, onClose, onTerminalInstance }: TerminalSheetProps) {
  const mounted = useSyncExternalStore(subscribeToMount, getClientMountSnapshot, getServerMountSnapshot);
  const [view, setView] = useState<'console' | 'more' | 'copied'>('console');
  const [feedback, setFeedback] = useState('');
  const [siteLight, setSiteLight] = useState(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const terminalMountRef = useRef<HTMLDivElement | null>(null);
  const terminalInstanceRef = useRef<DevTerminalConsole | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const mountId = useId().replace(/:/g, '');
  const reduced = useReducedMotion();

  // Sync automatically with the portfolio's active dark/light appearance
  useEffect(() => {
    const sync = () => {
      const appearance = document.documentElement.dataset.appearance;
      if (appearance === 'light') {
        setSiteLight(true);
      } else if (appearance === 'dark') {
        setSiteLight(false);
      } else {
        setSiteLight(!document.documentElement.classList.contains('dark'));
      }
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-appearance'],
    });
    return () => mo.disconnect();
  }, []);

  // Capture focus opener on open and restore it cleanly on close
  useEffect(() => {
    if (open) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setView('console');
      setFeedback('');
    } else {
      terminalInstanceRef.current?.stopMatrix?.();
      const opener = returnFocusRef.current;
      if (opener?.isConnected) {
        setTimeout(() => opener.focus({ preventScroll: true }), 40);
      }
    }
  }, [open]);

  // Lock body scroll & manage Escape + Tab trap while preserving terminal Tab autocomplete
  useEffect(() => {
    if (!mounted || !open) return;
    const releaseScrollLock = lockBodyScroll();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      if (e.defaultPrevented || document.activeElement?.id === 'term-cli-input') return;

      const nodes = sheetRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]'
      );
      if (!nodes?.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!sheetRef.current?.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      releaseScrollLock();
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, mounted, onClose]);

  // Instantiate interactive DevTerminalConsole once while open, preserving output across subviews
  useEffect(() => {
    if (!mounted || !open) return;
    const mountEl = terminalMountRef.current;
    if (!mountEl) return;

    if (!terminalInstanceRef.current || !mountEl.querySelector('#term-box-root')) {
      mountEl.id = `kts-term-${mountId}`;
      const instance = new DevTerminalConsole(mountEl.id, { isFloating: false });
      if (instance.input) {
        instance.input.setAttribute('aria-label', 'Terminal command');
      }
      instance.close = () => onClose();
      terminalInstanceRef.current = instance;
      onTerminalInstance?.(instance);
    }

    if (view === 'console') {
      const focusTimer = window.setTimeout(() => {
        terminalInstanceRef.current?.input?.focus({ preventScroll: true });
      }, 60);
      return () => window.clearTimeout(focusTimer);
    }
  }, [mounted, open, view, mountId, onClose, onTerminalInstance]);

  // Stop matrix animation when component unmounts
  useEffect(() => {
    return () => {
      terminalInstanceRef.current?.stopMatrix?.();
      onTerminalInstance?.(null);
    };
  }, [onTerminalInstance]);

  const runCommand = (cmd: string) => {
    setFeedback('');
    if (view !== 'console') {
      setView('console');
    }
    window.requestAnimationFrame(() => {
      const term = terminalInstanceRef.current;
      if (!term) return;
      if (term.matrixActive && cmd !== 'matrix') term.stopMatrix();
      term.executeCommand(cmd);
      term.input?.focus({ preventScroll: true });
    });
  };

  const copyPortfolioLink = async () => {
    const shareUrl = profile.website || window.location.origin;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const el = document.createElement('textarea');
        el.value = shareUrl;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.append(el);
        el.select();
        document.execCommand('copy');
        el.remove();
      }
      setFeedback('');
      setView('copied');
    } catch {
      setFeedback('Could not copy link. Check clipboard permission.');
    }
  };

  const moreActions: Array<{ icon: IconName; label: string; hint: string; action: () => void }> = [
    { icon: 'experience', label: 'Career Timeline', hint: 'experience', action: () => runCommand('experience') },
    { icon: 'education', label: 'Education History', hint: 'education', action: () => runCommand('education') },
    { icon: 'achievements', label: 'Awards & Recognition', hint: 'achievements', action: () => runCommand('achievements') },
    { icon: 'resume', label: 'Read Resume File', hint: 'cat resume.txt', action: () => runCommand('cat resume.txt') },
    { icon: 'clear', label: 'Clear Terminal Output', hint: 'clear', action: () => runCommand('clear') },
    { icon: 'link', label: 'Copy Portfolio Link', hint: 'https://pavithran26.net', action: copyPortfolioLink },
  ];

  const resolvedTheme = siteLight ? 'light' : 'dark';

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={`kts-root kts-${resolvedTheme}`} data-theme={resolvedTheme}>
          <motion.div
            className="kts-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          />

          <motion.div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="kts-sheet"
            initial={{ opacity: 0, y: reduced ? 0 : 70, scale: reduced ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduced ? 0 : 50, scale: reduced ? 1 : 0.98 }}
            transition={reduced ? { duration: 0 } : sheetTransition}
          >
            <div className="kts-handle" aria-hidden="true" />

            {view === 'copied' ? (
              <div className="kts-success">
                <span className="kts-check">
                  <SheetIcon name="check" size={22} />
                </span>
                <h3 id={titleId}>Portfolio link copied!</h3>
                <p>https://www.pavithran26.net/ is ready to paste anywhere.</p>
                <button type="button" className="kts-done" onClick={() => setView('console')}>
                  Back to Terminal
                </button>
              </div>
            ) : (
              <>
                <div className="kts-heading">
                  <div className="kts-heading-main">
                    {view !== 'console' && (
                      <button
                        type="button"
                        className="kts-back"
                        onClick={() => {
                          setView('console');
                          setFeedback('');
                        }}
                        aria-label="Back to terminal"
                      >
                        <SheetIcon name="back" size={16} />
                      </button>
                    )}
                    <div>
                      <h2 id={titleId}>{view === 'more' ? 'Terminal Commands' : 'Developer Terminal'}</h2>
                      <p>
                        {view === 'more'
                          ? 'Choose a quick command to run'
                          : 'pavithran@ubuntu: ~ · Press Tab for autocomplete'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="kts-close"
                    onClick={onClose}
                    aria-label="Close developer terminal"
                  >
                    <SheetIcon name="close" size={16} />
                  </button>
                </div>

                {view === 'console' && (
                  <div className="kts-grid" aria-label="Quick terminal commands">
                    {quickCommands.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        className="kts-dest"
                        onClick={() => {
                          if (item.cmd === 'more') {
                            setFeedback('');
                            setView('more');
                          } else {
                            runCommand(item.cmd);
                          }
                        }}
                      >
                        <span className={`kts-icon kts-icon--${item.icon}`}>
                          <SheetIcon name={item.icon} size={18} />
                        </span>
                        <span className="kts-label">{item.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div
                  className="kts-console-shell"
                  style={{ display: view === 'console' ? 'flex' : 'none' }}
                >
                  <div ref={terminalMountRef} className="kts-console-mount" />
                </div>

                {view === 'more' && (
                  <div className="kts-list-scroll">
                    <div className="kts-list">
                      {moreActions.map((item) => (
                        <button key={item.label} type="button" onClick={item.action}>
                          <SheetIcon name={item.icon} size={18} />
                          <span>{item.label}</span>
                          <code>{item.hint}</code>
                          <SheetIcon name="arrow" size={15} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {feedback && (
                  <p className="kts-feedback" role="status">
                    {feedback}
                  </p>
                )}
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default TerminalSheet;
