"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { formatDateOnly } from "@/lib/format";
import { hitChartLine, hitModelPoint, isUnderLine, type ChartHitSeries } from "@/lib/chartHit";
import {
  fixtureKey,
  modelColour,
  modelLabel,
  orderedFixtures,
  type CorrectPicksPoint,
  type CorrectPicksSeries,
} from "@/lib/trackRecord";
import type { TrackRecord } from "@/lib/types";
import PlaybackSvgLayer from "@/components/PlaybackSvgLayer";
import type { PlaybackTimeline } from "@/components/PlaybackTimeline";

type Props = {
  rows: TrackRecord[];
  series: CorrectPicksSeries[];
  timeline: PlaybackTimeline;
  selectedModel: string | null;
  onToggleModel: (key: string) => void;
};

type Active = { modelKey: string; index: number; alsoModels: string[] };

const W = 600;
const H = 280;
const L = 52;
const R = 18;
const T = 30;
const B = 44;
const I = 10;
const C = 8;
// Line strength. Nothing selected: the hovered line is full strength and the
// rest are pale, as before. A model selected: only that line is full strength
// and the rest step back further, so the selection is unmistakable.
const PALE = 0.35;
const PALER = 0.25;

const dateOf = (p: CorrectPicksPoint) =>
  p.row.fixture_date ? formatDateOnly(p.row.fixture_date) : "Date unavailable";

const outcome = (v: TrackRecord["predicted_result"]) =>
  v === "H"
    ? "Predicted: Home"
    : v === "D"
      ? "Predicted: Draw"
      : v === "A"
        ? "Predicted: Away"
        : "Predicted outcome unavailable";

export default function CorrectPicksChart({ rows, series, timeline, selectedModel, onToggleModel }: Props) {
  const drawable = series.filter((s) => s.points.length >= 3);
  const collecting = series.filter((s) => s.points.length < 3);
  const [active, setActive] = useState<Active | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");
  const clipId = `correct-picks-${id}`;
  const areaId = `correct-picks-area-${id}`;
  const fixtures = orderedFixtures(rows);
  const maxPosition = Math.max(fixtures.length - 1, 0);
  const plotWidth = W - L - R;
  const plotHeight = H - T - B;
  const x = (p: number) => L + (maxPosition === 0 ? I : I + (p / maxPosition) * (plotWidth - I * 2));
  const reference = fixtures.map((_, p) => ({ position: p, correct: (p + 1) / 3 }));
  const max = Math.max(
    1,
    ...drawable.flatMap((s) => s.points.map((p) => p.correct)),
    ...reference.map((p) => p.correct),
  );
  const y = (v: number) => T + ((max - v) / max) * plotHeight;
  const baseline = y(0);
  const ticks = fixtures
    .filter((f, i) => i === 0 || f.fixture_date !== fixtures[i - 1]?.fixture_date)
    .filter((_, i, a) => i === 0 || i === a.length - 1 || i % Math.max(1, Math.ceil(a.length / 4)) === 0);
  const hitSeries: ChartHitSeries[] = drawable.map((s) => ({
    modelKey: s.modelKey,
    points: s.points.map((p, index) => ({ x: x(p.position), y: y(p.correct), index })),
  }));
  // The model this chart singles out, if it can be drawn.
  const selected = selectedModel ? drawable.find((s) => s.modelKey === selectedModel) ?? null : null;
  const selectedPoints = selected ? hitSeries.find((s) => s.modelKey === selected.modelKey)?.points ?? [] : [];
  // Only a model this chart can draw is singled out. A selected model with too
  // few matches to draw leaves the chart looking as if nothing were selected,
  // rather than dimming every line with nothing highlighted.
  const pick = selected?.modelKey ?? null;

  useEffect(() => {
    const dismiss = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  if (!drawable.length) return <p className="text-base text-muted">Collecting, not enough scored matches yet to draw this</p>;

  // Closed shape under one line: along the line, then back along the baseline.
  const areaPath = (v: CorrectPicksSeries) => {
    const first = v.points[0];
    const last = v.points[v.points.length - 1];
    const line = v.points.map((p) => `${x(p.position)},${y(p.correct)}`).join(" L ");
    return `M ${x(first.position)},${baseline} L ${line} L ${x(last.position)},${baseline} Z`;
  };

  const pointer = (e: ReactPointerEvent<SVGSVGElement>, toggle: boolean) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    const hit = hitChartLine(px, py, hitSeries, pick);
    const onLine = hit !== null && hit.distance <= 14;
    // A click inside the selected model's filled area counts as a click on
    // that model, so the area is a target as well as the thin line. A click on
    // a line still wins, so a pale line inside the area can still be picked.
    const areaHit =
      toggle && !onLine && selected && isUnderLine(selectedPoints, px, py, baseline)
        ? hitModelPoint(px, hitSeries, selected.modelKey)
        : null;
    const chosen = areaHit ?? hit;
    if (!chosen || (toggle && !areaHit && !onLine)) return;
    setActive({ modelKey: chosen.modelKey, index: chosen.pointIndex, alsoModels: chosen.alsoModels });
    if (toggle) onToggleModel(chosen.modelKey);
  };

  const keyboard = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setActive(null);
      onToggleModel("");
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (active) onToggleModel(active.modelKey);
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    // Arrow keys walk the line in the tooltip, starting with the selected one.
    const s = active ? drawable.find((v) => v.modelKey === active.modelKey) : selected ?? drawable[0];
    if (!s) return;
    const i = Math.max(0, Math.min(s.points.length - 1, (active?.index ?? 0) + (e.key === "ArrowRight" ? 1 : -1)));
    const p = s.points[i];
    const hit = hitChartLine(x(p.position), y(p.correct), hitSeries, pick);
    setActive({ modelKey: s.modelKey, index: i, alsoModels: hit?.alsoModels ?? [] });
  };

  const s = active ? drawable.find((v) => v.modelKey === active.modelKey) : null;
  const p = s && active ? s.points[active.index] : null;
  const gx = p ? x(p.position) : null;
  const gy = p ? y(p.correct) : null;
  // The selected (or hovered) model is drawn last, so it sits on top of the
  // others even when two models share exactly the same points.
  const ordered = [...drawable].sort(
    (a, b) =>
      Number(pick === a.modelKey || (!pick && active?.modelKey === a.modelKey)) -
      Number(pick === b.modelKey || (!pick && active?.modelKey === b.modelKey)),
  );
  const opacity = Object.fromEntries(
    drawable.map((v) => [
      v.modelKey,
      pick ? (pick === v.modelKey ? 1 : PALER) : active?.modelKey === v.modelKey ? 1 : PALE,
    ]),
  );

  return (
    <div
      ref={ref}
      className="relative min-w-0 focus-visible:outline-2 focus-visible:outline-ink"
      tabIndex={0}
      role="img"
      aria-label="Cumulative correct picks compared with random guessing"
      onFocus={() => setActive((v) => v ?? { modelKey: (selected ?? drawable[0]).modelKey, index: 0, alsoModels: [] })}
      onKeyDown={keyboard}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full max-[639px]:max-h-[10rem] overflow-visible"
        onPointerMove={(e) => pointer(e, false)}
        onPointerDown={(e) => pointer(e, true)}
        onPointerLeave={() => setActive(null)}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={L - C} y={T - C} width={plotWidth + C * 2} height={plotHeight + C * 2} />
          </clipPath>
          {/* Soft fill for the selected model: strongest at the top of its
              area, fading to nothing at the baseline. The colour is set with
              style because a CSS variable cannot be used in an attribute. */}
          {selected && (
            <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: modelColour(selected.modelKey).line }} stopOpacity={0.3} />
              <stop offset="1" style={{ stopColor: modelColour(selected.modelKey).line }} stopOpacity={0} />
            </linearGradient>
          )}
        </defs>
        {[max, max / 2, 0]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--color-border)" />
              <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">
                {v.toFixed(v % 1 === 0 ? 0 : 1)}
              </text>
            </g>
          ))}
        {ticks.map((f, i) => {
          const pos = fixtures.indexOf(f);
          return (
            <text
              key={`${fixtureKey(f)}-${i}`}
              x={x(pos)}
              y={H - 13}
              textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"}
              className="fill-muted text-[11px]"
            >
              {formatDateOnly(f.fixture_date as string)}
            </text>
          );
        })}
        <PlaybackSvgLayer
          timeline={timeline}
          clipId={clipId}
          left={L}
          top={T}
          plotWidth={plotWidth}
          plotHeight={plotHeight}
          maxPosition={maxPosition}
          xAtPosition={x}
          y={y}
          opacityByModel={opacity}
          selectedModel={pick}
          lines={ordered.map((v) => ({
            modelKey: v.modelKey,
            colour: modelColour(v.modelKey).line,
            firstPosition: v.points[0]?.position,
            points: [{ position: -1, value: 0 }, ...v.points.map((p) => ({ position: p.position, value: p.correct }))],
          }))}
        />
        <g clipPath={`url(#${clipId})`}>
          {/* Area first, so the dashed benchmark and every line stay readable
              on top of it. It shares the clip, so it follows the line. */}
          {selected && <path className="epl-chart-area" d={areaPath(selected)} fill={`url(#${areaId})`} />}
          <polyline
            points={reference.map((v) => `${x(v.position)},${y(v.correct)}`).join(" ")}
            fill="none"
            stroke="var(--color-muted)"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          {ordered.map((v) => {
            const strong = pick === v.modelKey || (!pick && active?.modelKey === v.modelKey);
            const end = v.points[v.points.length - 1];
            return (
              <g key={v.modelKey} className="epl-chart-series" opacity={strong ? 1 : pick ? PALER : PALE}>
                <polyline
                  className="epl-chart-line epl-chart-line--draw"
                  points={v.points.map((p) => `${x(p.position)},${y(p.correct)}`).join(" ")}
                  fill="none"
                  stroke={modelColour(v.modelKey).line}
                  strokeWidth={strong ? 3.5 : 2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {v.points.map((p, i) => (
                  <circle
                    className="epl-chart-point"
                    key={`${v.modelKey}-${fixtureKey(p.row)}-${i}`}
                    cx={x(p.position)}
                    cy={y(p.correct)}
                    r={active?.modelKey === v.modelKey && active.index === i ? 5 : strong ? 3.5 : 2.5}
                    // Hollow point = backfilled (predicted after the match).
                    fill={p.row.backfilled ? "white" : modelColour(v.modelKey).line}
                    stroke={p.row.backfilled ? modelColour(v.modelKey).line : "none"}
                    strokeWidth={1.5}
                  />
                ))}
                {/* The selected model gets a marked end point. */}
                {pick === v.modelKey && (
                  <circle
                    className="epl-chart-point"
                    cx={x(end.position)}
                    cy={y(end.correct)}
                    r={6}
                    fill={modelColour(v.modelKey).line}
                    stroke="white"
                    strokeWidth={2}
                  />
                )}
              </g>
            );
          })}
        </g>
        {gx !== null && <line x1={gx} x2={gx} y1={T} y2={H - B} stroke="var(--color-muted)" />}
      </svg>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
        {drawable.map((v) => (
          <button
            type="button"
            key={v.modelKey}
            aria-pressed={pick === v.modelKey}
            onClick={() => onToggleModel(v.modelKey)}
            onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); onToggleModel(""); } }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-button border px-1 py-1 transition-[background-color,border-color,opacity] hover:border-primary hover:bg-tint motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2 focus-visible:ring-2 focus-visible:ring-ink ${pick === v.modelKey ? "border-edge bg-tint font-semibold text-ink" : "border-transparent"} ${pick && pick !== v.modelKey ? "opacity-60" : ""}`}
          >
            <span className="inline-block h-0.5 w-5" style={{ backgroundColor: modelColour(v.modelKey).line }} />
            {modelLabel(v.modelKey)}
          </button>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dashed border-muted" />
          Random guessing
        </span>
        {rows.some((row) => row.backfilled) && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-muted bg-white" />
            Hollow point: backfilled
          </span>
        )}
      </div>
      {p && s && active && (
        <div
          className="pointer-events-none absolute z-10 rounded-button border border-edge bg-white p-3 shadow-sm"
          style={{
            left: `${(gx! / W) * 100}%`,
            top: `${(gy! / H) * 100}%`,
            width: "min(380px, calc(100% - 1rem))",
            transform: `${gx! / W > 0.65 ? "translateX(calc(-100% - 0.75rem))" : "translateX(0.75rem)"} translateY(-50%)`,
          }}
        >
          {/* The position transform stays on the outer box; only the inner box
              animates, so the tooltip cannot drift off its point. */}
          <div className="epl-popover-enter">
            <p className="font-heading text-xl font-bold leading-none tabular" style={{ color: modelColour(active.modelKey).line }}>
              Correct so far: {p.correct} of {active.index + 1} ({Math.round((p.correct / (active.index + 1)) * 100)}%)
            </p>
            <p className="mt-2 text-xs font-semibold">{modelLabel(active.modelKey)}</p>
            <p className="mt-2 truncate text-xs font-semibold">{p.row.home ?? "Home unavailable"} v {p.row.away ?? "Away unavailable"}</p>
            <p className="text-xs text-muted">{dateOf(p)}</p>
            {p.row.backfilled && <p className="text-xs font-semibold">Backfilled: predicted after the match</p>}
            <p className="text-xs text-muted">{outcome(p.row.predicted_result)}</p>
            <p className="text-xs text-muted">{p.row.correct === true ? "✓ Correct" : p.row.correct === false ? "✕ Incorrect" : "Correctness unavailable"}</p>
            {active.alsoModels.length > 0 && <p className="mt-1 text-xs text-muted">Also: {active.alsoModels.map(modelLabel).join(", ")} (same point)</p>}
          </div>
        </div>
      )}
      {collecting.length > 0 && <p className="mt-3 text-sm text-muted">{collecting.map((v) => `${modelLabel(v.modelKey)}: collecting, not enough scored matches yet to draw this`).join(" · ")}</p>}
    </div>
  );
}
