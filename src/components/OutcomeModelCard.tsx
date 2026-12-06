import Card from "@/components/Card";
import SummaryHeadline, { statHighlight, type Comparison } from "@/components/SummaryHeadline";
import { outcomes, summariseOutcomes } from "@/lib/outcomes";
import type { StatRank } from "@/lib/statComparison";
import { modelColour } from "@/lib/trackRecord";
import type { TrackRecord } from "@/lib/types";

type Props = {
  modelKey: string;
  label: string;
  rows: TrackRecord[];
  rightRanks: StatRank[];
  caughtRanks: StatRank[];
};

function outcomeComparison(correct: number, picked: number, happened: number, total: number, singular: string): Comparison | undefined {
  if (picked === 0) return undefined;
  const pickedPercent = Math.round((correct / picked) * 100);
  const happenedPercent = Math.round((happened / total) * 100);
  const gap = pickedPercent - happenedPercent;
  if (gap === 0) return { tone: "level", value: "0", text: `points level with how often ${singular}s happen` };
  return {
    tone: gap > 0 ? "better" : "worse",
    value: String(Math.abs(gap)),
    text: `points ${gap > 0 ? "above" : "below"} how often ${singular}s happen`,
  };
}

export default function OutcomeModelCard({ modelKey, label, rows, rightRanks, caughtRanks }: Props) {
  const colour = modelColour(modelKey);
  const summary = summariseOutcomes(rows);

  return (
    <Card variant="white" className={`${colour.tint} flex flex-col`}>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colour.line }} />
        <h2 className="font-heading text-sm font-semibold">{label}</h2>
      </div>
      <p className="mt-2 text-xs text-muted">
        <span className="font-tabular">{summary.live}</span> live · <span className="font-tabular">{summary.backfilled}</span> backfilled
      </p>

      <div className="mt-5 grid flex-1 grid-rows-3 divide-y divide-edge">
        {outcomes.map((outcome, index) => {
          const stats = summary.outcomes[outcome.key];
          const percent = stats.picked > 0 ? Math.round((stats.correct / stats.picked) * 100) : null;
          const comparison = outcomeComparison(stats.correct, stats.picked, stats.happened, summary.total, outcome.singular);
          return (
            <section key={outcome.key} className="py-5 first:pt-0 last:pb-0" aria-labelledby={`${modelKey}-${outcome.key}`}>
              <h3 id={`${modelKey}-${outcome.key}`} className="font-heading text-lg font-semibold">{outcome.label}</h3>
              <div className="grid grid-cols-1 min-[500px]:grid-cols-2 min-[500px]:gap-4">
                <SummaryHeadline
                  value={percent === null ? "–" : String(percent)}
                  unit={percent === null ? undefined : "%"}
                  label={percent === null ? `Never predicted ${outcome.singular === "away win" ? "an" : "a"} ${outcome.singular}` : <span>Out of {stats.picked} predicted {stats.picked === 1 ? outcome.singular : outcome.label.toLowerCase()}, {stats.correct} {stats.correct === 1 ? "was" : "were"} right</span>}
                  comparison={comparison}
                  highlight={percent === null ? undefined : statHighlight(rightRanks[index], false)}
                />
                <SummaryHeadline
                  value={stats.happened === 0 ? "–" : String(Math.round((stats.caught / stats.happened) * 100))}
                  unit={stats.happened === 0 ? undefined : "%"}
                  label={stats.happened === 0 ? `No ${outcome.singular}s yet` : <span>Of {stats.happened} actual {stats.happened === 1 ? outcome.singular : outcome.label.toLowerCase()}, it picked {stats.caught}</span>}
                  highlight={stats.happened === 0 ? undefined : statHighlight(caughtRanks[index], false)}
                />
              </div>
            </section>
          );
        })}
      </div>
    </Card>
  );
}
