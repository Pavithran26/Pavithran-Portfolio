import React from 'react';
import { technologyIcons } from '../TechnologyIcons.js';
import { GooeySearch } from './gooey-search.jsx';
import { GenerateButton } from '@/components/ui/generate-button';

const INITIAL_VISIBLE_ROWS = 5;

function getFallbackColumnCount() {
  if (typeof window === 'undefined') return 5;
  const width = window.innerWidth;
  if (width <= 365) return 1;
  if (width <= 759) return 2;
  if (width <= 920) return 3;
  if (width <= 1180) return 4;
  return 5;
}

/** Filterable staggered technology explorer based on the VengeanceUI reference. */
export function StaggeredGrid({ items = [], className = '' }) {
  const [activeCategory, setActiveCategory] = React.useState('All');
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [columnCount, setColumnCount] = React.useState(getFallbackColumnCount);
  const gridRef = React.useRef(null);
  const categories = ['All', ...new Set(items.map(item => item.category).filter(Boolean))];
  const [searchQuery, setSearchQuery] = React.useState('');
  const categoryItems = activeCategory === 'All' ? items : items.filter(item => item.category === activeCategory);
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleItems = normalizedSearch
    ? categoryItems.filter(item => `${item.title} ${item.category} ${item.description}`.toLowerCase().includes(normalizedSearch))
    : categoryItems;
  const initialLimit = Math.max(1, columnCount) * INITIAL_VISIBLE_ROWS;
  const shouldClamp = !normalizedSearch && !isExpanded && visibleItems.length > initialLimit;
  const displayedItems = shouldClamp ? visibleItems.slice(0, initialLimit) : visibleItems;
  const remainingCount = Math.max(0, visibleItems.length - displayedItems.length);
  const canCollapse = !normalizedSearch && isExpanded && visibleItems.length > initialLimit;
  const countFor = category => category === 'All' ? items.length : items.filter(item => item.category === category).length;
  const searchItems = React.useMemo(() => items.map(item => item.title), [items]);
  const searchTechnology = React.useCallback(query => {
    const normalizedQuery = query.trim().toLowerCase();
    return items
      .filter(item => `${item.title} ${item.category} ${item.description}`.toLowerCase().includes(normalizedQuery))
      .sort((a, b) => {
        const aName = a.title.toLowerCase();
        const bName = b.title.toLowerCase();
        return Number(!aName.startsWith(normalizedQuery)) - Number(!bName.startsWith(normalizedQuery)) || aName.localeCompare(bName);
      })
      .slice(0, 4)
      .map(item => item.title);
  }, [items]);
  const selectTechnology = React.useCallback(title => {
    // A search selection must not replace the original 107-card design with a
    // one-card view. Restore the full index, then take the user to its tile.
    setActiveCategory('All');
    setIsExpanded(true);
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const card = [...(gridRef.current?.querySelectorAll('[data-tool-title]') || [])]
        .find(element => element.dataset.toolTitle === title);
      if (!card) return;
      card.classList.add('is-search-target');
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      window.setTimeout(() => card.classList.remove('is-search-target'), 1800);
    }));
  }, []);

  // Measure actual CSS grid column count so "first 5 lines" works accurately
  // across desktop (5 cols), tablet (3-4 cols), and mobile (1-2 cols).
  React.useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;

    const measureColumns = () => {
      const template = window.getComputedStyle(grid).gridTemplateColumns;
      if (template && template !== 'none') {
        const cols = template.trim().split(/\s+/).filter(Boolean).length;
        if (cols > 0) {
          setColumnCount(prev => (prev === cols ? prev : cols));
          return;
        }
      }
      const fallback = getFallbackColumnCount();
      setColumnCount(prev => (prev === fallback ? prev : fallback));
    };

    measureColumns();
    let resizeObserver = null;
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(measureColumns);
      resizeObserver.observe(grid);
    }
    window.addEventListener('resize', measureColumns, { passive: true });
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measureColumns);
    };
  }, []);

  // Reveal each row as it enters the real viewport instead of animating every
  // card at page load (the whole section sits far below the fold).
  React.useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;
    const cards = [...grid.querySelectorAll('.staggered-tech-card')];
    if (!cards.length) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      cards.forEach(card => card.classList.add('is-in-view'));
      return undefined;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in-view');
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.06,
      rootMargin: '0px 0px -7% 0px'
    });

    cards.forEach((card, index) => {
      if (card.classList.contains('is-in-view')) return;
      card.style.setProperty('--stagger-delay', `${(index % Math.max(1, columnCount)) * 55}ms`);
      observer.observe(card);
    });

    return () => observer.disconnect();
  }, [activeCategory, searchQuery, items, displayedItems.length, columnCount]);

  return (
    <div className={`staggered-tech-explorer ${className}`.trim()}>
      <div className="staggered-tech-toolbar">
        <div className="staggered-tech-toolbar__summary">
          <span className="staggered-tech-toolbar__eyebrow">TECHNOLOGY INDEX</span>
          <strong>{visibleItems.length}<span> / {items.length} tools</span></strong>
          <p>Filter the toolkit by domain, then select any tile to see its details.</p>
        </div>
        <div className="staggered-tech-search-row">
          <GooeySearch
            items={searchItems}
            onSearch={searchTechnology}
            placeholder="Search technologies..."
            buttonLabel="Search"
            maxResults={4}
            onSelect={selectTechnology}
            onQueryChange={setSearchQuery}
            className="technology-index-gooey"
          />
        </div>
        <div className="staggered-tech-filters" role="group" aria-label="Filter technologies by domain">
          {categories.map(category => (
            <button
              key={category}
              type="button"
              className={`staggered-tech-filter ${activeCategory === category ? 'is-active' : ''}`}
              aria-pressed={activeCategory === category}
              onClick={() => {
                setActiveCategory(category);
                setIsExpanded(false);
              }}
            >
              <span>{category}</span><small>{countFor(category)}</small>
            </button>
          ))}
        </div>
      </div>

      <div ref={gridRef} className="staggered-tech-grid" aria-live="polite">
        {!displayedItems.length && (
          <p className="staggered-tech-empty">{normalizedSearch ? `No technologies match “${searchQuery.trim()}”.` : 'No tools found in this domain.'}</p>
        )}
        {displayedItems.map((item, index) => {
          const localIcon = technologyIcons(item.title, { eager: index < 10 });
          const monogram = item.title.replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || 'T';
          return (
            <button
              key={item.title}
              type="button"
              className="staggered-tech-card"
              data-tool-card=""
              data-tool-title={item.title}
              data-tool-category={item.category}
              data-tool-description={item.description}
              style={{
                '--stagger-index': index,
                '--stagger-offset': `${(index % 4) * 5}px`,
                '--stagger-delay': `${(index % Math.max(1, columnCount)) * 55}ms`
              }}
              aria-label={`Open ${item.title} details`}
            >
              <span className="staggered-tech-card__top">
                <span className="staggered-tech-card__icon" aria-hidden="true">
                  {item.iconId ? (
                    <>
                      <img
                        className="staggered-tech-card__skill-icon"
                        src={`https://skillicons.dev/icons?i=${item.iconId}&theme=dark`}
                        alt=""
                        width="44"
                        height="44"
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                        onError={event => {
                          event.currentTarget.hidden = true;
                          const fallback = event.currentTarget.nextElementSibling;
                          if (fallback) fallback.hidden = false;
                        }}
                      />
                      <span className="staggered-tech-card__fallback-icon" hidden>
                        {localIcon
                          ? <span dangerouslySetInnerHTML={{ __html: localIcon }} />
                          : <span className="staggered-tech-card__monogram">{monogram}</span>}
                      </span>
                    </>
                  ) : localIcon ? (
                    <span dangerouslySetInnerHTML={{ __html: localIcon }} />
                  ) : (
                    <span className="staggered-tech-card__monogram">{monogram}</span>
                  )}
                </span>
                <span className="staggered-tech-card__index">{String(index + 1).padStart(3, '0')}</span>
              </span>
              <strong className="staggered-tech-card__title">{item.title}</strong>
              <span className="staggered-tech-card__category">{item.category}</span>
              <span className="staggered-tech-card__description">{item.description}</span>
              <span className="staggered-tech-card__arrow" aria-hidden="true">↗</span>
            </button>
          );
        })}
      </div>

      {(shouldClamp || canCollapse) && (
        <div className="staggered-tech-load-more-wrap">
          {shouldClamp ? (
            <GenerateButton
              hue={210}
              showIcon={false}
              onClick={() => setIsExpanded(true)}
              aria-expanded="false"
            >
              Load more skills
            </GenerateButton>
          ) : (
            <GenerateButton
              hue={210}
              showIcon={false}
              onClick={() => setIsExpanded(false)}
              aria-expanded="true"
            >
              Show first 5 rows
            </GenerateButton>
          )}
        </div>
      )}
    </div>
  );
}
