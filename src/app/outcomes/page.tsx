import type { Metadata } from "next";
import Card from "@/components/Card";
import ModelTabs from "@/components/ModelTabs";
import OutcomeModelCard from "@/components/OutcomeModelCard";
import { getBackfill, getTrackRecord } from "@/lib/data";
import { outcomes, summariseOutcomes } from "@/lib/outcomes";
import { compareDisplayedStats } from "@/lib/statComparison";
import { trackedModels, withBackfill } from "@/lib/trackRecord";
import type { TrackRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Outcomes",
  description: "See how often each Premier League prediction model gets home wins, draws and away wins right.",
};

async function loadTrackRecord(): Promise<TrackRecord[] | { error: string }> {
  try {
    return await getTrackRecord();
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export default async function OutcomesPage() {
  const result = await loadTrackRecord();

  if ("error" in result) {
    return (
      <section className="lg:w-[min(80rem,calc(100vw_-_2rem))] lg:ml-[calc((100%_-_min(80rem,calc(100vw_-_2rem)))/2)]">
        <ModelTabs />
        <h1 className="font-heading text-4xl font-bold tracking-tight text-primary lg:text-5xl">Outcomes</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed">How each model handles home wins, draws and away wins.</p>
        <Card className="mt-8">
          <p className="font-semibold">The outcomes record is unavailable right now</p>
          <p className="mt-1 text-sm text-muted">{result.error}</p>
        </Card>
      </section>
    );
  }

  // Backfill is optional, matching the track-record page's degraded fallback.
  const backfill = await getBackfill().catch(() => []);
  const combined = withBackfill(result, backfill);
  const modelRows = trackedModels.map((model) => combined.filter((row) => row.model_key === model.key));
  const summaries = modelRows.map(summariseOutcomes);
  const rightRanks = outcomes.map((outcome) =>
    compareDisplayedStats(
      summaries.map((summary) => {
        const stats = summary.outcomes[outcome.key];
        return stats.picked > 0 ? String(Math.round((stats.correct / stats.picked) * 100)) : null;
      }),
      false,
      3
    )
  );
  const caughtRanks = outcomes.map((outcome) =>
    compareDisplayedStats(
      summaries.map((summary) => {
        const stats = summary.outcomes[outcome.key];
        return stats.happened > 0 ? String(Math.round((stats.caught / stats.happened) * 100)) : null;
      }),
      false,
      3
    )
  );

  return (
    <section className="lg:w-[min(80rem,calc(100vw_-_2rem))] lg:ml-[calc((100%_-_min(80rem,calc(100vw_-_2rem)))/2)]">
      <ModelTabs />
      <h1 className="font-heading text-4xl font-bold tracking-tight text-primary lg:text-5xl">Outcomes</h1>
      <p className="mt-3 max-w-3xl text-lg leading-relaxed">
        The sentence under the first big number says how many predictions for that outcome were right. The sentence under the second says how many times the model picked that outcome when it happened. Across these cards, {combined.filter((row) => row.result !== null && row.predicted_result !== null).length} matches with both a prediction and result are counted, including backfilled predictions made after the match. Samples are small, so these figures can move quickly.
      </p>

      <div className="epl-sequence mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {trackedModels.map((model, index) => (
          <OutcomeModelCard
            key={model.key}
            modelKey={model.key}
            label={model.label}
            rows={modelRows[index]}
            rightRanks={rightRanks.map((ranks) => ranks[index])}
            caughtRanks={caughtRanks.map((ranks) => ranks[index])}
          />
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">
        These are small samples, and differences between models are often small. Highlight words compare the displayed figures, not rank the models.
      </p>
    </section>
  );
}
