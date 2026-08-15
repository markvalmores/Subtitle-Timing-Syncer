import React, { useEffect, useState } from 'react';
import { SubtitleBlock } from '../types';
import { msToTimeStr } from '../utils';
import { Play, Pause, RotateCcw, Check, Sparkles } from 'lucide-react';

interface TapSyncPanelProps {
  subtitles: SubtitleBlock[];
  currentTimeMs: number;
  onUpdateSubtitles: (updated: SubtitleBlock[]) => void;
  isPlaying: boolean;
  onPlayPause: () => void;
  onSeek: (ms: number) => void;
}

export function TapSyncPanel({
  subtitles,
  currentTimeMs,
  onUpdateSubtitles,
  isPlaying,
  onPlayPause,
  onSeek
}: TapSyncPanelProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);

  // Keyboard shortcut for spacebar tapping
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        // Only trigger if we are not focused on an input or textarea
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
        
        e.preventDefault(); // Prevent page scroll
        handleTap();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [subtitles, currentIndex, currentTimeMs, autoAdvance]);

  const handleTap = () => {
    if (currentIndex >= subtitles.length) return;

    const updated = [...subtitles];
    const currentSub = updated[currentIndex];

    // Set the start of current subtitle to current video playback time
    currentSub.start = currentTimeMs;

    // Set the end of the previous subtitle to current time if it's currently unset or overlapping
    if (currentIndex > 0) {
      const prevSub = updated[currentIndex - 1];
      prevSub.end = currentTimeMs;
    }

    // Give a default end time of +3 seconds for the current one, in case it's the last one
    currentSub.end = currentTimeMs + 3000;

    onUpdateSubtitles(updated);

    if (autoAdvance && currentIndex < subtitles.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleSetEndOnly = () => {
    if (currentIndex >= subtitles.length) return;
    const updated = [...subtitles];
    updated[currentIndex].end = currentTimeMs;
    onUpdateSubtitles(updated);
  };

  const handleResetTimings = () => {
    if (!window.confirm("Are you sure you want to clear all timestamps and reset them to 00:00?")) return;
    const updated = subtitles.map((sub) => ({
      ...sub,
      start: 0,
      end: 0
    }));
    onUpdateSubtitles(updated);
    setCurrentIndex(0);
    onSeek(0);
  };

  const previousSub = currentIndex > 0 ? subtitles[currentIndex - 1] : null;
  const currentSub = currentIndex < subtitles.length ? subtitles[currentIndex] : null;
  const nextSub = currentIndex < subtitles.length - 1 ? subtitles[currentIndex + 1] : null;

  return (
    <div id="tap-sync-panel" className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 shadow-sm space-y-5">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-neutral-200 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Rhythm Tap-to-Sync Engine
          </h3>
          <p className="text-xs text-neutral-400">Sync lines in real-time as the song plays!</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleResetTimings}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 transition-colors"
            title="Reset all subtitle timings to 0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Guide Cards */}
      <div className="space-y-3">
        {/* Previous Subtitle */}
        <div className="bg-neutral-950/40 border border-neutral-800/50 rounded-lg p-3 opacity-40 scale-95 transition-all">
          <span className="text-[10px] uppercase font-mono text-neutral-500">Previous Line (Synced)</span>
          <p className="text-xs text-neutral-300 font-medium truncate mt-0.5">
            {previousSub ? `[#${previousSub.id}] ${previousSub.text}` : "(None)"}
          </p>
          {previousSub && (
            <span className="text-[10px] font-mono text-neutral-500 block mt-0.5">
              {msToTimeStr(previousSub.start)} --&gt; {msToTimeStr(previousSub.end)}
            </span>
          )}
        </div>

        {/* Current Active Subtitle to Sync */}
        <div className="bg-neutral-950 border-2 border-amber-500/40 rounded-xl p-4 shadow-lg scale-100 transition-all relative overflow-hidden">
          <div className="absolute right-3 top-3 px-2 py-0.5 bg-amber-500/10 text-amber-500 rounded-full text-[10px] font-mono font-semibold">
            Line {currentIndex + 1} of {subtitles.length}
          </div>
          <span className="text-[10px] uppercase font-mono font-semibold text-amber-500">Sync Target</span>
          <p className="text-lg text-white font-bold leading-relaxed tracking-wide mt-2 min-h-[3rem] line-clamp-2">
            {currentSub ? currentSub.text : "🎉 All lines successfully synced!"}
          </p>
          {currentSub && (
            <div className="flex justify-between items-center mt-3 pt-3 border-t border-neutral-800/60">
              <span className="text-xs font-mono text-neutral-400">
                Current Time: <strong className="text-neutral-200">{msToTimeStr(currentTimeMs)}</strong>
              </span>
              <span className="text-xs font-mono text-neutral-400">
                Assigned Start: <strong className="text-amber-400">{currentSub.start > 0 ? msToTimeStr(currentSub.start) : "Not Set"}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Next Subtitle */}
        <div className="bg-neutral-950/40 border border-neutral-800/50 rounded-lg p-3 opacity-60 scale-95 transition-all">
          <span className="text-[10px] uppercase font-mono text-neutral-500">Upcoming Line</span>
          <p className="text-xs text-neutral-300 font-medium truncate mt-0.5">
            {nextSub ? `[#${nextSub.id}] ${nextSub.text}` : "(End of file)"}
          </p>
        </div>
      </div>

      {/* Sync Buttons */}
      <div className="flex flex-col gap-3">
        {currentSub ? (
          <button
            onClick={handleTap}
            className={`w-full py-5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all ${
              isPlaying
                ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950 shadow-[0_4px_20px_rgba(245,158,11,0.35)] scale-[1.02] active:scale-95'
                : 'bg-neutral-800 text-neutral-400 cursor-not-allowed opacity-75'
            }`}
            disabled={!isPlaying}
          >
            <span className="text-base font-bold uppercase tracking-widest flex items-center gap-2">
              <Check className="w-5 h-5 stroke-[3]" />
              Tap to Sync Start
            </span>
            <span className="text-xs opacity-75 font-medium">
              {isPlaying ? "Or press SPACEBAR on keyboard" : "▶ Play the video first to start syncing!"}
            </span>
          </button>
        ) : (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-center">
            <p className="text-emerald-400 text-sm font-semibold">Perfect! You have synced all subtitles.</p>
            <button
              onClick={() => setCurrentIndex(0)}
              className="mt-3 text-xs bg-emerald-500 text-neutral-950 px-4 py-2 rounded-lg font-bold hover:bg-emerald-400 transition-colors"
            >
              Restart from Line 1
            </button>
          </div>
        )}

        {currentSub && (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleSetEndOnly}
              className="py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-all active:scale-95"
              title="Sets end of current line to current playback time without advancing"
            >
              Set End Only
            </button>
            <button
              onClick={onPlayPause}
              className="py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 flex items-center justify-center gap-1.5 transition-all active:scale-95"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? "Pause Video" : "Resume Video"}
            </button>
          </div>
        )}
      </div>

      {/* Row Selection List */}
      {currentSub && (
        <div className="space-y-2">
          <label className="text-[10px] uppercase font-mono font-semibold text-neutral-400 block">Select Target Line Manual</label>
          <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-thin">
            {subtitles.map((sub, idx) => {
              const isCurrent = idx === currentIndex;
              const isSynced = sub.start > 0;
              return (
                <button
                  key={sub.id}
                  onClick={() => {
                    setCurrentIndex(idx);
                    if (sub.start > 0) onSeek(sub.start);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono shrink-0 transition-all ${
                    isCurrent
                      ? 'bg-amber-500 text-neutral-950 font-bold scale-105'
                      : isSynced
                      ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-750'
                      : 'bg-neutral-950 text-neutral-600 border border-neutral-900'
                  }`}
                >
                  {sub.id}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] text-neutral-500 px-1 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
                className="rounded border-neutral-800 bg-neutral-950 text-amber-500 focus:ring-amber-500"
              />
              Auto-advance to next line after tap
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
