export type StatRank = "best" | "middle" | "worst" | "level" | "none";

// Compare the values as displayed, ignoring missing values and small gaps.
export function compareDisplayedStats(
  values: readonly (string | null)[],
  lowerIsBetter: boolean,
  tolerance: number
): StatRank[] {
  const numbers = values.map((value) => (value === null ? null : Number(value)));
  const available = numbers.filter((value): value is number => value !== null && Number.isFinite(value));
  if (available.length < 2) return values.map(() => "none");

  const best = lowerIsBetter ? Math.min(...available) : Math.max(...available);
  const worst = lowerIsBetter ? Math.max(...available) : Math.min(...available);
  if (Math.abs(worst - best) <= tolerance) {
    return numbers.map((value) => (value === null ? "none" : "level"));
  }

  return numbers.map((value) => {
    if (value === null) return "none";
    if (value === best) return "best";
    if (value === worst) return "worst";
    return "middle";
  });
}
