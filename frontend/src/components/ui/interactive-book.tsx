import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight, Image as ImageIcon, MapPin, RefreshCcw, X } from 'lucide-react';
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
  onClose?: () => void;
}

const BOOK_OPEN_DURATION = 1.5;
const EASING: [number, number, number, number] = [0.25, 0, 0, 1];

export function InteractiveBook({
  coverImage = '',
  bookTitle = 'Book Title',
  bookAuthor = 'Author Name',
  bookBadge = 'Academic Chapter',
  pages,
  open = true,
  onClose,
}: InteractiveBookProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(-1);
  const [isHovering, setIsHovering] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Automatically swing the front cover open shortly after opening an institution book
  useEffect(() => {
    if (!open) {
      setIsOpen(false);
      setCurrentPageIndex(-1);
      return;
    }
    setCurrentPageIndex(-1);
    const timer = window.setTimeout(() => setIsOpen(true), reduceMotion ? 0 : 180);
    return () => window.clearTimeout(timer);
  }, [open, bookTitle, reduceMotion]);

  const pageWidth = useMemo(() => {
    if (viewportWidth < 460) return Math.max(150, Math.floor((viewportWidth - 34) / 2));
    if (viewportWidth < 780) return Math.max(210, Math.floor((viewportWidth - 52) / 2));
    return 345;
  }, [viewportWidth]);

  const pageHeight = useMemo(() => Math.round(pageWidth * 1.38), [pageWidth]);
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

  const restartBook = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentPageIndex(-1);
  };

  useEffect(() => {
    if (!open) return;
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
    <>
      <div
        className="ib-stage"
        style={{
          width: isOpen ? pageWidth * 2 + 24 : pageWidth + 40,
          height: pageHeight + 24,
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
                <button type="button" className="ib-restart-btn" onClick={restartBook}>
                  <RefreshCcw size={14} /> Read Again
                </button>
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
          <span className="ib-page-indicator">
            Sheet {Math.max(0, currentPageIndex + 1)} / {pages.length}
          </span>
          <button
            type="button"
            className="ib-nav-btn"
            onClick={nextPage}
            disabled={currentPageIndex >= pages.length - 1}
          >
            Next <ChevronRight size={16} />
          </button>
          {currentPageIndex >= 0 && (
            <button type="button" className="ib-nav-btn" onClick={restartBook} title="Back to start">
              <RefreshCcw size={14} />
            </button>
          )}
        </div>
      ) : (
        <button type="button" className="ib-hint-text" onClick={handleOpenBook}>
          Click to Open Book
        </button>
      )}
    </>
  );
}

export interface EducationBookModalProps {
  open: boolean;
  educationIndex: number;
  onClose: () => void;
}

export function EducationBookModal({ open, educationIndex, onClose }: EducationBookModalProps) {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const item = profile.education[educationIndex] || profile.education[0];
  const mapsQuery = item?.location ? encodeURIComponent(`${item.institution}, ${item.location}`) : '';
  const mapsHref = mapsQuery ? `https://www.google.com/maps/search/?api=1&query=${mapsQuery}` : '';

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
            Click the next page or use keyboard arrows (← / →) to browse through the chronicle. Photos
            for this institution can be added anytime.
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
              <BookOpen size={14} /> {item.badge || 'Education'} · 0{educationIndex + 1} / 04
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
