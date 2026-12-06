"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { toggleSelectedModel, useSelectedModel } from "@/lib/modelSelection";
import { modelColour } from "@/lib/trackRecord";

export type ModelStackItem = {
  modelKey: string;
  name: string;
  href: string;
  line: string;
};

type ModelStackProps = {
  models: ModelStackItem[];
  includesBackfill: boolean;
};

export default function ModelStack({ models, includesBackfill }: ModelStackProps) {
  const pathname = usePathname();
  // On the track record the cards single out a model on the charts instead of
  // navigating. Everywhere else they stay plain links.
  const selecting = pathname === "/track-record";
  const selectedModel = useSelectedModel();
  if (pathname === "/") return null;

  return (
    <nav
      className="model-stack fixed left-4 top-1/2 z-20 hidden w-64 -translate-y-1/2 pointer-events-none 2xl:block print:hidden [@media(max-height:640px)]:hidden"
      aria-label={includesBackfill ? "Models and record including backfilled predictions" : "Models and live record"}
    >
      <p className="model-stack__label pointer-events-auto">Models · by win rate so far</p>
      <div className="model-stack__cards epl-rise flex flex-col gap-2">
        {models.map((model) => {
          const colour = modelColour(model.modelKey);
          const isCurrent = pathname === model.href;
          const isSelected = selecting && selectedModel === model.modelKey;
          // Name, colour dot and record: the same on both kinds of card.
          const face = (
            <>
              <span className="model-stack-card__title-row">
                <span
                  className={`model-stack-card__icon ${colour.tint}`}
                  aria-hidden="true"
                >
                  <span
                    className="model-stack-card__dot"
                    style={{ background: colour.line }}
                  />
                </span>
                <span className={`font-heading text-base font-semibold ${colour.text}`}>
                  {model.name}
                </span>
              </span>
              <span className="model-stack-card__record font-tabular">{model.line}</span>
            </>
          );

          // Other pages: the whole card is one link, as before.
          if (!selecting) {
            return (
              <Link
                key={model.modelKey}
                href={model.href}
                aria-current={isCurrent ? "page" : undefined}
                 aria-label={`${model.name}: ${model.line}. ${includesBackfill ? "Includes backfilled predictions made after the match. " : ""}${isCurrent ? "Current page" : "Open predictions"}`}
                style={{ "--model-line": colour.line } as CSSProperties}
                className={`model-stack-card${isCurrent ? " model-stack-card--current" : ""}`}
              >
                <span className={`model-stack-card__face ${colour.tint}`}>
                  {face}
                  {isCurrent && <span className="model-stack-card__open">You are here</span>}
                </span>
              </Link>
            );
          }

          // Track record: a button selects or clears the model. The model pages
          // are reached from the tabs at the top.
          return (
            <div
              key={model.modelKey}
              style={{ "--model-line": colour.line } as CSSProperties}
              className={`model-stack-card${isSelected ? " model-stack-card--selected" : ""}`}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleSelectedModel(model.modelKey)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    toggleSelectedModel("");
                  }
                }}
                className={`model-stack-card__face model-stack-card__select ${colour.tint}`}
              >
                {face}
                <span className="model-stack-card__open">
                  {isSelected ? "Selected on the chart" : "Select to highlight on the chart"}
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <p className="model-stack__note">
        {includesBackfill ? "Includes backfilled predictions made after the match. Small samples swing a lot." : "Small samples swing a lot."}
      </p>
    </nav>
  );
}
