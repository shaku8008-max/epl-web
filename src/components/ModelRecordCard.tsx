// Summary card for one model on the track record page. Server component: it
// only formats numbers, so no JavaScript is sent for it.

import Card from "@/components/Card";
import SummaryHeadline, { statHighlight, type Comparison } from "@/components/SummaryHeadline";
import { modelColour, modelSummary } from "@/lib/trackRecord";
import type { StatRank } from "@/lib/statComparison";
import type { TrackRecord } from "@/lib/types";

// Random guessing (an even one third for each outcome) scores 1.0986.
const RANDOM_LOG_LOSS = 1.0986;

type Props = {
  modelKey: string;
  label: string;
  rows: TrackRecord[]; // this model's rows, live and backfilled
  levelPercent: string[]; // other models showing the same whole percent
  levelLogLoss: string[]; // other models showing the same 2-decimal log loss
  percentRank: StatRank;
  logLossRank: StatRank;
};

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
  levelPercent,
  levelLogLoss,
  percentRank,
  logLossRank,
}: Props) {
  const colour = modelColour(modelKey);
  // Headline numbers use every match this model has, live and backfilled.
  const backfilledCount = rows.filter((row) => row.backfilled).length;
  const stats = modelSummary(rows);
  const percent = stats.correctPercentage === null ? null : Math.round(stats.correctPercentage * 100);
  const random = versusRandom(stats.averageLogLoss);

  return (
    <Card variant="white" className={colour.tint}>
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
            highlight={statHighlight(percentRank, false)}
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

            <div className={logLossRank === "none" ? undefined : `rounded-button px-2 py-2 ${logLossRank === "best" ? "stat-highlight-best" : logLossRank === "worst" ? "stat-highlight-worst" : "stat-highlight-middle"}`}>
              <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <dt className="text-sm text-muted">Avg log loss (lower is better)</dt>
                <dd className="flex items-baseline gap-2 font-tabular text-2xl font-semibold">
                  {stats.averageLogLoss === null ? "unavailable" : stats.averageLogLoss.toFixed(2)}
                  {statHighlight(logLossRank, true)?.label && <span className="font-body text-xs font-medium text-muted">{statHighlight(logLossRank, true)?.label}</span>}
                </dd>
              </dl>
            </div>
            {levelLogLoss.length > 0 && (
              <p className="mt-1 text-xs text-muted">
                Level with {listNames(levelLogLoss)} on avg log loss
              </p>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
