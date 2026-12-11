import * as React from 'react';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { DevTerminalConsole } from '../DevTerminalConsole.js';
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

export interface TerminalSheetProps {
  open: boolean;
  onClose: () => void;
  onTerminalInstance?: (instance: DevTerminalConsole | null) => void;
}

export function TerminalSheet({ open, onClose, onTerminalInstance }: TerminalSheetProps) {
  const mounted = useSyncExternalStore(subscribeToMount, getClientMountSnapshot, getServerMountSnapshot);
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

  // Instantiate clean interactive DevTerminalConsole inside the sheet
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

    const focusTimer = window.setTimeout(() => {
      terminalInstanceRef.current?.input?.focus({ preventScroll: true });
    }, 60);

    return () => window.clearTimeout(focusTimer);
  }, [mounted, open, mountId, onClose, onTerminalInstance]);

  // Stop matrix animation cleanly on unmount
  useEffect(() => {
    return () => {
      terminalInstanceRef.current?.stopMatrix?.();
      onTerminalInstance?.(null);
    };
  }, [onTerminalInstance]);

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

            <div className="kts-heading">
              <div className="kts-heading-main">
                <div>
                  <h2 id={titleId}>Developer Terminal</h2>
                  <p>pavithran@ubuntu: ~ · Press Tab for autocomplete</p>
                </div>
              </div>
              <button
                type="button"
                className="kts-close"
                onClick={onClose}
                aria-label="Close developer terminal"
              >
                <svg
                  width={16}
                  height={16}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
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
