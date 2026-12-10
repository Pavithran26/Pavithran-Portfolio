"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { cn } from "@/lib/utils";
import "./animated-footer.css";

/**
 * Animated Footer
 *
 * Renders two live ASCII-art <canvas> portraits that drift with subtle parallax,
 * light up in wandering clusters around the pointer, and slide in from the edges
 * alongside character-by-character GSAP masked display headings on scroll.
 */

export interface AnimatedFooterLink {
  label: string;
  href: string;
}

export interface AnimatedFooterProps {
  /** The large display words along the bottom edge. Defaults to ["Pavithran S"]. */
  headingLines?: string[];
  /** Single centered image URL, sampled into ASCII art. Overrides paired left/right layout when set. */
  centerImage?: string;
  /** Left image URL, sampled into ASCII art. Must be same-origin or CORS-enabled. */
  leftImage?: string;
  /** Right image URL, sampled into ASCII art. Must be same-origin or CORS-enabled. */
  rightImage?: string;
  /** Mirror the left canvas horizontally so paired portraits face inward. */
  mirrorLeft?: boolean;

  /** Footer background color. */
  background?: string;
  /** Text color for headings. */
  textColor?: string;

  /** Character ramp, ordered dark -> light, used to render the ASCII art. */
  asciiChars?: string;
  /** Color of the ASCII glyphs. */
  charColor?: string;
  /** Fill color of a highlighted (hovered) cell. */
  hoverColor?: string;
  /** Glyph color inside a highlighted cell. */
  hoverCharColor?: string;
  /** Number of columns each image is sampled to. Defaults to 80. */
  columns?: number;
  /** Pixel size of each ASCII cell. Defaults to 20. */
  cellSize?: number;
  /** Font size (px) of the ASCII glyphs. Defaults to 18. */
  fontSize?: number;

  /** Pointer parallax strength in px; set to 0 to disable. Defaults to 20. */
  parallaxStrength?: number;
  /** Cursor influence radius, in cells, for the hover highlight. Defaults to 8. */
  hoverRadius?: number;

  /** Play the reveal when the footer scrolls into view (else it shows immediately). Defaults to true. */
  revealOnScroll?: boolean;
  /** Controlled reveal override. */
  revealed?: boolean;

  /** Extra class names for the root element. */
  className?: string;
}

const DEFAULT_ASCII_CHARS = "........:::=+xX#0369";
const HIGHLIGHT_LIFETIME = 300;
const CLUSTER_SIZE = 10;
const PARALLAX_EASE = 0.05;

interface Cell {
  col: number;
  row: number;
  char: string;
  highlightEndTime: number;
}

interface Hand {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cells: Map<string, Cell>;
  cellList: Cell[];
  rows: number;
  columns: number;
  cellSize: number;
  baselineOffset: number;
  direction: 1 | -1;
}

/** Sample image brightness into an ASCII cell map, skipping light background cells. */
function buildHandCells(
  image: HTMLImageElement,
  columns: number,
  asciiChars: string,
  mirror: boolean,
): { rows: number; cells: Map<string, Cell> } {
  const rows = Math.max(
    1,
    Math.round(columns / (image.naturalWidth / image.naturalHeight || 1)),
  );

  const sampler = document.createElement("canvas");
  sampler.width = columns;
  sampler.height = rows;
  const sampleCtx = sampler.getContext("2d");
  const cells = new Map<string, Cell>();
  if (!sampleCtx) return { rows, cells };

  if (mirror) {
    sampleCtx.translate(columns, 0);
    sampleCtx.scale(-1, 1);
  }
  sampleCtx.drawImage(image, 0, 0, columns, rows);
  const pixels = sampleCtx.getImageData(0, 0, columns, rows).data;
  const backgroundCharIndex = asciiChars.lastIndexOf(".");

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const offset = (row * columns + col) * 4;
      const brightness =
        (pixels[offset] * 0.299 +
          pixels[offset + 1] * 0.587 +
          pixels[offset + 2] * 0.114) /
        255;
      const charIndex = Math.min(
        asciiChars.length - 1,
        Math.floor((1 - brightness) * asciiChars.length),
      );
      if (charIndex <= backgroundCharIndex) continue;

      cells.set(`${col},${row}`, {
        col,
        row,
        char: asciiChars[charIndex],
        highlightEndTime: 0,
      });
    }
  }

  return { rows, cells };
}

/** Light up a wandering cluster of cells starting from `startCell`. */
function highlightCluster(cells: Map<string, Cell>, startCell: Cell) {
  const now = Date.now();
  startCell.highlightEndTime = now + HIGHLIGHT_LIFETIME;

  const steps = Math.floor(Math.random() * CLUSTER_SIZE) + 1;
  const litCells = [startCell];
  let current = startCell;

  for (let step = 0; step < steps; step++) {
    const neighbours: Cell[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const neighbour = cells.get(`${current.col + dx},${current.row + dy}`);
        if (neighbour && !litCells.includes(neighbour)) neighbours.push(neighbour);
      }
    }
    if (neighbours.length === 0) break;

    const next = neighbours[Math.floor(Math.random() * neighbours.length)];
    next.highlightEndTime = now + HIGHLIGHT_LIFETIME + step * 10;
    litCells.push(next);
    current = next;
  }
}

/** Nearest scrollable ancestor (excluding document root) — used as IntersectionObserver root. */
function getScrollParent(node: HTMLElement | null): HTMLElement | null {
  let el = node?.parentElement ?? null;
  while (el && el !== document.body && el !== document.documentElement) {
    const overflowY = getComputedStyle(el).overflowY;
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") return el;
    el = el.parentElement;
  }
  return null;
}

function useDocumentDarkMode(): boolean {
  const readIsDark = () => {
    if (typeof document === "undefined") return false;
    return (
      document.documentElement.dataset.appearance === "dark" ||
      document.documentElement.classList.contains("dark")
    );
  };
  const [isDark, setIsDark] = useState(readIsDark);

  useEffect(() => {
    const update = () => setIsDark(readIsDark());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-appearance", "class"],
    });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

export function AnimatedFooter({
  headingLines = ["Pavithran S"],
  centerImage,
  leftImage = "/images/Pavi.jpg",
  rightImage = "/images/Pavi.jpg",
  mirrorLeft = true,
  background,
  textColor,
  charColor,
  hoverColor,
  hoverCharColor,
  asciiChars = DEFAULT_ASCII_CHARS,
  columns = 80,
  cellSize = 20,
  fontSize = 18,
  parallaxStrength = 20,
  hoverRadius = 8,
  revealOnScroll = true,
  revealed,
  className,
}: AnimatedFooterProps) {
  const rootRef = useRef<HTMLElement>(null);
  const leftWrapRef = useRef<HTMLDivElement>(null);
  const rightWrapRef = useRef<HTMLDivElement>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement>(null);

  const animateInRef = useRef<() => void>(() => {});
  const animateOutRef = useRef<() => void>(() => {});

  const isDark = useDocumentDarkMode();
  const cc = charColor ?? (isDark ? "#2a8855" : "#4b8e67");
  const hc = hoverColor ?? (isDark ? "#70dfa1" : "#16834b");
  const hcc = hoverCharColor ?? (isDark ? "#04140a" : "#ffffff");

  const liveRef = useRef({
    charColor: cc,
    hoverColor: hc,
    hoverCharColor: hcc,
    parallaxStrength,
    hoverRadius,
  });
  useEffect(() => {
    liveRef.current = {
      charColor: cc,
      hoverColor: hc,
      hoverCharColor: hcc,
      parallaxStrength,
      hoverRadius,
    };
  }, [cc, hc, hcc, parallaxStrength, hoverRadius]);

  const isSingleCenter = Boolean(centerImage || (leftImage && !rightImage) || (!leftImage && rightImage));
  const resolvedCenterImage = centerImage || (isSingleCenter ? (leftImage || rightImage) : "");

  const sig = useMemo(
    () =>
      JSON.stringify({
        centerImage: resolvedCenterImage,
        isSingleCenter,
        leftImage,
        rightImage,
        mirrorLeft,
        columns,
        cellSize,
        fontSize,
        asciiChars,
        revealOnScroll,
        headingLines,
      }),
    [resolvedCenterImage, isSingleCenter, leftImage, rightImage, mirrorLeft, columns, cellSize, fontSize, asciiChars, revealOnScroll, headingLines],
  );

  useEffect(() => {
    const root = rootRef.current;
    const leftWrap = leftWrapRef.current;
    const rightWrap = rightWrapRef.current;
    if (!root || !leftWrap) return;
    if (!isSingleCenter && !rightWrap) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const effectiveReveal = revealOnScroll && !reducedMotion;

    const hands: Hand[] = [];
    const wrappers = isSingleCenter ? [leftWrap] : [leftWrap, rightWrap!];

    const renderHand = (hand: Hand, now: number) => {
      const { ctx, cellList, cellSize: cs, baselineOffset, columns: cols, rows } = hand;
      const { charColor: curChar, hoverColor: curHover, hoverCharColor: curHoverChar } = liveRef.current;
      ctx.clearRect(0, 0, cols * cs, rows * cs);

      for (const cell of cellList) {
        const x = cell.col * cs;
        const y = cell.row * cs;
        const isHighlighted = cell.highlightEndTime > now;

        if (isHighlighted) {
          ctx.fillStyle = curHover;
          ctx.fillRect(x, y, cs, cs);
        }
        ctx.fillStyle = isHighlighted ? curHoverChar : curChar;
        ctx.fillText(cell.char, x + cs / 2, y + baselineOffset);
      }
    };

    const setupHand = (
      image: HTMLImageElement,
      canvas: HTMLCanvasElement,
      direction: 1 | -1,
      mirror: boolean,
    ) => {
      const { rows, cells } = buildHandCells(image, columns, asciiChars, mirror);
      if (cells.size === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = columns * cellSize * dpr;
      canvas.height = rows * cellSize * dpr;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${fontSize}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";

      const metrics = ctx.measureText("X");
      const glyphHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      const baselineOffset = cellSize / 2 + glyphHeight / 2 - metrics.actualBoundingBoxDescent;

      const hand: Hand = {
        canvas,
        ctx,
        cells,
        cellList: [...cells.values()],
        rows,
        columns,
        cellSize,
        baselineOffset,
        direction,
      };
      hands.push(hand);
      renderHand(hand, Date.now());
    };

    const loadHand = (
      src: string,
      canvas: HTMLCanvasElement | null,
      direction: 1 | -1,
      mirror: boolean,
    ) => {
      if (!src || !canvas) return;
      const image = new Image();
      image.crossOrigin = "anonymous";
      let initialized = false;
      const init = () => {
        if (initialized) return;
        initialized = true;
        setupHand(image, canvas, direction, mirror);
      };
      image.onload = init;
      image.src = src;
      if (image.complete && image.naturalWidth) init();
    };
    if (isSingleCenter) {
      loadHand(resolvedCenterImage, leftCanvasRef.current, 1, false);
    } else {
      loadHand(leftImage, leftCanvasRef.current, 1, mirrorLeft);
      loadHand(rightImage, rightCanvasRef.current, -1, false);
    }

    const pointer = { x: 0, y: 0 };
    const drift = { x: 0, y: 0 };
    const curtain = { offset: effectiveReveal ? 125 : 0 };

    const hoverHand = (hand: Hand, clientX: number, clientY: number) => {
      const rect = hand.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const mouseCol = ((clientX - rect.left) / rect.width) * hand.columns;
      const mouseRow = ((clientY - rect.top) / rect.height) * hand.rows;

      let closest: Cell | null = null;
      let closestDist = Infinity;
      for (const cell of hand.cellList) {
        const dx = mouseCol - cell.col;
        const dy = mouseRow - cell.row;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < closestDist) {
          closestDist = dist;
          closest = cell;
        }
      }
      if (closest && closestDist <= liveRef.current.hoverRadius) {
        highlightCluster(hand.cells, closest);
      }
    };

    const onMouseMove = (event: MouseEvent) => {
      if (reducedMotion) return;
      const strength = liveRef.current.parallaxStrength;
      const rect = root.getBoundingClientRect();
      const w = rect.width || 1;
      const h = rect.height || 1;
      pointer.x = ((event.clientX - rect.left) / w - 0.5) * strength * 2;
      pointer.y = ((event.clientY - rect.top) / h - 0.5) * strength * 2;
      for (const hand of hands) hoverHand(hand, event.clientX, event.clientY);
    };
    window.addEventListener("mousemove", onMouseMove, { passive: true });

    let rafId = 0;
    let isInViewport = true;
    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const frame = () => {
      if (document.hidden || !isInViewport || reducedMotion) {
        rafId = 0;
        return;
      }
      const now = Date.now();
      for (const hand of hands) renderHand(hand, now);

      drift.x += (pointer.x - drift.x) * PARALLAX_EASE;
      drift.y += (pointer.y - drift.y) * PARALLAX_EASE;
      const strength = liveRef.current.parallaxStrength;
      const scale = 1 + (strength * 2) / 200;

      wrappers.forEach((wrapper, i) => {
        if (isSingleCenter) {
          const revealY = (curtain.offset / 125) * 40;
          const x = drift.x || 0;
          const y = -drift.y || 0;
          wrapper.style.transform = `translateY(${revealY}%) translate(${x}px, ${y}px) scale(${scale})`;
          wrapper.style.opacity = String(Math.max(0, 1 - curtain.offset / 125));
        } else {
          const dir = i === 0 ? 1 : -1;
          const revealX = i === 0 ? -curtain.offset : curtain.offset;
          const x = drift.x * dir || 0;
          const y = -drift.y || 0;
          wrapper.style.transform = `translateX(${revealX}%) translate(${x}px, ${y}px) scale(${scale})`;
        }
      });

      rafId = requestAnimationFrame(frame);
    };

    const startLoop = () => {
      if (!rafId && !document.hidden && isInViewport && !reducedMotion) {
        rafId = requestAnimationFrame(frame);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const chars = gsap.utils.toArray<HTMLElement>(root.querySelectorAll("[data-af-char]"));

    const animateIn = () => {
      gsap.to(curtain, { offset: 0, duration: 1, ease: "power3.out", overwrite: true });
      gsap.to(chars, {
        yPercent: 0,
        duration: 1,
        ease: "power3.out",
        stagger: { each: 0.04, from: "center" },
        overwrite: true,
      });
    };

    const animateOut = () => {
      gsap.to(curtain, { offset: 125, duration: 0.4, ease: "power2.in", overwrite: true });
      gsap.to(chars, {
        yPercent: 125,
        duration: 0.4,
        ease: "power2.in",
        stagger: { each: 0.01, from: "center" },
        overwrite: true,
      });
    };

    animateInRef.current = animateIn;
    animateOutRef.current = animateOut;

    const maskAll = () => gsap.set(chars, { yPercent: 125 });
    const showAll = () => gsap.set(chars, { yPercent: 0 });

    let revealObserver: IntersectionObserver | null = null;
    if (revealed !== undefined) {
      curtain.offset = revealed || reducedMotion ? 0 : 125;
      if (revealed || reducedMotion) showAll();
      else maskAll();
    } else if (effectiveReveal) {
      maskAll();
      let isRevealed = false;
      revealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            isInViewport = entry.isIntersecting;
            if (isInViewport) startLoop();
            else stopLoop();

            if (entry.isIntersecting && !isRevealed) {
              isRevealed = true;
              animateIn();
            } else if (!entry.isIntersecting && isRevealed) {
              isRevealed = false;
              animateOut();
            }
          }
        },
        { root: getScrollParent(root), threshold: 0.2 },
      );
      revealObserver.observe(root);
    } else {
      showAll();
      revealObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          isInViewport = entry.isIntersecting;
          if (isInViewport) startLoop();
          else stopLoop();
        }
      });
      revealObserver.observe(root);
    }

    startLoop();

    return () => {
      stopLoop();
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      revealObserver?.disconnect();
      gsap.killTweensOf([curtain, ...chars]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  useEffect(() => {
    if (revealed === undefined) return;
    if (revealed) animateInRef.current();
    else animateOutRef.current();
  }, [revealed]);

  const startsHidden = revealed !== undefined ? !revealed : revealOnScroll;
  const offEdge = startsHidden ? 125 : 0;

  return (
    <div
      ref={rootRef as React.RefObject<HTMLDivElement>}
      className={cn("af-footer", className)}
      style={{ backgroundColor: background, color: textColor }}
    >
      <div className={cn("af-hands", isSingleCenter && "af-hands--single")} aria-hidden="true">
        <div
          ref={leftWrapRef}
          className={cn("af-hand-wrap", isSingleCenter && "af-hand-wrap--center")}
          style={{
            transform: isSingleCenter
              ? `translateY(${(offEdge / 125) * 40}%)`
              : `translateX(-${offEdge}%)`,
            opacity: isSingleCenter ? (startsHidden ? 0 : 1) : undefined,
          }}
        >
          <canvas ref={leftCanvasRef} className="af-canvas" />
        </div>
        {!isSingleCenter && (
          <div
            ref={rightWrapRef}
            className="af-hand-wrap"
            style={{ transform: `translateX(${offEdge}%)` }}
          >
            <canvas ref={rightCanvasRef} className="af-canvas" />
          </div>
        )}
      </div>

      <div className="af-headings">
        {headingLines.map((word, wi) => (
          <h2 key={`${word}-${wi}`} aria-label={word} className="af-heading">
            {Array.from(word).map((ch, ci) => (
              <span key={ci} data-af-char aria-hidden="true" className="af-char">
                {ch === " " ? "\u00a0" : ch}
              </span>
            ))}
          </h2>
        ))}
      </div>
    </div>
  );
}

export function AnimatedFooterDemo() {
  return (
    <div style={{ position: "relative", height: "600px", width: "100%", overflow: "hidden", borderRadius: "12px" }}>
      <AnimatedFooter
        headingLines={["Pavithran S"]}
        centerImage="/images/Pavi.jpg"
        leftImage=""
        rightImage=""
      />
    </div>
  );
}

export default AnimatedFooter;
