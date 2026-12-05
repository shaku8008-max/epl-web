// Stats for predictions made AFTER the matches were played (backfilled by the
// Python project). Kept visibly apart from the live record. Server component:
// <details> opens and closes without any client JavaScript.

import Card from "@/components/Card";
import { formatDateOnly, toWholePercentages } from "@/lib/format";
import { modelColour, modelLabel, trackedModels } from "@/lib/trackRecord";
import type { BackfillRow } from "@/lib/types";

const outcomeNames = { H: "Home", D: "Draw", A: "Away" } as const;

export default function BackfillRecord({ rows }: { rows: BackfillRow[] }) {
  if (rows.length === 0) return null;

  const models = trackedModels
    .map((model) => ({ ...model, rows: rows.filter((row) => row.model_key === model.key) }))
    .filter((model) => model.rows.length > 0);
  const newestFirst = [...rows].sort(
    (a, b) => b.fixture_date.localeCompare(a.fixture_date) || a.home.localeCompare(b.home)
  );

  return (
    <section className="mt-10" aria-labelledby="backfill-title">
      <h2 id="backfill-title" className="font-heading text-2xl font-semibold lg:text-3xl">Backfilled, not live</h2>
      <p className="mt-2 max-w-2xl text-muted">
        These predictions were made after the matches were played, only for matches with no live prediction from
        that model. Each one uses results from earlier days. They are included in the summary cards and the correct
        picks graph above, marked as backfilled.
        Lean also uses saved xG data, so its backfill is a close reconstruction.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {models.map((model) => {
          const correct = model.rows.filter((row) => row.correct).length;
          const averageLogLoss = model.rows.reduce((total, row) => total + row.log_loss, 0) / model.rows.length;
          return (
            <Card key={model.key} variant="white" className={modelColour(model.key).tint}>
              <h3 className="font-heading text-xl font-semibold">{model.label}</h3>
              <dl className="mt-3 grid grid-cols-3 gap-3">
                <div>
                  <dt className="text-sm text-muted">Matches</dt>
                  <dd className="font-tabular text-2xl font-semibold">{model.rows.length}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">Correct</dt>
                  <dd className="font-tabular text-2xl font-semibold">
                    {correct} <span className="text-base">({Math.round((correct / model.rows.length) * 100)}%)</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">Avg log loss</dt>
                  <dd className="font-tabular text-2xl font-semibold">{averageLogLoss.toFixed(2)}</dd>
                </div>
              </dl>
            </Card>
          );
        })}
      </div>

      <details className="mt-4">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">Show backfilled matches</summary>
        <div className="overflow-x-auto rounded-card border border-edge bg-white">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <caption className="sr-only">Backfilled predictions, newest first</caption>
            <thead className="border-b border-border bg-tint text-xs uppercase tracking-wide text-muted">
              <tr>
                {["Date", "Match", "Model", "Probabilities", "Predicted", "Actual", "Correct", "Log loss"].map((heading) => (
                  <th key={heading} className="px-4 py-3">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {newestFirst.map((row) => {
                const percent = toWholePercentages(row.p_home, row.p_draw, row.p_away);
                return (
                  <tr key={`${row.model_key}-${row.home}-${row.away}-${row.fixture_date}`}>
                    <td className="whitespace-nowrap px-4 py-3">{formatDateOnly(row.fixture_date)}</td>
                    <td className="px-4 py-3">{row.home} v {row.away}</td>
                    <td className={`px-4 py-3 font-semibold ${modelColour(row.model_key).text}`}>{modelLabel(row.model_key)}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular">H {percent.home}% · D {percent.draw}% · A {percent.away}%</td>
                    <td className="px-4 py-3">{outcomeNames[row.predicted_result]}</td>
                    <td className="whitespace-nowrap px-4 py-3">{outcomeNames[row.result]} ({row.home_goals}-{row.away_goals})</td>
                    <td className="px-4 py-3">{row.correct ? "Yes" : "No"}</td>
                    <td className="px-4 py-3 tabular">{row.log_loss.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
