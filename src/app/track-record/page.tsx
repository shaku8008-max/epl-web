import type { Metadata } from "next";
import BackfillRecord from "@/components/BackfillRecord";
import Card from "@/components/Card";
import ModelRecordCard from "@/components/ModelRecordCard";
import ModelTabs from "@/components/ModelTabs";
import TrackRecordPlayback from "@/components/TrackRecordPlayback";
import TrackRecordTable from "@/components/TrackRecordTable";
import LinkButton from "@/components/LinkButton";
import { getBackfill, getTrackRecord } from "@/lib/data";
import { modelSummary, sharedMatches, trackedModels, type ModelSummary } from "@/lib/trackRecord";
import type { TrackRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track record",
  description: "The live Premier League prediction record for all three models.",
};

async function loadTrackRecord(): Promise<TrackRecord[] | { error: string }> {
  try {
    return await getTrackRecord();
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

// The numbers exactly as the cards display them: a whole percent and a
// 2-decimal log loss. Two models are only called level when these match.
const shownPercent = (stats: ModelSummary) =>
  stats.correctPercentage === null ? null : String(Math.round(stats.correctPercentage * 100));

const shownLogLoss = (stats: ModelSummary) =>
  stats.averageLogLoss === null ? null : stats.averageLogLoss.toFixed(2);

// Labels of the other models showing the same value as model `index`.
function levelWith(summaries: ModelSummary[], index: number, shown: (stats: ModelSummary) => string | null): string[] {
  const mine = shown(summaries[index]);
  if (mine === null) return [];
  return summaries.flatMap((stats, other) =>
    other !== index && shown(stats) === mine ? [trackedModels[other].label] : []
  );
}

export default async function TrackRecordPage() {
  const result = await loadTrackRecord();

  if ("error" in result) {
    return (
      <section className="lg:w-[min(80rem,calc(100vw_-_2rem))] lg:ml-[calc((100%_-_min(80rem,calc(100vw_-_2rem)))/2)]">
        <ModelTabs />
        <h1 className="font-heading text-4xl font-bold tracking-tight text-primary lg:text-5xl">Track record</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed">
          How the Lean, Neural network and Linear goals predictions have performed in live matches.
        </p>
        <Card className="mt-8">
          <p className="font-semibold">The live track record is unavailable right now</p>
          <p className="mt-1 text-sm text-muted">{result.error}</p>
        </Card>
      </section>
    );
  }

  // Optional section: it stays hidden if the backfill table cannot be read.
  const backfill = await getBackfill().catch(() => []);
  // A match that has a live prediction from a model is never also shown as backfilled.
  const liveKeys = new Set(result.map((row) => `${row.model_key}|${row.home}|${row.away}|${row.fixture_date}`));
  const backfillOnly = backfill.filter(
    (row) => !liveKeys.has(`${row.model_key}|${row.home}|${row.away}|${row.fixture_date}`)
  );

  const modelRows = trackedModels.map((model) => result.filter((row) => row.model_key === model.key));
  const summaries = modelRows.map(modelSummary);
  // One match list for all three strips, so the same column is the same match.
  const matches = sharedMatches(modelRows.flat());

  return (
    <section className="lg:w-[min(80rem,calc(100vw_-_2rem))] lg:ml-[calc((100%_-_min(80rem,calc(100vw_-_2rem)))/2)]">
      <ModelTabs />
      <h1 className="font-heading text-4xl font-bold tracking-tight text-primary lg:text-5xl">Track record</h1>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed">
        How the Lean, Neural network and Linear goals predictions have performed in live matches.
      </p>

      <>
            <div className="epl-sequence mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trackedModels.map((model, index) => (
              <ModelRecordCard
                key={model.key}
                modelKey={model.key}
                label={model.label}
                rows={modelRows[index]}
                matches={matches}
                levelPercent={levelWith(summaries, index, shownPercent)}
                levelLogLoss={levelWith(summaries, index, shownLogLoss)}
              />
            ))}
            </div>

            <p className="mt-4 text-sm text-muted">
              The models have scored different numbers of matches, so read these cards as snapshots of small samples, not as a ranking. Two models are only called level when the numbers shown on their cards match: percent correct as a whole number, log loss to 2 decimals. Every strip uses the same list of matches, so the same column is the same match in all three cards, and an empty slot is a match that model did not predict.
            </p>

             <LinkButton href="/lean" variant="cta" className="mt-5">Try a matchup</LinkButton>

           <p className="mt-4 text-sm text-muted">
             Random guessing has a log loss of about 1.0986. Lower is better. Log loss rewards confident correct predictions and punishes confident wrong ones.
           </p>

            <TrackRecordPlayback rows={result} />

             <TrackRecordTable rows={result} />
             <div className="mt-5">
               <p className="text-sm text-muted">See where the models disagreed or were nearly toss-ups.</p>
               <LinkButton href="/close-calls" variant="cta" className="mt-3">See close calls and disagreements</LinkButton>
             </div>

      </>

       <BackfillRecord rows={backfillOnly} />

       <Card className="epl-rise mt-8">
        <h2 className="font-heading text-2xl font-semibold">A note about this record</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 leading-relaxed text-muted">
          <li>The live record is thin, with only a few dozen matches, so accuracy can swing a lot. This is not evidence that either model is better.</li>
          <li>Lean&apos;s xG data feed has been stale since about late October, so recent Lean predictions use older xG.</li>
          <li>A prediction counts only if it was stored before the end of match day. This is an approximation; some earlier rounds are excluded because their stored predictions may have been overwritten after the matches.</li>
          <li>Lean and the Neural network are statistically tied on the 760-match backtest.</li>
          <li>The live history started on Nov 6 for the Neural network and Nov 8 for Linear goals, later than Lean.</li>
          <li>The three models started on different dates, so they have not all been scored on the same matches. Compare their averages with care.</li>
        </ul>
      </Card>
    </section>
  );
}
