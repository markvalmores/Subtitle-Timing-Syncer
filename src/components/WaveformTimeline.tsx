import React, { useRef } from 'react';
import { SubtitleBlock } from '../types';
import { msToTimeStr } from '../utils';

interface WaveformTimelineProps {
  subtitles: SubtitleBlock[];
  currentTimeMs: number;
  totalDurationMs: number;
  onSeek: (ms: number) => void;
  activeSubtitleId: number | null;
}

export function WaveformTimeline({
  subtitles,
  currentTimeMs,
  totalDurationMs,
  onSeek,
  activeSubtitleId
}: WaveformTimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || totalDurationMs <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = clickX / rect.width;
    const targetMs = Math.floor(percentage * totalDurationMs);
    onSeek(targetMs);
  };

  const activePercentage = totalDurationMs > 0 ? (currentTimeMs / totalDurationMs) * 100 : 0;

  return (
    <div id="timeline-container" className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 shadow-sm select-none">
      <div className="flex justify-between text-xs text-neutral-400 mb-2">
        <span className="font-mono">{msToTimeStr(currentTimeMs)}</span>
        <span className="font-medium text-neutral-300">Subtitle Density & Timeline</span>
        <span className="font-mono">{msToTimeStr(totalDurationMs)}</span>
      </div>

      {/* Interactive Track */}
      <div
        ref={containerRef}
        onClick={handleTimelineClick}
        className="relative h-12 bg-neutral-950 rounded-lg cursor-pointer border border-neutral-800 overflow-hidden group"
      >
        {/* Subtle grid lines */}
        <div className="absolute inset-0 flex justify-between pointer-events-none opacity-10">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="h-full w-px bg-white" />
          ))}
        </div>

        {/* Subtitle Blocks */}
        {totalDurationMs > 0 && subtitles.map((sub) => {
          const startPercent = (sub.start / totalDurationMs) * 100;
          const endPercent = (sub.end / totalDurationMs) * 100;
          const widthPercent = Math.max(0.5, endPercent - startPercent);
          const isActive = activeSubtitleId === sub.id;

          return (
            <div
              key={sub.id}
              className={`absolute top-2 bottom-2 rounded-sm transition-all ${
                isActive
                  ? 'bg-amber-500 border border-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.5)] z-10'
                  : 'bg-neutral-700 hover:bg-neutral-500 border border-neutral-600'
              }`}
              style={{
                left: `${startPercent}%`,
                width: `${widthPercent}%`,
              }}
              title={`[Sub ${sub.id}] ${msToTimeStr(sub.start)} - ${msToTimeStr(sub.end)}\n"${sub.text.slice(0, 30)}..."`}
              onClick={(e) => {
                e.stopPropagation();
                onSeek(sub.start);
              }}
            />
          );
        })}

        {/* Current Playback Marker (Red vertical line + overlay) */}
        <div
          className="absolute top-0 bottom-0 w-1 bg-red-500 shadow-[0_0_10px_#ef4444] pointer-events-none z-20 transition-all duration-75"
          style={{ left: `${activePercentage}%` }}
        />
        <div
          className="absolute top-0 bottom-0 bg-red-500/10 pointer-events-none transition-all duration-75"
          style={{ width: `${activePercentage}%`, left: 0 }}
        />
      </div>
      
      <p className="text-[10px] text-neutral-500 mt-2 text-center">
        Click anywhere on the timeline to seek. Yellow blocks indicate active subtitles. Hover blocks for preview.
      </p>
    </div>
  );
}
