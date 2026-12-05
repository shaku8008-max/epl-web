export type ChartScreenPoint = { x: number; y: number; index: number };

export type ChartHitSeries = {
  modelKey: string;
  points: ChartScreenPoint[];
};

export type ChartHit = {
  modelKey: string;
  pointIndex: number;
  alsoModels: string[];
  distance: number;
};

const MODEL_ORDER = ["lean", "nn", "goals"];

function pointDistance(point: ChartScreenPoint, x: number, y: number) {
  return Math.hypot(point.x - x, point.y - y);
}

function segmentDistance(point: ChartScreenPoint, next: ChartScreenPoint, x: number, y: number) {
  const dx = next.x - point.x;
  const dy = next.y - point.y;
  if (dx === 0 && dy === 0) return pointDistance(point, x, y);
  const amount = Math.max(0, Math.min(1, ((x - point.x) * dx + (y - point.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(point.x + amount * dx - x, point.y + amount * dy - y);
}

function lineDistance(points: ChartScreenPoint[], x: number, y: number) {
  if (points.length === 0) return Infinity;
  if (points.length === 1) return pointDistance(points[0], x, y);
  return Math.min(...points.slice(1).map((point, index) => segmentDistance(points[index], point, x, y)));
}

// Index of the point closest to an x position. Ties keep the earlier point.
function nearestIndex(points: ChartScreenPoint[], x: number) {
  return points.reduce((closest, point, index) => {
    const current = Math.abs(point.x - x);
    const previous = Math.abs(points[closest].x - x);
    return current < previous ? index : closest;
  }, 0);
}

// Models that have a point in the same place as `point`.
function modelsAtPoint(series: ChartHitSeries[], point: ChartScreenPoint, except: string): string[] {
  return series
    .filter((item) => item.modelKey !== except)
    .filter((item) => item.points.some((other) => pointDistance(other, point.x, point.y) <= 1.5))
    .map((item) => item.modelKey);
}

// Nearest point of one chosen model to an x position, plus the models that
// share that point. Used when a click lands inside that model's filled area.
export function hitModelPoint(
  x: number,
  series: ChartHitSeries[],
  modelKey: string,
): ChartHit | null {
  const target = series.find((item) => item.modelKey === modelKey);
  if (!target || target.points.length === 0) return null;
  const pointIndex = nearestIndex(target.points, x);
  const point = target.points[pointIndex];
  return { modelKey, pointIndex, alsoModels: modelsAtPoint(series, point, modelKey), distance: 0 };
}

// True when (x, y) is inside the area filled under a line: on or below the
// line, above the baseline, and within the line's own width. Screen y grows
// downwards, so "below the line" means a larger y.
export function isUnderLine(
  points: ChartScreenPoint[],
  x: number,
  y: number,
  baselineY: number,
): boolean {
  if (points.length < 2) return false;
  if (x < points[0].x || x > points[points.length - 1].x || y > baselineY) return false;
  for (let index = 1; index < points.length; index += 1) {
    const next = points[index];
    const previous = points[index - 1];
    if (x > next.x) continue;
    const span = next.x - previous.x;
    const amount = span === 0 ? 0 : (x - previous.x) / span;
    return y >= previous.y + (next.y - previous.y) * amount;
  }
  return false;
}

export function hitChartLine(
  x: number,
  y: number,
  series: ChartHitSeries[],
  selectedModel: string | null = null,
): ChartHit | null {
  const ranked = series
    .map((item) => ({ item, distance: lineDistance(item.points, x, y) }))
    .sort((a, b) => {
      if (Math.abs(a.distance - b.distance) <= 1.5) {
        if (a.item.modelKey === selectedModel) return -1;
        if (b.item.modelKey === selectedModel) return 1;
        return MODEL_ORDER.indexOf(a.item.modelKey) - MODEL_ORDER.indexOf(b.item.modelKey);
      }
      return a.distance - b.distance;
    });
  const winner = ranked[0];
  if (!winner || winner.item.points.length === 0) return null;

  const pointIndex = nearestIndex(winner.item.points, x);
  const winningPoint = winner.item.points[pointIndex];
  const alsoModels = modelsAtPoint(series, winningPoint, winner.item.modelKey);

  return { modelKey: winner.item.modelKey, pointIndex, alsoModels, distance: winner.distance };
}
