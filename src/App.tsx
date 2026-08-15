import React, { useEffect, useState, useRef } from 'react';
import { SubtitleBlock, AppView } from './types';
import { parseSRT, formatSRT, msToTimeStr } from './utils';
import { WaveformTimeline } from './components/WaveformTimeline';
import { TapSyncPanel } from './components/TapSyncPanel';
import {
  Play,
  Pause,
  Save,
  RotateCcw,
  Sparkles,
  Search,
  Plus,
  Trash2,
  Clock,
  Edit2,
  Check,
  FileText,
  Video,
  Download,
  Copy,
  Upload,
  Sliders,
  Type,
  Maximize2,
  Settings,
  HelpCircle,
  Eye,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [subtitles, setSubtitles] = useState<SubtitleBlock[]>([]);
  const [currentTime, setCurrentTime] = useState(0); // in seconds
  const [totalDuration, setTotalDuration] = useState(286); // in seconds
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeView, setActiveView] = useState<AppView>('edit');
  const [activeSubtitle, setActiveSubtitle] = useState<SubtitleBlock | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [offsetAmount, setOffsetAmount] = useState('0.5'); // in seconds

  // Video local state
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Subtitle Hard-Burn Styling state (Anime Fansub Style)
  const [subColor, setSubColor] = useState('#FFE600'); // Classic Anime Yellow
  const [subSize, setSubSize] = useState(26); // Size in px
  const [subOutlineWidth, setSubOutlineWidth] = useState(2.5); // Outline stroke size
  const [subOutlineColor, setSubOutlineColor] = useState('#000000');
  const [subFont, setSubFont] = useState('Trebuchet MS'); // Thick clear display font
  const [subOffsetBottom, setSubOffsetBottom] = useState(45); // Margin from bottom of video
  const [subStylePreset, setSubStylePreset] = useState<'anime' | 'retro' | 'streamer' | 'plain'>('anime');

  // Editing individual subtitle state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');

  // AI Prompting state
  const [aiInstruction, setAiInstruction] = useState('Translate to English translation but keep it humorous');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Raw text editor state
  const [rawSrtText, setRawSrtText] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);

  // Load Subtitles on Mount from Server
  useEffect(() => {
    fetchSubtitles();
  }, []);

  const fetchSubtitles = async () => {
    try {
      const res = await fetch('/api/subtitles');
      if (res.ok) {
        const data = await res.json();
        const parsed = parseSRT(data.srt);
        setSubtitles(parsed);
        setRawSrtText(data.srt);
      }
    } catch (err) {
      console.error('Failed to fetch subtitles:', err);
    }
  };

  // Calculate active subtitle based on currentTime
  useEffect(() => {
    const curMs = currentTime * 1000;
    const active = subtitles.find(sub => curMs >= sub.start && curMs <= sub.end);
    setActiveSubtitle(active || null);
  }, [currentTime, subtitles]);

  // Handle local video selection
  const handleVideoUpload = (file: File) => {
    if (videoSrc) {
      URL.revokeObjectURL(videoSrc);
    }
    const url = URL.createObjectURL(file);
    setVideoSrc(url);
    setVideoName(file.name);
    showToast(`Video loaded: ${file.name}`, 'success');
  };

  // Drag & Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith('video/')) {
        handleVideoUpload(file);
      } else {
        showToast('Please upload a valid MP4 or video file.', 'error');
      }
    }
  };

  // Native HTML5 Video Events
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleDurationChange = () => {
    if (videoRef.current && videoRef.current.duration) {
      setTotalDuration(videoRef.current.duration);
    }
  };

  const handlePlay = () => setIsPlaying(true);
  const handlePause = () => setIsPlaying(false);

  // Play / Pause toggle
  const togglePlayPause = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(err => {
        showToast('Click player to interact or choose a video file first.', 'error');
      });
    }
  };

  // Seek video
  const seekToMs = (ms: number) => {
    if (videoRef.current) {
      const seconds = ms / 1000;
      videoRef.current.currentTime = seconds;
      setCurrentTime(seconds);
    }
  };

  // Handle saving to disk on the Server
  const saveSubtitlesToServer = async (currentSubs: SubtitleBlock[] = subtitles) => {
    const srtFormatted = formatSRT(currentSubs);
    try {
      const res = await fetch('/api/subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ srt: srtFormatted })
      });
      if (res.ok) {
        setRawSrtText(srtFormatted);
        showToast('Subtitles successfully saved on the server!', 'success');
      } else {
        showToast('Failed to save subtitles on server', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error connecting to server', 'error');
    }
  };

  // Global timing shift (Offset)
  const shiftTimings = (direction: 'forward' | 'backward') => {
    const amount = parseFloat(offsetAmount) * 1000;
    if (isNaN(amount) || amount <= 0) return;

    const modifier = direction === 'forward' ? amount : -amount;
    const updated = subtitles.map(sub => ({
      ...sub,
      start: Math.max(0, sub.start + modifier),
      end: Math.max(0, sub.end + modifier)
    }));

    setSubtitles(updated);
    saveSubtitlesToServer(updated);
  };

  // Delete single subtitle
  const deleteSubtitle = (id: number) => {
    const updated = subtitles.filter(sub => sub.id !== id).map((sub, idx) => ({
      ...sub,
      id: idx + 1
    }));
    setSubtitles(updated);
    saveSubtitlesToServer(updated);
  };

  // Add new subtitle
  const addSubtitle = () => {
    const curMs = currentTime * 1000;
    const newSub: SubtitleBlock = {
      id: subtitles.length + 1,
      start: curMs,
      end: curMs + 3000,
      text: 'New Anime Subtitle Line'
    };
    const updated = [...subtitles, newSub].sort((a, b) => a.start - b.start).map((sub, idx) => ({
      ...sub,
      id: idx + 1
    }));
    setSubtitles(updated);
    saveSubtitlesToServer(updated);
  };

  // Start inline editing of subtitle
  const startEditing = (sub: SubtitleBlock) => {
    setEditingId(sub.id);
    setEditText(sub.text);
    setEditStart(msToTimeStr(sub.start));
    setEditEnd(msToTimeStr(sub.end));
  };

  // Save inline edit
  const saveInlineEdit = (id: number) => {
    const parseTimeToMs = (timeStr: string) => {
      const parts = timeStr.trim().replace('.', ',').split(':');
      if (parts.length < 3) return 0;
      const hours = parseInt(parts[0], 10) || 0;
      const minutes = parseInt(parts[1], 10) || 0;
      const secParts = parts[2].split(',');
      const seconds = parseInt(secParts[0], 10) || 0;
      const ms = parseInt(secParts[1], 10) || 0;
      return hours * 3600000 + minutes * 60000 + seconds * 1000 + ms;
    };

    const updated = subtitles.map(sub => {
      if (sub.id === id) {
        return {
          ...sub,
          text: editText,
          start: parseTimeToMs(editStart),
          end: parseTimeToMs(editEnd)
        };
      }
      return sub;
    });

    setSubtitles(updated);
    saveSubtitlesToServer(updated);
    setEditingId(null);
  };

  // Gemini AI Subtitle Polisher / Translator
  const runAiPolish = async (id: number, textToPolish: string) => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/gemini/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToPolish,
          instruction: aiInstruction
        })
      });
      if (res.ok) {
        const data = await res.json();
        const updated = subtitles.map(sub => {
          if (sub.id === id) {
            return { ...sub, text: data.polishedText };
          }
          return sub;
        });
        setSubtitles(updated);
        saveSubtitlesToServer(updated);
        showToast(`AI successfully polished line #${id}!`, 'success');
      } else {
        const errorData = await res.json();
        setAiError(errorData.error || 'AI request failed');
      }
    } catch (err: any) {
      setAiError(err.message || 'Error reaching server');
    } finally {
      setAiLoading(false);
    }
  };

  // Raw SRT loading / parsing
  const handleLoadRawText = () => {
    try {
      const parsed = parseSRT(rawSrtText);
      setSubtitles(parsed);
      saveSubtitlesToServer(parsed);
      showToast('Loaded subtitles from raw text field!', 'success');
    } catch (err) {
      showToast('Error parsing raw SRT text', 'error');
    }
  };

  // Export & Download SRT file
  const downloadSrtFile = () => {
    const content = formatSRT(subtitles);
    const blob = new Blob([content], { type: 'text/srt;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'BTSFire_synced.srt');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Downloaded SRT file successfully!', 'success');
  };

  const copyToClipboard = () => {
    const content = formatSRT(subtitles);
    navigator.clipboard.writeText(content);
    showToast('SRT content copied to clipboard!', 'success');
  };

  // Subtitle custom CSS styling calculations for Anime "Hard-burn" style
  const getSubTextStyle = () => {
    // Generate circular black stroke coordinates to avoid gaps
    const shadows = [];
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const angle = (i * 2 * Math.PI) / steps;
      const x = (subOutlineWidth * Math.cos(angle)).toFixed(1);
      const y = (subOutlineWidth * Math.sin(angle)).toFixed(1);
      shadows.push(`${x}px ${y}px 0px ${subOutlineColor}`);
    }
    // Drop shadow
    shadows.push(`0px ${subOutlineWidth + 1}px 4px rgba(0,0,0,0.9)`);

    return {
      color: subColor,
      fontSize: `${subSize}px`,
      fontFamily: subFont,
      textShadow: shadows.join(', '),
      lineHeight: '1.25'
    };
  };

  // Preset styler loaders
  const loadPreset = (preset: 'anime' | 'retro' | 'streamer' | 'plain') => {
    setSubStylePreset(preset);
    if (preset === 'anime') {
      setSubColor('#FFE600');
      setSubOutlineColor('#000000');
      setSubOutlineWidth(2.5);
      setSubFont('Impact, sans-serif');
    } else if (preset === 'retro') {
      setSubColor('#FFFFFF');
      setSubOutlineColor('#000000');
      setSubOutlineWidth(1.5);
      setSubFont('Trebuchet MS, sans-serif');
    } else if (preset === 'streamer') {
      setSubColor('#FFFFFF');
      setSubOutlineColor('transparent');
      setSubOutlineWidth(0);
      setSubFont('Arial, sans-serif');
    } else {
      setSubColor('#00FFFF');
      setSubOutlineColor('#000000');
      setSubOutlineWidth(2.0);
      setSubFont('Courier New, monospace');
    }
  };

  // Simple Toast UI Implementation
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const filteredSubtitles = subtitles.filter(sub =>
    sub.text.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div id="main-app" className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans select-none">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-4 left-1/2 -translate-x-1/2 px-4 py-3 rounded-xl shadow-lg z-50 flex items-center gap-2 border text-sm font-semibold ${
              toast.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            <Check className="w-4 h-4" />
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navbar Header */}
      <header className="border-b border-neutral-900 bg-neutral-950/80 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 rounded-xl border border-amber-500/20 text-amber-500">
            <Video className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
              Anime Subtitle Burner &amp; Syncer
              <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider">
                Local MP4 Edition
              </span>
            </h1>
            <p className="text-xs text-neutral-400">Hard-burn anime style subtitles directly onto local MP4 tracks instantly</p>
          </div>
        </div>

        {/* Global Toolbar */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={downloadSrtFile}
            className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-850 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-neutral-800"
          >
            <Download className="w-3.5 h-3.5" />
            Download SRT
          </button>
          <button
            onClick={copyToClipboard}
            className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-850 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-neutral-800"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy
          </button>
          <button
            onClick={() => saveSubtitlesToServer()}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-lg shadow-amber-500/10"
          >
            <Save className="w-3.5 h-3.5" />
            Save to Server
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Player & Video Timing Controls (6 Cols) */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          
          {/* HTML5 Video Player Area */}
          <div
            id="player-wrapper"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative aspect-video rounded-2xl overflow-hidden border bg-neutral-950 flex flex-col items-center justify-center transition-all ${
              isDragging
                ? 'border-amber-500 bg-amber-500/5 ring-4 ring-amber-500/15'
                : 'border-neutral-800'
            }`}
          >
            {videoSrc ? (
              <div className="relative w-full h-full group">
                <video
                  ref={videoRef}
                  src={videoSrc}
                  onTimeUpdate={handleTimeUpdate}
                  onDurationChange={handleDurationChange}
                  onPlay={handlePlay}
                  onPause={handlePause}
                  onClick={togglePlayPause}
                  className="w-full h-full object-contain cursor-pointer"
                />

                {/* Styled Subtitles Hard-Burn Overlay (Matches Anime Fansub layouts) */}
                {activeSubtitle && (
                  <div
                    className="absolute left-4 right-4 text-center pointer-events-none select-none z-10 font-bold"
                    style={{ bottom: `${subOffsetBottom}px` }}
                  >
                    <span
                      style={getSubTextStyle()}
                      className={`inline-block px-3 py-1 text-center font-extrabold select-none transition-all ${
                        subStylePreset === 'streamer' ? 'bg-black/70 rounded-md px-4 py-2' : ''
                      }`}
                    >
                      {activeSubtitle.text}
                    </span>
                  </div>
                )}

                {/* Drag-over indicator layer */}
                {isDragging && (
                  <div className="absolute inset-0 bg-neutral-950/80 backdrop-blur-xs flex items-center justify-center z-30">
                    <p className="text-sm font-bold text-amber-500 flex items-center gap-2">
                      <Upload className="w-5 h-5 animate-bounce" />
                      Drop new MP4 file to replace current video
                    </p>
                  </div>
                )}
              </div>
            ) : (
              /* Upload / Drag-and-Drop placeholder screen */
              <div className="p-8 text-center flex flex-col items-center justify-center gap-4 w-full h-full relative">
                <div className="p-4 bg-neutral-900 border border-neutral-800 rounded-full text-neutral-400 group-hover:text-amber-500 transition-colors">
                  <Video className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-200">Load Your BTSFire MP4 Video File</h3>
                  <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto">
                    Drag and drop your music video file directly here, or browse your local files.
                  </p>
                </div>
                <label className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-lg shadow-amber-500/5">
                  <Upload className="w-3.5 h-3.5 inline mr-1.5" />
                  Select MP4 File
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => {
                      const files = e.target.files;
                      if (files && files.length > 0) {
                        handleVideoUpload(files[0]);
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Active Subtitle Name Indicator & Player control bar */}
          {videoSrc && (
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] text-neutral-500 font-mono uppercase tracking-widest">Active Video File</p>
                <p className="text-xs font-bold text-neutral-300 truncate mt-0.5">{videoName}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={togglePlayPause}
                  className="px-3.5 py-1.5 bg-neutral-800 hover:bg-neutral-750 text-neutral-200 text-xs font-bold rounded-lg border border-neutral-700 transition-colors"
                >
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <label className="px-3.5 py-1.5 bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-neutral-200 text-xs font-semibold rounded-lg cursor-pointer transition-colors">
                  Swap File
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => {
                      const files = e.target.files;
                      if (files && files.length > 0) {
                        handleVideoUpload(files[0]);
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Subtitle Density Timeline Component */}
          <WaveformTimeline
            subtitles={subtitles}
            currentTimeMs={currentTime * 1000}
            totalDurationMs={totalDuration * 1000}
            onSeek={seekToMs}
            activeSubtitleId={activeSubtitle?.id || null}
          />

          {/* Anime Subtitle "Hard-Burn" CSS Customizer Panel */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
              <div>
                <h3 className="text-xs font-extrabold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                  <Type className="w-4 h-4 text-amber-500" />
                  Anime Hard-Burn Style Configuration
                </h3>
                <p className="text-[10px] text-neutral-500 mt-0.5">Customize real-time font, outline, sizes, and colors</p>
              </div>
              <Sliders className="w-4 h-4 text-neutral-500" />
            </div>

            {/* Presets selectors */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'anime', name: '🔥 Yellow Anime' },
                { id: 'retro', name: '📺 Retro Soft' },
                { id: 'streamer', name: '📦 Streamer' },
                { id: 'plain', name: '📟 Cyber Green' }
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p.id as any)}
                  className={`py-1.5 rounded-lg text-[10px] font-bold text-center border transition-all ${
                    subStylePreset === p.id
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-400'
                      : 'bg-neutral-950 border-neutral-850 hover:bg-neutral-850 text-neutral-400'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {/* Left Style Options */}
              <div className="space-y-3">
                {/* Font Selector */}
                <div>
                  <label className="text-[10px] text-neutral-400 font-bold uppercase block mb-1">Font Family</label>
                  <select
                    value={subFont}
                    onChange={(e) => setSubFont(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none"
                  >
                    <option value="Impact">Impact (Heavy Fansub)</option>
                    <option value="Trebuchet MS">Trebuchet MS (Clean Anime)</option>
                    <option value="Arial Black">Arial Black (Bold Blocky)</option>
                    <option value="Courier New">Courier New (Telemetry)</option>
                    <option value="Georgia">Georgia (Serif Narrative)</option>
                  </select>
                </div>

                {/* Subtitle Text Color */}
                <div>
                  <label className="text-[10px] text-neutral-400 font-bold uppercase block mb-1">Subtitles Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={subColor}
                      onChange={(e) => setSubColor(e.target.value)}
                      className="w-8 h-8 rounded border border-neutral-800 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={subColor}
                      onChange={(e) => setSubColor(e.target.value)}
                      className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-neutral-200 font-mono focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Right Style Options */}
              <div className="space-y-3">
                {/* Font Size slider */}
                <div>
                  <div className="flex justify-between text-[10px] text-neutral-400 font-bold uppercase mb-1">
                    <span>Font Size</span>
                    <span className="font-mono text-amber-500">{subSize}px</span>
                  </div>
                  <input
                    type="range"
                    min="14"
                    max="48"
                    value={subSize}
                    onChange={(e) => setSubSize(parseInt(e.target.value))}
                    className="w-full accent-amber-500 bg-neutral-950 rounded-lg appearance-none h-1.5 cursor-pointer"
                  />
                </div>

                {/* Outline thickness slider */}
                <div>
                  <div className="flex justify-between text-[10px] text-neutral-400 font-bold uppercase mb-1">
                    <span>Outline Stroke Width</span>
                    <span className="font-mono text-amber-500">{subOutlineWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="6"
                    step="0.5"
                    value={subOutlineWidth}
                    onChange={(e) => setSubOutlineWidth(parseFloat(e.target.value))}
                    className="w-full accent-amber-500 bg-neutral-950 rounded-lg appearance-none h-1.5 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Offset positioning controller */}
            <div className="pt-2 border-t border-neutral-800/50">
              <div className="flex justify-between text-[10px] text-neutral-400 font-bold uppercase mb-1">
                <span>Vertical Position (Margin Bottom)</span>
                <span className="font-mono text-amber-500">{subOffsetBottom}px</span>
              </div>
              <input
                type="range"
                min="10"
                max="120"
                value={subOffsetBottom}
                onChange={(e) => setSubOffsetBottom(parseInt(e.target.value))}
                className="w-full accent-amber-500 bg-neutral-950 rounded-lg appearance-none h-1.5 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Interaction Modes & Editor (6 Cols) */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          
          {/* Editor Views Navigation Tabs */}
          <div className="border-b border-neutral-900 flex gap-1 bg-neutral-900/40 p-1 rounded-xl">
            {(['edit', 'sync', 'ai', 'raw'] as AppView[]).map((view) => (
              <button
                key={view}
                onClick={() => setActiveView(view)}
                className={`flex-1 py-2 rounded-lg text-xs font-bold capitalize transition-all ${
                  activeView === view
                    ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/5 font-extrabold'
                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/40'
                }`}
              >
                {view === 'edit' && '📝 Edit & Find'}
                {view === 'sync' && '⚡ Tap Sync'}
                {view === 'ai' && '✨ AI Assist'}
                {view === 'raw' && '📄 Raw SRT'}
              </button>
            ))}
          </div>

          {/* View Panels rendering */}
          <div className="flex-1">
            
            {/* Tab: Edit & Fine-Tune */}
            {activeView === 'edit' && (
              <div className="space-y-4">
                {/* Search, Shifter, and Actions */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2 flex items-center gap-2">
                    <Search className="w-4 h-4 text-neutral-400" />
                    <input
                      type="text"
                      placeholder="Search subtitle lines..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-transparent text-sm focus:outline-none text-white placeholder-neutral-500"
                    />
                  </div>
                  <button
                    onClick={addSubtitle}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-neutral-100 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    Add Line
                  </button>
                </div>

                {/* Subtitle Shifter Quick Bar */}
                <div className="bg-neutral-900/50 border border-neutral-850 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                    <Clock className="w-3.5 h-3.5" />
                    Shift timing
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={offsetAmount}
                      onChange={(e) => setOffsetAmount(e.target.value)}
                      className="w-12 text-center bg-neutral-950 border border-neutral-800 rounded py-0.5 text-xs font-mono text-white"
                    />
                    <span>sec</span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => shiftTimings('backward')}
                      className="px-2.5 py-1 text-[11px] bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-neutral-300 rounded font-semibold transition-colors"
                    >
                      - Delay All
                    </button>
                    <button
                      onClick={() => shiftTimings('forward')}
                      className="px-2.5 py-1 text-[11px] bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 rounded font-semibold transition-colors"
                    >
                      + Advance All
                    </button>
                  </div>
                </div>

                {/* Subtitles Scroll List */}
                <div className="max-h-[460px] overflow-y-auto space-y-2 pr-2 scrollbar-thin">
                  <AnimatePresence initial={false}>
                    {filteredSubtitles.map((sub) => {
                      const isActive = activeSubtitle?.id === sub.id;
                      const isEditing = editingId === sub.id;

                      return (
                        <motion.div
                          key={sub.id}
                          layoutId={`sub-card-${sub.id}`}
                          className={`border rounded-xl p-3 transition-all ${
                            isActive
                              ? 'bg-amber-500/10 border-amber-500/40 shadow-md shadow-amber-500/5'
                              : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-3">
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[10px] text-neutral-400 font-mono">START TIME</label>
                                  <input
                                    type="text"
                                    value={editStart}
                                    onChange={(e) => setEditStart(e.target.value)}
                                    className="w-full bg-neutral-950 border border-neutral-850 rounded-lg px-2.5 py-1 text-xs font-mono"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-neutral-400 font-mono">END TIME</label>
                                  <input
                                    type="text"
                                    value={editEnd}
                                    onChange={(e) => setEditEnd(e.target.value)}
                                    className="w-full bg-neutral-950 border border-neutral-850 rounded-lg px-2.5 py-1 text-xs font-mono"
                                  />
                                </div>
                              </div>
                              <div>
                                <label className="text-[10px] text-neutral-400">SUBTITLE TEXT</label>
                                <textarea
                                  value={editText}
                                  onChange={(e) => setEditText(e.target.value)}
                                  rows={2}
                                  className="w-full bg-neutral-950 border border-neutral-850 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none"
                                />
                              </div>
                              <div className="flex justify-end gap-1.5">
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="px-2.5 py-1 bg-neutral-800 text-neutral-400 rounded-lg text-xs"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={() => saveInlineEdit(sub.id)}
                                  className="px-3 py-1 bg-amber-500 text-neutral-950 rounded-lg text-xs font-bold"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-mono text-neutral-500">#{sub.id}</span>
                                  <span className="text-[10px] font-mono text-neutral-400 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-850">
                                    {msToTimeStr(sub.start)} --&gt; {msToTimeStr(sub.end)}
                                  </span>
                                </div>
                                <p className="text-sm text-neutral-200 font-semibold leading-relaxed">
                                  {sub.text}
                                </p>
                              </div>

                              {/* Card Actions */}
                              <div className="flex items-center gap-1 shrink-0 opacity-80 hover:opacity-100 transition-opacity">
                                <button
                                  onClick={() => seekToMs(sub.start)}
                                  className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 transition-colors"
                                  title="Play from start of line"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                </button>
                                <button
                                  onClick={() => startEditing(sub)}
                                  className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 transition-colors"
                                  title="Edit text or timing"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => deleteSubtitle(sub.id)}
                                  className="p-1.5 rounded-lg hover:bg-red-900/20 text-neutral-400 hover:text-red-400 transition-colors"
                                  title="Delete line"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  {filteredSubtitles.length === 0 && (
                    <div className="p-8 text-center bg-neutral-900 border border-neutral-800 rounded-xl">
                      <p className="text-sm text-neutral-500">No matching subtitle lines found.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab: Rhythm Tap Sync */}
            {activeView === 'sync' && (
              <TapSyncPanel
                subtitles={subtitles}
                currentTimeMs={currentTime * 1000}
                onUpdateSubtitles={(updated) => {
                  setSubtitles(updated);
                  saveSubtitlesToServer(updated);
                }}
                isPlaying={isPlaying}
                onPlayPause={togglePlayPause}
                onSeek={seekToMs}
              />
            )}

            {/* Tab: AI Assist */}
            {activeView === 'ai' && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 shadow-sm space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Gemini AI Polish Engine
                  </h3>
                  <p className="text-xs text-neutral-400">Refine spelling, translations, or phonetic styling in real-time!</p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-neutral-300 font-semibold block">Select / Customize AI Instruction</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      'Correct spelling & capitalization',
                      'Translate to standard English translation',
                      'Translate to Romanized Korean',
                      'Make it even funnier & misheard',
                      'Add dramatic bracket sounds [e.g. (BURNS)]',
                      'Capitalize everything!'
                    ].map((inst) => (
                      <button
                        key={inst}
                        onClick={() => setAiInstruction(inst)}
                        className={`px-3 py-2 rounded-lg text-left text-[11px] font-medium transition-colors border ${
                          aiInstruction === inst
                            ? 'bg-amber-500/10 border-amber-500/40 text-amber-400'
                            : 'bg-neutral-950 border-neutral-850 hover:bg-neutral-850 text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        {inst}
                      </button>
                    ))}
                  </div>

                  <textarea
                    value={aiInstruction}
                    onChange={(e) => setAiInstruction(e.target.value)}
                    rows={2}
                    placeholder="Custom instruction for Gemini AI..."
                    className="w-full bg-neutral-950 border border-neutral-850 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                {aiError && (
                  <div className="p-3 bg-red-950/20 border border-red-900/30 text-red-400 rounded-lg text-xs">
                    {aiError}
                  </div>
                )}

                <div className="space-y-2 border-t border-neutral-800 pt-3">
                  <span className="text-[10px] uppercase font-mono font-bold text-neutral-500 block">Select subtitle to polish</span>
                  <div className="max-h-[220px] overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
                    {subtitles.map((sub) => (
                      <div
                        key={sub.id}
                        className="bg-neutral-950 border border-neutral-900 rounded-lg p-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-mono text-neutral-500">#{sub.id}</span>
                          <p className="text-xs text-neutral-200 font-medium truncate">{sub.text}</p>
                        </div>
                        <button
                          onClick={() => runAiPolish(sub.id, sub.text)}
                          disabled={aiLoading}
                          className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-neutral-950 rounded text-[11px] font-bold shrink-0 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {aiLoading ? 'Processing...' : 'Apply AI'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Raw SRT Text */}
            {activeView === 'raw' && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 shadow-sm space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-200 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-neutral-400" />
                    Raw SRT Sequence
                  </h3>
                  <p className="text-xs text-neutral-400">Directly modify, copy or paste the complete SRT subtitle track</p>
                </div>

                <textarea
                  value={rawSrtText}
                  onChange={(e) => setRawSrtText(e.target.value)}
                  rows={14}
                  className="w-full bg-neutral-950 border border-neutral-850 rounded-xl p-3 text-xs font-mono focus:outline-none resize-y text-neutral-300 leading-relaxed"
                />

                <div className="flex justify-end gap-2 border-t border-neutral-850 pt-3">
                  <button
                    onClick={fetchSubtitles}
                    className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-750 text-neutral-300 text-xs border border-neutral-750 transition-colors"
                  >
                    Discard Changes
                  </button>
                  <button
                    onClick={handleLoadRawText}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold transition-colors"
                  >
                    Parse &amp; Apply Changes
                  </button>
                </div>
              </div>
            )}

          </div>

        </div>

      </main>

      {/* Footer Details */}
      <footer className="border-t border-neutral-900 py-4 bg-neutral-950 text-center text-[11px] text-neutral-500 font-medium">
        Designed for BTS (방탄소년단) 'FIRE' (불타오르네) MV Subtitle Synchronization. Powered by Gemini AI.
      </footer>
    </div>
  );
}
