import * as React from 'react';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { DevTerminalConsole } from '../DevTerminalConsole.js';
import '../../styles/terminal-sheet.css';

// Shared body scroll lock matching the ShareSheet interaction model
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

export interface TerminalSheetProps {
  open: boolean;
  onClose: () => void;
  onTerminalInstance?: (instance: DevTerminalConsole | null) => void;
}

export function TerminalSheet({ open, onClose, onTerminalInstance }: TerminalSheetProps) {
  const mounted = useSyncExternalStore(subscribeToMount, getClientMountSnapshot, getServerMountSnapshot);
  const [cwdDisplay, setCwdDisplay] = useState('~');
  const [maximized, setMaximized] = useState(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const terminalMountRef = useRef<HTMLDivElement | null>(null);
  const terminalInstanceRef = useRef<DevTerminalConsole | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const mountId = useId().replace(/:/g, '');
  const reduced = useReducedMotion();

  useEffect(() => {
    if (open) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
    } else {
      terminalInstanceRef.current?.stopMatrix?.();
      const opener = returnFocusRef.current;
      if (opener?.isConnected) {
        setTimeout(() => opener.focus({ preventScroll: true }), 40);
      }
    }
  }, [open]);

  // Body scroll lock & Escape + Tab focus trap (while letting terminal Tab complete commands)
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

  useEffect(() => {
    if (!mounted || !open) return;
    const mountEl = terminalMountRef.current;
    if (!mountEl) return;

    if (!terminalInstanceRef.current || !mountEl.querySelector('#term-box-root')) {
      mountEl.id = `kts-term-${mountId}`;
      const instance = new DevTerminalConsole(mountEl.id, {
        isFloating: false,
        onCwdChange: (nextCwd: string) => setCwdDisplay(nextCwd || '~'),
      });
      if (instance.input) {
        instance.input.setAttribute('aria-label', 'Linux terminal command');
      }
      instance.close = () => onClose();
      terminalInstanceRef.current = instance;
      onTerminalInstance?.(instance);
    }

    const focusTimer = window.setTimeout(() => {
      terminalInstanceRef.current?.input?.focus({ preventScroll: true });
    }, 60);

    return () => window.clearTimeout(focusTimer);
  }, [mounted, open, mountId, onClose, onTerminalInstance]);

  useEffect(() => {
    return () => {
      terminalInstanceRef.current?.stopMatrix?.();
      onTerminalInstance?.(null);
    };
  }, [onTerminalInstance]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="kts-root" data-theme="dark" data-lenis-prevent="" data-lenis-prevent-wheel="">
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
            className={`kts-sheet kts-gnome-window${maximized ? ' is-maximized' : ''}`}
            initial={{ opacity: 0, y: reduced ? 0 : 54, scale: reduced ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduced ? 0 : 38, scale: reduced ? 1 : 0.98 }}
            transition={reduced ? { duration: 0 } : sheetTransition}
          >
            {/* Authentic Ubuntu GNOME Terminal Headerbar */}
            <div className="kts-gnome-bar">
              <div className="kts-gnome-tools">
                <button
                  type="button"
                  className="kts-gnome-chip"
                  onClick={() => terminalInstanceRef.current?.clearScreen()}
                  title="Clear scrollback (Ctrl+L)"
                >
                  clear
                </button>
                <button
                  type="button"
                  className="kts-gnome-chip"
                  onClick={() => terminalInstanceRef.current?.cycleTheme()}
                  title="Cycle TTY color palette"
                >
                  theme
                </button>
              </div>

              <div className="kts-gnome-title" id={titleId}>
                <span className="kts-gnome-badge" aria-hidden="true">bash</span>
                <span>pavithran@ubuntu: {cwdDisplay}</span>
              </div>

              <div className="kts-gnome-controls">
                <button
                  type="button"
                  className="kts-win-btn"
                  onClick={() => setMaximized((prev) => !prev)}
                  aria-label={maximized ? 'Restore terminal size' : 'Maximize terminal'}
                  aria-pressed={maximized}
                  title={maximized ? 'Restore' : 'Maximize'}
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                    <rect x="2" y="2" width="8" height="8" rx="1" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="kts-win-btn kts-win-close"
                  onClick={onClose}
                  aria-label="Close terminal"
                  title="Close (Esc)"
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="kts-console-shell">
              <div ref={terminalMountRef} className="kts-console-mount" />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default TerminalSheet;
