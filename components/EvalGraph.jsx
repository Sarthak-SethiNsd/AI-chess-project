"use client";

import { useRef, useState, useMemo } from "react";
import { getGraphPoints, buildLinePath, getMidlineY, getDotPositionPercent } from "@/lib/evalGraphGeometry";
import { EVAL_CLAMP_CP } from "@/lib/evalSeries";
import {
  getSeriesIndexFromX,
  formatEvalText,
  formatPointLabel,
} from "@/lib/evalGraphInteraction";
import { getMarkerPoints, formatGraphAriaDescription } from "@/lib/evalGraphMarkers";

/**
 * EvalGraph — SVG evaluation graph for a chess game review.
 *
 * White advantage is rendered upward, Black advantage downward.
 *
 * Props:
 *   series         {Array}    Output from buildEvalSeries(). Required.
 *   currentIndex   {number}   Optional series index (0 = start position, 1..N = after move N-1).
 *                             When valid, draws an amber vertical marker line + dot.
 *   onSelectIndex  {Function} Optional. Called with the series index when the user
 *                             clicks or taps the graph. Without this prop the graph
 *                             is display-only and carries no pointer cursor.
 */

const VIEW_WIDTH = 600;
const VIEW_HEIGHT = 160;
const PADDING = 8;

const LAYOUT = { width: VIEW_WIDTH, height: VIEW_HEIGHT, padding: PADDING };

// Category marker color palette derived directly from lib/categoryStyles.js:
// Brilliant: bg-cyan-500 (#06b6d4)
// Mistake:   bg-orange-500 (#f97316)
// Blunder:   bg-red-500 (#ef4444)
const CATEGORY_COLORS = {
  Brilliant: { fill: "#06b6d4", stroke: "#083344" },
  Mistake: { fill: "#f97316", stroke: "#431407" },
  Blunder: { fill: "#ef4444", stroke: "#450a0a" },
};

export default function EvalGraph({ series, currentIndex, onSelectIndex }) {
  const containerRef = useRef(null);

  // Hover state
  const [hoverIndex, setHoverIndex] = useState(null);

  // Guard: need at least 2 points to draw a meaningful line
  const isValidSeries = Array.isArray(series) && series.length >= 2;

  const points = useMemo(
    () => (isValidSeries ? getGraphPoints(series, LAYOUT) : []),
    [isValidSeries, series]
  );

  // Category markers (Brilliant, Mistake, Blunder)
  const markerPoints = useMemo(() => {
    if (!isValidSeries) return [];
    return getMarkerPoints(series, points);
  }, [isValidSeries, series, points]);

  // Screen reader counts for blunders, mistakes, brilliant moves
  const categoryCounts = useMemo(() => {
    const counts = { Blunder: 0, Mistake: 0, Brilliant: 0 };
    markerPoints.forEach((m) => {
      if (counts[m.category] !== undefined) {
        counts[m.category]++;
      }
    });
    return counts;
  }, [markerPoints]);

  if (!isValidSeries) {
    return (
      <div
        className="w-full flex items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 text-xs font-medium select-none min-h-[140px] max-h-[180px] h-[160px]"
        role="img"
        aria-label="No evaluation data available"
      >
        No evaluation data
      </div>
    );
  }

  const midY = getMidlineY(LAYOUT);
  const linePath = buildLinePath(points);

  const ariaDescription = formatGraphAriaDescription(categoryCounts);

  // Validate currentIndex — must be an integer in [0, series.length - 1]
  const hasMarker =
    typeof currentIndex === "number" &&
    Number.isInteger(currentIndex) &&
    currentIndex >= 0 &&
    currentIndex < series.length;

  const markerPoint = hasMarker ? points[currentIndex] : null;

  // Determine hover guide position
  const hasHover =
    hoverIndex !== null &&
    hoverIndex >= 0 &&
    hoverIndex < points.length;
  const hoverPoint = hasHover ? points[hoverIndex] : null;
  const hoverData = hasHover ? series[hoverIndex] : null;

  // Fill areas: white advantage above midline, black below — via clip paths
  const whiteAreaPath =
    linePath.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${midY} L ${points[0].x} ${midY} Z`
      : "";
  const blackAreaPath =
    linePath.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${midY} L ${points[0].x} ${midY} Z`
      : "";

  // ----------------------------------------------------------------
  // Pointer event handlers
  // ----------------------------------------------------------------

  function getViewBoxX(clientX) {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0) return null;
    // Linear horizontal scale from container pixels -> viewBox coordinates
    return ((clientX - rect.left) / rect.width) * VIEW_WIDTH;
  }

  function handlePointerMove(e) {
    const vx = getViewBoxX(e.clientX);
    if (vx === null) return;
    const idx = getSeriesIndexFromX(vx, { ...LAYOUT, pointCount: series.length });
    setHoverIndex(idx);
  }

  function handlePointerLeave() {
    setHoverIndex(null);
  }

  function handlePointerCancel() {
    setHoverIndex(null);
  }

  function handleClick(e) {
    if (typeof onSelectIndex !== "function") return;
    const vx = getViewBoxX(e.clientX);
    if (vx === null) return;
    const idx = getSeriesIndexFromX(vx, { ...LAYOUT, pointCount: series.length });
    if (idx !== null) {
      onSelectIndex(idx);
    }
  }

  // ----------------------------------------------------------------
  // Tooltip positioning
  // ----------------------------------------------------------------
  // Keep tooltip strictly inside the container bounds horizontally:
  // On left edge (xPct < 20%): anchor left-aligned with a safe offset.
  // On right edge (xPct > 80%): anchor right-aligned with a safe offset.
  // Otherwise: center or anchor away from the cursor.
  let tooltipStyle = null;
  if (hasHover && hoverPoint) {
    const xPct = (hoverPoint.x / VIEW_WIDTH) * 100;
    if (xPct <= 20) {
      tooltipStyle = { left: "4px", right: "auto", transform: "none" };
    } else if (xPct >= 80) {
      tooltipStyle = { right: "4px", left: "auto", transform: "none" };
    } else if (xPct > 50) {
      tooltipStyle = { right: `${100 - xPct}%`, left: "auto", transform: "none" };
    } else {
      tooltipStyle = { left: `${xPct}%`, right: "auto", transform: "none" };
    }
  }

  return (
    <div
      ref={containerRef}
      className={[
        "relative w-full max-w-full select-none",
        typeof onSelectIndex === "function" ? "cursor-pointer" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ WebkitUserSelect: "none", userSelect: "none" }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      onClick={handleClick}
    >
      {/* Tooltip: HTML overlay, not SVG text */}
      {hasHover && hoverData && tooltipStyle && (
        <div
          className="pointer-events-none absolute bottom-full mb-1.5 z-20 bg-zinc-900/95 dark:bg-zinc-800/95 backdrop-blur-sm text-zinc-100 rounded-md shadow-lg px-2.5 py-1.5 text-[11px] leading-snug whitespace-nowrap border border-zinc-700 dark:border-zinc-600 max-w-[calc(100%-8px)]"
          style={tooltipStyle}
          aria-hidden="true"
        >
          <div className="font-semibold text-zinc-200">{formatPointLabel(hoverData)}</div>
          <div className="font-mono font-medium text-indigo-300">{formatEvalText(hoverData)}</div>
          {hoverData.category && (
            <div className="text-zinc-400 capitalize">{hoverData.category}</div>
          )}
        </div>
      )}

      <div className="relative w-full overflow-hidden rounded-lg">
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        width="100%"
        preserveAspectRatio="none"
        role="img"
        aria-label={ariaDescription}
        className="block w-full rounded-lg overflow-hidden bg-zinc-900 dark:bg-zinc-950 min-h-[120px] sm:min-h-[140px] max-h-[180px] h-[160px]"
        style={{ display: "block" }}
      >
        {/* Definitions: clip paths for white/black fill areas */}
        <defs>
          {/* White region: anything above midY */}
          <clipPath id="evalClipTop">
            <rect x={0} y={PADDING} width={VIEW_WIDTH} height={midY - PADDING} />
          </clipPath>
          {/* Black region: anything below midY */}
          <clipPath id="evalClipBottom">
            <rect x={0} y={midY} width={VIEW_WIDTH} height={VIEW_HEIGHT - midY - PADDING} />
          </clipPath>
        </defs>

        {/* Background: dark board-like split */}
        {/* Upper half — subtle white tint */}
        <rect
          x={0}
          y={PADDING}
          width={VIEW_WIDTH}
          height={midY - PADDING}
          className="fill-zinc-800 dark:fill-zinc-900"
          opacity={0.5}
        />
        {/* Lower half — subtle black tint */}
        <rect
          x={0}
          y={midY}
          width={VIEW_WIDTH}
          height={VIEW_HEIGHT - midY - PADDING}
          className="fill-zinc-950 dark:fill-black"
          opacity={0.5}
        />

        {/* White advantage fill area (above midline, clipped to upper half) */}
        {whiteAreaPath && (
          <path
            d={whiteAreaPath}
            clipPath="url(#evalClipTop)"
            className="fill-white/25 dark:fill-white/20"
          />
        )}

        {/* Black advantage fill area (below midline, clipped to lower half) */}
        {blackAreaPath && (
          <path
            d={blackAreaPath}
            clipPath="url(#evalClipBottom)"
            className="fill-black/30 dark:fill-black/40"
          />
        )}

        {/* Midline (zero evaluation) */}
        <line
          x1={PADDING}
          y1={midY}
          x2={VIEW_WIDTH - PADDING}
          y2={midY}
          strokeWidth={1}
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
          className="stroke-zinc-500 dark:stroke-zinc-600"
        />

        {/* Evaluation line */}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-indigo-400 dark:stroke-indigo-400"
          />
        )}

        {/* Hover guide line — distinct from amber marker */}
        {hoverPoint && (
          <line
            x1={hoverPoint.x}
            y1={PADDING}
            x2={hoverPoint.x}
            y2={VIEW_HEIGHT - PADDING}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            className="stroke-sky-400/60 dark:stroke-sky-300/50"
            style={{ pointerEvents: "none" }}
          />
        )}

        {/* Current position marker — amber vertical line */}
        {markerPoint && (
          <line
            x1={markerPoint.x}
            y1={PADDING}
            x2={markerPoint.x}
            y2={VIEW_HEIGHT - PADDING}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className="stroke-amber-400 dark:stroke-amber-400"
            opacity={0.85}
            style={{ pointerEvents: "none" }}
          />
        )}

        {/* Edge labels: "+W" top-left, "+B" bottom-left — subtle orientation cues */}
        <text
          x={PADDING + 2}
          y={PADDING + 10}
          fontSize={9}
          className="fill-zinc-500 dark:fill-zinc-600"
          fontFamily="monospace"
          aria-hidden="true"
        >
          +W
        </text>
        <text
          x={PADDING + 2}
          y={VIEW_HEIGHT - PADDING - 3}
          fontSize={9}
          className="fill-zinc-500 dark:fill-zinc-600"
          fontFamily="monospace"
          aria-hidden="true"
        >
          +B
        </text>
      </svg>

      {/* Category Markers: HTML overlays to prevent aspect ratio distortion across viewport widths */}
      {markerPoints.map((m) => {
        const color = CATEGORY_COLORS[m.category] || { fill: "#71717a", stroke: "#18181b" };
        const pos = getDotPositionPercent(m.x, m.y, LAYOUT);
        if (!pos) return null;
        return (
          <div
            key={`marker-${m.index}`}
            className="pointer-events-none absolute w-[5px] h-[5px] rounded-full -translate-x-1/2 -translate-y-1/2 z-10"
            style={{
              left: `${pos.leftPct}%`,
              top: `${pos.topPct}%`,
              backgroundColor: color.fill,
              border: `1px solid ${color.stroke}`,
            }}
            aria-hidden="true"
          />
        );
      })}

      {/* Current position marker dot: HTML overlay */}
      {markerPoint && (() => {
        const pos = getDotPositionPercent(markerPoint.x, markerPoint.y, LAYOUT);
        if (!pos) return null;
        return (
          <div
            className="pointer-events-none absolute w-2 h-2 rounded-full -translate-x-1/2 -translate-y-1/2 bg-amber-400 border-2 border-zinc-900 dark:border-zinc-950 z-20"
            style={{
              left: `${pos.leftPct}%`,
              top: `${pos.topPct}%`,
            }}
            aria-hidden="true"
          />
        );
      })()}

      {/* Hover dot on the eval line: HTML overlay */}
      {hoverPoint && (() => {
        const pos = getDotPositionPercent(hoverPoint.x, hoverPoint.y, LAYOUT);
        if (!pos) return null;
        return (
          <div
            className="pointer-events-none absolute w-1.5 h-1.5 rounded-full -translate-x-1/2 -translate-y-1/2 bg-sky-400 dark:bg-sky-300 border-[1.5px] border-zinc-900 dark:border-zinc-950 z-20"
            style={{
              left: `${pos.leftPct}%`,
              top: `${pos.topPct}%`,
            }}
            aria-hidden="true"
          />
        );
      })()}
      </div>
    </div>
  );
}
