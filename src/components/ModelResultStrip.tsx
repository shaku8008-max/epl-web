"use client";

// One bar per match for a single model, drawn on the shared match list.
// This is the only interactive part of the summary card, so it is the only
// file here that needs "use client". The card builds the slots on the server.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { modelColour, STRIP_SMALL_SLOTS, STRIP_WIDE_SLOTS } from "@/lib/trackRecord";

export type ResultBar = {
  key: string;
  date: string; // already formatted, e.g. "17 Oct"
  match: string; // "Man City v Arsenal"
  score: string; // "2-1"
  predicted: string; // "Home", "Draw" or "Away"
  actual: string;
  probability: number | null; // chance the model gave the actual result, 0 to 1
  correct: boolean | null;
  backfilled: boolean; // predicted after the match
};

type Props = {
  slots: (ResultBar | null)[]; // one entry per shared match, oldest first; null = no prediction
  modelKey: string;
  modelName: string;
};

// Keeps a very small chance visible as a bar instead of a hairline.
const MIN_BAR_PERCENT = 6;

// Longest stagger wait, so a long record still finishes quickly.
const MAX_STAGGER_STEPS = 15;
const STAGGER_MS = 20;

function wholePercent(probability: number | null): string {
  return probability === null ? "unavailable" : `${Math.round(probability * 100)}%`;
}

function verdict(correct: boolean | null): string {
  return correct === true ? "Correct pick" : correct === false ? "Missed" : "Correctness unavailable";
}

// Screen-reader text for one bar: the same facts the tooltip shows.
function describe(bar: ResultBar): string {
  return `${bar.date}: ${bar.match}, ${bar.score}. Predicted ${bar.predicted}, actual ${bar.actual}. Chance given to the actual result: ${wholePercent(bar.probability)}. ${verdict(bar.correct)}.${bar.backfilled ? " Backfilled: predicted after the match." : ""}`;
}

// True below the sm breakpoint. The oldest slots are hidden with CSS, but the
// keyboard has to know which bars can be reached. Starts false so the first
// render matches the server, then updates.
function useSmallScreen(): boolean {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setSmall(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return small;
}

export default function ModelResultStrip({ slots, modelKey, modelName }: Props) {
  const [activeSlot, setActiveSlot] = useState<number | null>(null); // bar showing the tooltip
  const [rovingSlot, setRovingSlot] = useState<number | null>(null); // bar that Tab lands on
  const container = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<number, HTMLButtonElement>());
  const colour = modelColour(modelKey).line;
  const small = useSmallScreen();

  const total = slots.length;
  // Oldest slots are dropped: beyond 60 on wide screens, beyond 30 below sm.
  const wideStart = Math.max(total - STRIP_WIDE_SLOTS, 0);
  const smallStart = Math.max(total - STRIP_SMALL_SLOTS, 0);
  const drawnFrom = small ? smallStart : wideStart;
  // Slots that hold a bar and are drawn right now, in order.
  const barSlots = slots.flatMap((bar, slot) => (bar && slot >= drawnFrom ? [slot] : []));
  // Position of each drawn bar, used for the reveal stagger.
  const barOrder = new Map(barSlots.map((slot, index) => [slot, index]));
  // One Tab stop: the last bar used, or the first drawn bar.
  const roving = rovingSlot !== null && barSlots.includes(rovingSlot) ? rovingSlot : barSlots[0] ?? null;

  // A tap or click outside the strip closes the tooltip, and so does Escape.
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setActiveSlot(null);
    };
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveSlot(null);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", close);
    };
  }, []);

  if (total === 0) return null;

  const activeBar = activeSlot === null ? null : slots[activeSlot] ?? null;

  const moveTo = (slot: number) => {
    setRovingSlot(slot);
    setActiveSlot(slot);
    buttonRefs.current.get(slot)?.focus();
  };

  // Arrow keys walk the bars, Home and End jump to the ends, Escape closes.
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setActiveSlot(null);
      return;
    }
    if (barSlots.length === 0) return;
    const focused = barSlots.indexOf(activeSlot ?? -1);
    const from = focused === -1 ? Math.max(barSlots.indexOf(roving ?? -1), 0) : focused;
    let next = from;
    if (event.key === "ArrowRight") next = Math.min(from + 1, barSlots.length - 1);
    else if (event.key === "ArrowLeft") next = Math.max(from - 1, 0);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = barSlots.length - 1;
    else return;
    event.preventDefault();
    moveTo(barSlots[next]);
  };

  return (
    <div
      ref={container}
      role="group"
      aria-label={`${modelName}: one bar per match, oldest on the left`}
      className="relative mt-4"
      onKeyDown={onKeyDown}
    >
      <p className="sr-only">
        Use the left and right arrow keys to move between bars, Home and End for the first and last.
      </p>
      {/* Flex rather than grid: hiding the oldest slots lets the remaining
          ones grow to fill the width and stay aligned to the right. */}
      <div className="flex h-20 items-stretch justify-end gap-px sm:h-24">
        {slots.map((bar, slot) => {
          const hidden = slot < wideStart ? "hidden" : slot < smallStart ? "max-[639px]:hidden" : "";
          if (!bar) {
            return (
              <div
                key={`empty-${slot}`}
                aria-hidden="true"
                className={`relative min-w-0 flex-1 rounded-t-sm bg-border/50 ${hidden}`}
              />
            );
          }

          const height = bar.probability === null ? MIN_BAR_PERCENT : Math.max(bar.probability * 100, MIN_BAR_PERCENT);
          const unavailable = bar.probability === null || bar.correct === null;
          // Colour is never the only signal: solid fill is a correct pick,
          // an outline is a miss, and a dashed outline means data is missing.
          const barStyle = unavailable
            ? { height: `${height}%`, border: `1.5px dashed ${colour}` }
            : bar.correct === true
              ? { height: `${height}%`, background: colour }
              : { height: `${height}%`, border: `1.5px solid ${colour}` };
          // While one bar is active the others step back, the same way the
          // line charts fade the models that are not selected.
          const dimmed = activeSlot !== null && activeSlot !== slot;

          return (
            <div key={bar.key} className={`relative min-w-0 flex-1 ${hidden}`}>
              {/* Faint full-height track behind every slot. */}
              <span aria-hidden="true" className="absolute inset-0 rounded-t-sm bg-border/50" />
              {/* Line under the slot: this prediction was backfilled. */}
              {bar.backfilled && <span aria-hidden="true" className="absolute inset-x-0 -bottom-1.5 h-[3px] bg-muted" />}
              <button
                type="button"
                aria-label={describe(bar)}
                // Roving tabindex: only one bar is in the Tab order.
                tabIndex={slot === roving ? 0 : -1}
                ref={(node) => {
                  if (node) buttonRefs.current.set(slot, node);
                  else buttonRefs.current.delete(slot);
                }}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setActiveSlot(slot);
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType === "mouse") setActiveSlot((current) => (current === slot ? null : current));
                }}
                onFocus={() => {
                  setActiveSlot(slot);
                  setRovingSlot(slot);
                }}
                onBlur={() => setActiveSlot((current) => (current === slot ? null : current))}
                onClick={() => {
                  setActiveSlot(slot);
                  setRovingSlot(slot);
                }}
                className="absolute inset-0 cursor-pointer rounded-t-sm focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-1"
              >
                <span
                  aria-hidden="true"
                  className={`epl-result-bar absolute inset-x-0 bottom-0 rounded-t-sm transition-opacity duration-200 motion-reduce:transition-none ${dimmed ? "opacity-60" : ""}`}
                  style={{
                    ...barStyle,
                    // Oldest drawn bars start first; the wait is capped.
                    animationDelay: `${Math.min(barOrder.get(slot) ?? 0, MAX_STAGGER_STEPS) * STAGGER_MS}ms`,
                  }}
                />
              </button>
            </div>
          );
        })}
      </div>

      {activeBar && (
        <div className="epl-popover-enter epl-popover-enter--bottom pointer-events-none absolute bottom-full left-0 z-10 mb-2 w-full max-w-[22rem] rounded-button border border-edge bg-white p-3 shadow-sm">
          <p className="text-sm font-semibold">{activeBar.match}</p>
          <p className="text-xs text-muted">
            {activeBar.date} · {activeBar.score}
          </p>
          <p className="mt-1 text-xs text-muted">
            Predicted {activeBar.predicted} · Actual {activeBar.actual}
          </p>
          <p className="text-xs text-muted">
            Chance given to the actual result: {wholePercent(activeBar.probability)}
          </p>
          {activeBar.backfilled && <p className="text-xs font-semibold">Backfilled: predicted after the match</p>}
          <p className="mt-1 text-xs font-semibold">
            {activeBar.correct === true ? "✓ " : activeBar.correct === false ? "✕ " : ""}
            {verdict(activeBar.correct)}
          </p>
        </div>
      )}

      {/* Only the line for the current screen width is displayed, and a hidden
          line is not read by screen readers either. */}
      {total > STRIP_WIDE_SLOTS && (
        <p className="mt-2 text-xs text-muted max-[639px]:hidden">
          Showing the newest {STRIP_WIDE_SLOTS} of {total} matches.
        </p>
      )}
      {total > STRIP_SMALL_SLOTS && (
        <p className="mt-2 text-xs text-muted sm:hidden">
          Showing the newest {STRIP_SMALL_SLOTS} of {total} matches.
        </p>
      )}
    </div>
  );
}
