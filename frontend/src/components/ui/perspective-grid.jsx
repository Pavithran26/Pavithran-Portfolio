import { useMemo } from "react";

const PORTFOLIO_GRID_IMAGES = [
  "/images/Pavi.jpg",
  "/images/Mission_Possible_group_All.jpg",
  "/images/engineering-core.webp",
  "/images/prime.png",
  "/images/space/ai-core.webp",
  "/images/space/ocean-world.webp",
  "/images/space/ring-world.webp",
  "/images/space/rocky-world.webp",
  "/images/education/graduate-400.webp",
  "/images/education/student-400.webp",
  "/images/education/teen-400.webp",
  "/images/education/school-400.webp",
  "/images/certifications/claude-101.webp",
  "/images/certifications/claude-with-anthropic-api.webp",
  "/images/certifications/ai-fluency-framework-foundations.webp",
  "/images/certifications/introduction-to-mcp.webp",
  "/images/certifications/mcp-advanced-topics.webp",
  "/images/certifications/introduction-to-subagents.webp",
  "/images/certifications/introduction-to-agent-skills.webp",
];

/**
 * PerspectiveGrid: lightweight 3D perspective mosaic floor built from Pavithran's
 * own portfolio, award, project-world, education, and certificate imagery.
 */
export function PerspectiveGrid({ rows = 12, cols = 14, images = PORTFOLIO_GRID_IMAGES, className = "" }) {
  const tiles = useMemo(() => {
    const pool = images.length ? images : PORTFOLIO_GRID_IMAGES;
    return Array.from({ length: rows * cols }, (_, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const src = pool[(row * 7 + col * 3) % pool.length];
      return { id: index, src };
    });
  }, [rows, cols, images]);

  return (
    <div className={`perspective-grid-root ${className}`} aria-hidden="true">
      <div
        className="perspective-grid-plane"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {tiles.map((tile) => (
          <span className="perspective-grid-tile" key={tile.id}>
            <img
              className="perspective-grid-tile-img"
              src={tile.src}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </span>
        ))}
      </div>
      <div className="perspective-grid-fade" />
    </div>
  );
}

export default PerspectiveGrid;
