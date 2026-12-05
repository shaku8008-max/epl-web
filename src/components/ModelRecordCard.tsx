// Summary card for one model on the track record page. Server component: it
// only formats numbers, so no JavaScript is sent for it. The bar strip inside
// is the one interactive part (see ModelResultStrip).

import Card from "@/components/Card";
import ModelResultStrip, { type ResultBar } from "@/components/ModelResultStrip";
import SummaryHeadline, { type Comparison } from "@/components/SummaryHeadline";
import { formatDateOnly } from "@/lib/format";
import {
  fixtureKey,
  modelColour,
  modelSummary,
  STRIP_SMALL_SLOTS,
  STRIP_WIDE_SLOTS,
  type SharedMatch,
} from "@/lib/trackRecord";
import type { TrackRecord } from "@/lib/types";

// Random guessing (an even one third for each outcome) scores 1.0986.
const RANDOM_LOG_LOSS = 1.0986;

type Props = {
  modelKey: string;
  label: string;
  rows: TrackRecord[]; // this model's rows, live and backfilled
  matches: SharedMatch[]; // the match list shared by all three cards
  levelPercent: string[]; // other models showing the same whole percent
  levelLogLoss: string[]; // other models showing the same 2-decimal log loss
};

const outcomeName = (outcome: TrackRecord["result"]) =>
  outcome === "H" ? "Home" : outcome === "D" ? "Draw" : outcome === "A" ? "Away" : "unavailable";

// The chance the model gave to the result that actually happened.
function chanceForActualResult(row: TrackRecord): number | null {
  const value =
    row.result === "H" ? row.p_home : row.result === "D" ? row.p_draw : row.result === "A" ? row.p_away : null;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toBar(row: TrackRecord): ResultBar {
  return {
    key: `${row.model_key}-${fixtureKey(row)}`,
    date: row.fixture_date ? formatDateOnly(row.fixture_date) : "Date unavailable",
    match: `${row.home ?? "Home unavailable"} v ${row.away ?? "Away unavailable"}`,
    score:
      typeof row.home_goals === "number" && typeof row.away_goals === "number"
        ? `${row.home_goals}-${row.away_goals}`
        : "Score unavailable",
    predicted: outcomeName(row.predicted_result),
    actual: outcomeName(row.result),
    probability: chanceForActualResult(row),
    correct: row.correct,
    backfilled: row.backfilled === true,
  };
}

// One slot per shared match: a bar where this model has a prediction, an empty
// slot where it does not. The order comes from the shared list, so the same
// column is the same match in every card.
function toSlots(rows: TrackRecord[], matches: SharedMatch[]): (ResultBar | null)[] {
  const rowByMatch = new Map<string, TrackRecord>();
  for (const row of rows) {
    const key = fixtureKey(row);
    if (!rowByMatch.has(key)) rowByMatch.set(key, row);
  }
  return matches.map((match) => {
    const row = rowByMatch.get(match.key);
    return row ? toBar(row) : null;
  });
}

// How far the model's average log loss sits from random guessing.
function versusRandom(average: number | null): Comparison {
  if (average === null) return { tone: "none", text: "No comparison with random guessing yet" };
  // Compare the numbers as displayed: the card shows 2 decimals, so a model
  // that also shows 1.10 counts as level with random guessing.
  if (average.toFixed(2) === RANDOM_LOG_LOSS.toFixed(2)) {
    return { tone: "level", value: "0.00", text: "level with random guessing" };
  }
  const gap = Math.abs(average - RANDOM_LOG_LOSS).toFixed(2);
  return average < RANDOM_LOG_LOSS
    ? { tone: "better", value: gap, text: "better than random guessing" }
    : { tone: "worse", value: gap, text: "worse than random guessing" };
}

function listNames(names: string[]): string {
  return names.length > 1 ? `${names[0]} and ${names[1]}` : names[0];
}

export default function ModelRecordCard({
  modelKey,
  label,
  rows,
  matches,
  levelPercent,
  levelLogLoss,
}: Props) {
  const colour = modelColour(modelKey);
  // Headline numbers use every match, even the ones the strip does not draw.
  const backfilledCount = rows.filter((row) => row.backfilled).length;
  const stats = modelSummary(rows);
  const slots = toSlots(rows, matches);
  const percent = stats.correctPercentage === null ? null : Math.round(stats.correctPercentage * 100);
  const random = versusRandom(stats.averageLogLoss);
  const hasUnavailableBar = slots.some((bar) => bar !== null && (bar.probability === null || bar.correct === null));
  // The strip draws the newest 60 slots, or the newest 30 below sm, and hides
  // the rest, so only a drawn slot can show the "Empty" legend item.
  const wideFrom = Math.max(slots.length - STRIP_WIDE_SLOTS, 0);
  const smallFrom = Math.max(slots.length - STRIP_SMALL_SLOTS, 0);
  const emptyDrawnAlways = slots.slice(smallFrom).some((bar) => bar === null);
  const emptyDrawnWideOnly = slots.slice(wideFrom, smallFrom).some((bar) => bar === null);
  // An item that is not shown keeps its space above 639px, where the cards sit
  // side by side, so every legend is the same height and the strips line up.
  // Below that the cards are stacked, so it takes no space at all.
  const unavailableLegendClass = hasUnavailableBar ? "" : "invisible max-[639px]:hidden";
  const emptyLegendClass = emptyDrawnAlways
    ? ""
    : emptyDrawnWideOnly
      ? "max-[639px]:hidden"
      : "invisible max-[639px]:hidden";

  return (
    <Card variant="white" className={`${colour.tint} flex flex-col`}>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ background: colour.line }}
        />
        <h2 className="font-heading text-sm font-semibold">{label}</h2>
      </div>

      {stats.scored === 0 ? (
        <p className="mt-4 text-muted">Collecting, 0 matches scored</p>
      ) : (
        <>
          <SummaryHeadline
            value={percent === null ? "–" : String(percent)}
            unit="%"
            label={
              <>
                <span className="font-tabular">
                  {stats.correct} of {stats.scored}
                </span>{" "}
                correct
              </>
            }
            comparison={random}
          />

          <div className="mt-5 border-t border-edge pt-4">
            {backfilledCount > 0 && (
              <p className="text-xs text-muted">
                {stats.scored - backfilledCount} live · {backfilledCount} backfilled
              </p>
            )}
            {levelPercent.length > 0 && (
              <p className="mt-1 text-xs text-muted">
                Level with {listNames(levelPercent)} on percent correct
              </p>
            )}

            <dl className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <dt className="text-sm text-muted">Avg log loss (lower is better)</dt>
              <dd className="font-tabular text-2xl font-semibold">
                {stats.averageLogLoss === null ? "unavailable" : stats.averageLogLoss.toFixed(2)}
              </dd>
            </dl>
            {levelLogLoss.length > 0 && (
              <p className="mt-1 text-xs text-muted">
                Level with {listNames(levelLogLoss)} on avg log loss
              </p>
            )}
          </div>

          {/* mt-auto sends the strip, legend and note to the bottom of the card,
              so the strips line up across cards however many "Level with" lines
              each one has. A stacked card has no spare height, so no gap shows. */}
          <div className="mt-auto">
            <ModelResultStrip slots={slots} modelKey={modelKey} modelName={label} />

            {/* Legend: the fill pattern, not the colour, says correct or missed.
                Both optional items stay in the layout at every width; the
                classes above hide the ones that do not apply. */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-3 w-2.5 rounded-t-sm"
                  style={{ background: colour.line }}
                />
                Solid: correct pick
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-3 w-2.5 rounded-t-sm border-[1.5px]"
                  style={{ borderColor: colour.line }}
                />
                Outlined: missed
              </span>
              {backfilledCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-[3px] w-3 bg-muted" />
                  Underlined: backfilled
                </span>
              )}
              <span className={`inline-flex items-center gap-1.5 ${unavailableLegendClass}`}>
                <span
                  aria-hidden="true"
                  className="h-3 w-2.5 rounded-t-sm border-[1.5px] border-dashed"
                  style={{ borderColor: colour.line }}
                />
                Dashed: data unavailable
              </span>
              <span className={`inline-flex items-center gap-1.5 ${emptyLegendClass}`}>
                <span aria-hidden="true" className="h-3 w-2.5 rounded-t-sm bg-border/50" />
                Empty: no prediction for that match
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">
              Bar height is the chance the model gave the actual result. Oldest match on the left, newest on the right.
            </p>
          </div>
        </>
      )}
    </Card>
  );
}
