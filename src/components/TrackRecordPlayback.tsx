"use client";

import { useEffect, useMemo } from "react";
import Card from "@/components/Card";
import CorrectPicksChart from "@/components/CorrectPicksChart";
import ModelWinRateChips from "@/components/ModelWinRateChips";
import PlaybackControls from "@/components/PlaybackControls";
import { createPlaybackTimeline } from "@/components/PlaybackTimeline";
import TrackRecordChart from "@/components/TrackRecordChart";
import { toggleSelectedModel, useSelectedModel } from "@/lib/modelSelection";
import { correctPicksSeries, orderedFixtures, trackRecordSeries } from "@/lib/trackRecord";
import type { TrackRecord } from "@/lib/types";

// `rows` is live plus backfilled (correct picks graph); `liveRows` is live only (log loss graph).
export default function TrackRecordPlayback({ rows, liveRows }: { rows: TrackRecord[]; liveRows: TrackRecord[] }) {
  const dates = useMemo(() => orderedFixtures(rows).map((row) => row.fixture_date as string), [rows]);
  const timeline = useMemo(() => createPlaybackTimeline(dates), [dates]);
  const correctSeries = useMemo(() => correctPicksSeries(rows), [rows]);
  const lossSeries = useMemo(() => trackRecordSeries(liveRows), [liveRows]);
  const hasPlayback = rows.filter((row) => row.fixture_date !== null).length >= 3;
  // Shared with the fixed side cards, which are drawn by app/layout.tsx.
  const selectedModel = useSelectedModel();
  const toggleModel = toggleSelectedModel;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    timeline.setReducedMotion(media.matches);
    const update = () => timeline.setReducedMotion(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [timeline]);

  return (
    <>
      <Card className="epl-rise mt-8" variant="white">
        <h2 className="font-heading text-2xl font-semibold">Correct picks over time</h2>
        <div className="mt-4"><ModelWinRateChips rows={rows} timeline={timeline} selectedModel={selectedModel} onToggleModel={toggleModel} /></div>
        {hasPlayback && (
          <PlaybackControls timeline={timeline} />
        )}
        <div className="mt-8"><CorrectPicksChart rows={rows} series={correctSeries} timeline={timeline} selectedModel={selectedModel} onToggleModel={toggleModel} /></div>
        <p className="mt-3 text-sm text-muted">Each model line counts only its own scored matches, live and backfilled; hollow points are backfilled. Higher means more correct picks, and the dashed line is the one-in-three guessing benchmark.</p>
      </Card>

      <Card className="mt-8" variant="white">
        <h2 className="font-heading text-2xl font-semibold">Log loss over time</h2>
        <p className="mt-2 text-sm text-muted">Live predictions only.</p>
        <div className="mt-4"><ModelWinRateChips rows={liveRows} selectedModel={selectedModel} onToggleModel={toggleModel} /></div>
        <div className="mt-4"><TrackRecordChart series={lossSeries} selectedModel={selectedModel} onToggleModel={toggleModel} /></div>
      </Card>
    </>
  );
}
