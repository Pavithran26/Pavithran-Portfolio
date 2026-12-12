import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight, Image as ImageIcon, MapPin, X } from 'lucide-react';
import { PORTFOLIO_DATA as profile } from '../../data/portfolioData.js';
import '../../styles/interactive-book.css';

export interface BookPage {
  title?: string;
  content: React.ReactNode;
  backContent?: React.ReactNode;
  pageNumber: number;
}

export interface InteractiveBookProps {
  coverImage?: string;
  bookTitle?: string;
  bookAuthor?: string;
  bookBadge?: string;
  pages: BookPage[];
  open?: boolean;
  inline?: boolean;
  onClose?: () => void;
}

const BOOK_OPEN_DURATION = 1.25;
const EASING: [number, number, number, number] = [0.25, 0, 0, 1];

export function InteractiveBook({
  coverImage = '',
  bookTitle = 'Book Title',
  bookAuthor = 'Author Name',
  bookBadge = 'Academic Chapter',
  pages,
  open = true,
  inline = false,
  onClose,
}: InteractiveBookProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(-1);
  const [isHovering, setIsHovering] = useState(false);
  const [hostWidth, setHostWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const updateWidth = () => {
      if (inline && wrapRef.current) {
        setHostWidth(wrapRef.current.clientWidth || window.innerWidth);
      } else {
        setHostWidth(window.innerWidth);
      }
    };
    updateWidth();
    let ro: ResizeObserver | null = null;
    if (inline && wrapRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateWidth);
      ro.observe(wrapRef.current);
    }
    window.addEventListener('resize', updateWidth, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [inline]);

  // Automatically swing the front cover open shortly after opening/switching an institution book
  useEffect(() => {
    if (!open) {
      setIsOpen(false);
      setCurrentPageIndex(-1);
      return;
    }
    setCurrentPageIndex(-1);
    if (inline) setIsOpen(false);
    const timer = window.setTimeout(() => setIsOpen(true), reduceMotion ? 0 : inline ? 140 : 180);
    return () => window.clearTimeout(timer);
  }, [open, bookTitle, inline, reduceMotion]);

  const pageWidth = useMemo(() => {
    if (inline) {
      if (hostWidth < 400) return Math.max(134, Math.floor((hostWidth - 22) / 2));
      if (hostWidth < 580) return Math.max(162, Math.floor((hostWidth - 28) / 2));
      return Math.min(286, Math.floor((hostWidth - 32) / 2));
    }
    if (hostWidth < 460) return Math.max(150, Math.floor((hostWidth - 34) / 2));
    if (hostWidth < 780) return Math.max(210, Math.floor((hostWidth - 52) / 2));
    return 345;
  }, [hostWidth, inline]);

  const pageHeight = useMemo(() => Math.round(pageWidth * (inline ? 1.32 : 1.38)), [pageWidth, inline]);
  const openDuration = reduceMotion ? 0 : BOOK_OPEN_DURATION;
  const flipDuration = reduceMotion ? 0 : 0.6;

  const handleOpenBook = () => setIsOpen(true);

  const handleCloseBook = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setIsOpen(false);
    setCurrentPageIndex(-1);
    onClose?.();
  };

  const nextPage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isOpen) {
      setIsOpen(true);
      return;
    }
    setCurrentPageIndex((prev) => (prev < pages.length - 1 ? prev + 1 : prev));
  };

  const prevPage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentPageIndex((prev) => (prev >= 0 ? prev - 1 : prev));
  };

  useEffect(() => {
    if (!open || inline) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextPage();
      if (e.key === 'ArrowLeft') prevPage();
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseBook();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div ref={wrapRef} className={inline ? 'ib-inline-book-wrap' : undefined}>
      <div
        className="ib-stage"
        style={{
          width: isOpen ? pageWidth * 2 + 16 : pageWidth + 32,
          height: pageHeight + 16,
        }}
      >
        <motion.div
          className="ib-book-shell"
          style={{ width: pageWidth, height: pageHeight }}
          initial={{ x: 0 }}
          animate={{ x: isOpen ? pageWidth / 2 : 0 }}
          transition={{ duration: openDuration, ease: EASING }}
        >
          {/* Front Cover */}
          <motion.div
            className="ib-cover-leaf"
            initial={{ rotateY: 0, zIndex: 100 }}
            animate={{
              rotateY: isOpen ? -180 : isHovering ? -15 : 0,
              zIndex: isOpen ? 0 : 100,
            }}
            transition={{
              rotateY: { duration: openDuration, ease: EASING },
              zIndex: { delay: isOpen ? openDuration * 0.6 : openDuration * 0.4 },
            }}
            onClick={!isOpen ? handleOpenBook : undefined}
            onHoverStart={() => !isOpen && setIsHovering(true)}
            onHoverEnd={() => setIsHovering(false)}
          >
            {/* Front Cover Face */}
            <div className="ib-face ib-cover-front" style={{ transform: 'translateZ(0.5px)' }}>
              {coverImage ? (
                <div className="ib-cover-photo" style={{ backgroundImage: `url(${coverImage})` }} />
              ) : null}
              <div className="ib-cover-scrim" />
              <div className="ib-cover-frame" />
              <div className="ib-spine-shine" />
              <div className="ib-spine-groove" />
              <div className="ib-cover-ornament">
                <span className="ib-cover-badge">{bookBadge}</span>
                <div className="ib-cover-titles">
                  <h2>{bookTitle}</h2>
                  <p>{bookAuthor}</p>
                </div>
              </div>
            </div>

            {/* Inner Front Cover */}
            <div
              className="ib-face ib-cover-inner"
              style={{ transform: 'rotateY(180deg) translateZ(0.5px)' }}
              onClick={(e) => {
                e.stopPropagation();
                prevPage();
              }}
            >
              <div className="ib-inner-cover-box">
                <h3>{bookTitle}</h3>
                <div className="ib-divider-line" />
                <p className="ib-inner-sub">Education Chronicle</p>
              </div>
            </div>
          </motion.div>

          {/* Pages Stack */}
          <div className="ib-pages-stack">
            {pages.map((page, index) => {
              const isFlipped = index <= currentPageIndex;
              return (
                <motion.div
                  key={`${bookTitle}-${page.pageNumber}`}
                  className="ib-page-sheet"
                  initial={{ rotateY: 0, zIndex: pages.length - index }}
                  animate={{
                    rotateY: isFlipped ? -180 : 0,
                    zIndex: isFlipped ? index + 1 : pages.length - index,
                  }}
                  transition={{
                    duration: flipDuration,
                    ease: [0.645, 0.045, 0.355, 1],
                  }}
                >
                  {/* Right Page (Front Face) */}
                  <div
                    className="ib-face ib-page-front"
                    style={{ transform: 'translateZ(0.5px)' }}
                    onClick={nextPage}
                  >
                    <div className="ib-spine-shadow-left" />
                    <div className="ib-page-num ib-page-num--right">{page.pageNumber * 2 - 1}</div>
                    <div className="ib-page-body">
                      {page.title ? <h4>{page.title}</h4> : null}
                      {page.content}
                    </div>
                  </div>

                  {/* Left Page (Back Face) */}
                  <div
                    className="ib-face ib-page-back"
                    style={{ transform: 'rotateY(180deg) translateZ(0.5px)' }}
                    onClick={prevPage}
                  >
                    <div className="ib-spine-shadow-right" />
                    <div className="ib-page-num ib-page-num--left">{page.pageNumber * 2}</div>
                    <div className="ib-page-body">
                      {page.backContent || (
                        <div className="ib-back-end">
                          <p>Turn back or continue reading</p>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* Static Back Cover */}
            <div className="ib-face ib-back-cover" style={{ transform: 'translateZ(-1px)', zIndex: -1 }}>
              <div className="ib-back-end">
                <p>The End</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Controls & Navigation Hint */}
      {isOpen ? (
        <div className="ib-controls-bar">
          <button
            type="button"
            className="ib-nav-btn"
            onClick={prevPage}
            disabled={currentPageIndex < 0}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <button
            type="button"
            className="ib-nav-btn"
            onClick={nextPage}
            disabled={currentPageIndex >= pages.length - 1}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      ) : (
        <button type="button" className="ib-hint-text" onClick={handleOpenBook}>
          Click to Open Book
        </button>
      )}
    </div>
  );
}

function buildEducationPages(educationIndex: number) {
  const item = profile.education[educationIndex] || profile.education[0];
  if (!item) return { item: null, pages: [] as BookPage[] };

  const mapsQuery = item.location ? encodeURIComponent(`${item.institution}, ${item.location}`) : '';
  const mapsHref = mapsQuery ? `https://www.google.com/maps/search/?api=1&query=${mapsQuery}` : '';

  const pages: BookPage[] = [
    {
      pageNumber: 1,
      title: 'Academic Chapter',
      content: (
        <div>
          <div className="ib-meta-block">
            <div className="ib-meta-row">
              <span>Degree / Program</span>
              <strong>{item.degree}</strong>
            </div>
            <div className="ib-meta-row">
              <span>Timeline</span>
              <strong>{item.period || item.badge}</strong>
            </div>
            {item.location ? (
              <div className="ib-meta-row">
                <span>Location</span>
                <strong>{item.location}</strong>
              </div>
            ) : null}
          </div>
          <p>{item.highlights}</p>
        </div>
      ),
      backContent: (
        <div>
          <h4>Reflections &amp; Focus</h4>
          <p>
            Each chapter across {item.institution} shaped both foundational thinking and practical
            problem-solving skills.
          </p>
          <div className="ib-photo-slot">
            <ImageIcon size={22} color="#7f877f" style={{ margin: '0 auto' }} />
            <p>Campus memories · Photos coming soon</p>
          </div>
          {mapsHref ? (
            <a
              className="ib-map-link"
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              <MapPin size={14} /> View on Google Maps
            </a>
          ) : null}
        </div>
      ),
    },
    {
      pageNumber: 2,
      title: 'Timeline Context',
      content: (
        <div>
          <p>
            <strong>Institution:</strong> {item.institution}
          </p>
          <p>
            <strong>Stage:</strong> {item.badge || 'Education'}
          </p>
          <p>
            Click the next page or use the navigation buttons below to browse through the chronicle.
            Campus photos for this institution can be added anytime.
          </p>
        </div>
      ),
      backContent: (
        <div className="ib-back-end">
          <p>Chapter Complete — {item.period}</p>
          <span className="ib-inner-sub">Flip right side to reach the back cover</span>
        </div>
      ),
    },
  ];

  return { item, pages };
}

export interface EducationBookInlineProps {
  educationIndex: number;
}

export function EducationBookInline({ educationIndex }: EducationBookInlineProps) {
  const { item, pages } = buildEducationPages(educationIndex);
  if (!item) return null;

  return (
    <div className="ib-inline-stage-card">
      <div className="ib-inline-topbar">
        <span className="ib-modal-eyebrow">
          <BookOpen size={14} /> {item.badge || 'Education'}
        </span>
        <span className="ib-inline-flip-hint">Click page to turn</span>
      </div>
      <InteractiveBook
        bookTitle={item.institution}
        bookAuthor={item.degree}
        bookBadge={item.period || item.badge || 'Education'}
        pages={pages}
        open={true}
        inline={true}
      />
    </div>
  );
}

export interface EducationBookModalProps {
  open: boolean;
  educationIndex: number;
  onClose: () => void;
}

export function EducationBookModal({ open, educationIndex, onClose }: EducationBookModalProps) {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const { item, pages } = buildEducationPages(educationIndex);

  useEffect(() => {
    if (open) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
        if (returnFocusRef.current?.isConnected) {
          window.setTimeout(() => returnFocusRef.current?.focus({ preventScroll: true }), 40);
        }
      };
    }
  }, [open]);

  if (!item || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="ib-modal"
          className="ib-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label={`${item.institution} book`}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="ib-modal-topbar">
            <span className="ib-modal-eyebrow">
              <BookOpen size={14} /> {item.badge || 'Education'}
            </span>
            <button
              type="button"
              className="ib-close-btn"
              onClick={onClose}
              aria-label="Close institution book"
            >
              <X size={20} />
            </button>
          </div>

          <InteractiveBook
            bookTitle={item.institution}
            bookAuthor={item.degree}
            bookBadge={item.period || item.badge || 'Education'}
            pages={pages}
            open={open}
            onClose={onClose}
          />
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}

export default InteractiveBook;
