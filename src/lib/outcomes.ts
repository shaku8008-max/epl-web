import type { TrackRecord } from "@/lib/types";

export const outcomes = [
  { key: "H", label: "Home wins", singular: "home win" },
  { key: "D", label: "Draws", singular: "draw" },
  { key: "A", label: "Away wins", singular: "away win" },
] as const;

export type OutcomeKey = (typeof outcomes)[number]["key"];

export type OutcomeSummary = {
  picked: number;
  correct: number;
  happened: number;
  caught: number;
};

export type ModelOutcomeSummary = {
  total: number;
  live: number;
  backfilled: number;
  outcomes: Record<OutcomeKey, OutcomeSummary>;
};

// Count only scored predictions with both sides of the outcome comparison.
export function summariseOutcomes(rows: TrackRecord[]): ModelOutcomeSummary {
  const scored = rows.filter((row) => row.result !== null && row.predicted_result !== null);
  const summary = Object.fromEntries(
    outcomes.map(({ key }) => [key, { picked: 0, correct: 0, happened: 0, caught: 0 }])
  ) as Record<OutcomeKey, OutcomeSummary>;

  for (const row of scored) {
    const result = row.result as OutcomeKey;
    const pick = row.predicted_result as OutcomeKey;
    summary[result].happened += 1;
    summary[pick].picked += 1;
    if (result === pick) {
      summary[result].correct += 1;
      summary[result].caught += 1;
    }
  }

  return {
    total: scored.length,
    live: scored.filter((row) => !row.backfilled).length,
    backfilled: scored.filter((row) => row.backfilled).length,
    outcomes: summary,
  };
}
