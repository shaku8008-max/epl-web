// Top of a summary card: one large figure, a muted label under it and one
// comparison row. Presentational only, so the caller passes text that is
// already formatted and no JavaScript is sent for it. Another page reuses it.

import type { ReactNode } from "react";
import type { StatRank } from "@/lib/statComparison";

// "better" and "worse" get an arrow and a colour. "level" (the same when
// rounded) and "none" (nothing to compare yet) stay neutral and show no arrow.
// The words in `text` always say which it is, so colour is never the only
// signal.
export type ComparisonTone = "better" | "worse" | "level" | "none";

export type Comparison = {
  tone: ComparisonTone;
  value?: string; // bold figure, e.g. "0.09"; left out when there is none to show
  text: string; // muted words, e.g. "better than random guessing"
};

export type StatHighlight = { rank: Exclude<StatRank, "none">; label: string };

type Props = {
  value: string; // headline figure, e.g. "57"
  unit?: string; // smaller muted sign beside it, e.g. "%"
  label: ReactNode; // muted line under the figure; wrap figures in font-tabular
  comparison?: Comparison;
  highlight?: StatHighlight;
};

export function statHighlight(rank: StatRank, lowerIsBetter: boolean): StatHighlight | undefined {
  if (rank === "none") return undefined;
  if (rank === "level") return { rank, label: "Level" };
  const label = lowerIsBetter
    ? rank === "best" ? "Best" : rank === "worst" ? "Worst" : "Middle"
    : rank === "best" ? "Highest" : rank === "worst" ? "Lowest" : "Middle";
  return { rank, label };
}

const TONES: Record<ComparisonTone, { badge: string; value: string }> = {
  better: { badge: "bg-better-soft text-better", value: "text-better" },
  worse: { badge: "bg-worse-soft text-worse", value: "text-worse" },
  level: { badge: "bg-tint text-muted", value: "text-muted" },
  none: { badge: "bg-tint text-muted", value: "text-muted" },
};

// Diagonal arrow drawn inline, so no icon package is needed. Up-right for
// better, down-right for worse. Hidden from screen readers: the words say it.
function Arrow({ tone }: { tone: ComparisonTone }) {
  if (tone === "better") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
        <path d="M5 11L11 5M6 5h5v5" />
      </svg>
    );
  }
  if (tone === "worse") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
        <path d="M5 5L11 11M6 11h5V6" />
      </svg>
    );
  }
  return null;
}

const HIGHLIGHT_CLASSES: Record<Exclude<StatRank, "none">, string> = {
  best: "stat-highlight-best",
  middle: "stat-highlight-middle",
  worst: "stat-highlight-worst",
  level: "stat-highlight-middle",
};

export default function SummaryHeadline({ value, unit, label, comparison, highlight }: Props) {
  const tone = comparison ? TONES[comparison.tone] : null;

  return (
    <div>
      <div className={highlight ? `rounded-button px-2 py-2 ${HIGHLIGHT_CLASSES[highlight.rank]}` : undefined}>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-tabular text-6xl font-bold leading-none">{value}</span>
          {unit && <span className="font-tabular text-2xl font-semibold text-muted">{unit}</span>}
          {highlight && <span className="text-xs font-medium text-muted">{highlight.label}</span>}
        </p>
        <p className="mt-2 text-sm text-muted">{label}</p>
      </div>

      {comparison && tone && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span
            aria-hidden="true"
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${tone.badge}`}
          >
            <Arrow tone={comparison.tone} />
          </span>
          {comparison.value && (
            <span className={`font-tabular font-bold ${tone.value}`}>{comparison.value}</span>
          )}
          <span className="text-muted">{comparison.text}</span>
        </p>
      )}
    </div>
  );
}
