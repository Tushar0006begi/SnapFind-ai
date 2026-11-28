import { useState, useEffect } from "react";

export default function DownloadSheet({
  isOpen,
  onClose,
  selectedCount = 5,
  totalCount = 42,
  selectedMb = 18.2,
  onDownload,
  downloading = false,
}) {
  const [resolution, setResolution] = useState("4k"); // "4k" | "social"
  const [destination, setDestination] = useState("camera_roll"); // "camera_roll" | "zip" | "airdrop"
  const [progress, setProgress] = useState(78);

  // Animate progress when downloading starts
  useEffect(() => {
    let timer;
    if (downloading) {
      setProgress(12);
      timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 98) {
            clearInterval(timer);
            return 98;
          }
          return prev + Math.floor(Math.random() * 14) + 6;
        });
      }, 250);
    } else {
      setProgress(78);
    }
    return () => clearInterval(timer);
  }, [downloading]);

  if (!isOpen) return null;

  const fourKMb = selectedMb > 0 ? selectedMb.toFixed(1) : "18.2";
  const webpMb = selectedMb > 0 ? (selectedMb * 0.23).toFixed(1) : "4.1";
  const activeMb = resolution === "4k" ? fourKMb : webpMb;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto transition-opacity"
        onClick={onClose}
      />

      {/* Sliding Sheet Container */}
      <div className="relative w-full max-w-md bg-[#130E24] border-t border-x border-white/10 rounded-t-[32px] p-5 pb-8 shadow-2xl pointer-events-auto space-y-4 animate-slide-up max-h-[85vh] overflow-y-auto">
        {/* Top Grab Handle */}
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto" />

        {/* Sheet Header */}
        <div className="flex items-start justify-between pt-1">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-900/60 border border-purple-500/40 text-purple-300 flex items-center justify-center text-lg shadow-inner">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white tracking-tight">Download Photos</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {selectedCount} selected out of {totalCount} matched memories
              </p>
            </div>
          </div>

          {/* Close button */}
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* 1. RESOLUTION & FORMAT */}
        <div className="space-y-2 pt-1">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">
            RESOLUTION & FORMAT
          </span>

          {/* Option A: Original 4K Quality */}
          <div
            onClick={() => setResolution("4k")}
            className={`flex items-start justify-between p-3.5 rounded-2xl border cursor-pointer transition-all ${
              resolution === "4k"
                ? "bg-purple-950/30 border-purple-500/70 shadow-[0_0_15px_rgba(168,85,247,0.2)]"
                : "bg-white/[0.02] border-white/5 hover:border-white/15"
            }`}
          >
            <div className="flex items-start space-x-3">
              {/* Radio circle */}
              <div className="pt-0.5">
                <div
                  className={`w-4 h-4 rounded-full flex items-center justify-center ${
                    resolution === "4k"
                      ? "bg-purple-600 ring-2 ring-purple-400/50"
                      : "border border-white/30"
                  }`}
                >
                  {resolution === "4k" && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
              </div>

              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-white">Original 4K Quality</span>
                  <span className="bg-purple-600/30 border border-purple-400/40 text-purple-200 text-[9.5px] font-bold px-2 py-0.5 rounded-full">
                    {fourKMb} MB ZIP
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  Full RAW & master JPEGs • Ideal for printing & archival
                </p>
              </div>
            </div>

            <div className="text-purple-300 text-xs pt-0.5" title="Verified Master Files">
              ✓
            </div>
          </div>

          {/* Option B: Social & Web Optimized */}
          <div
            onClick={() => setResolution("social")}
            className={`flex items-start justify-between p-3.5 rounded-2xl border cursor-pointer transition-all ${
              resolution === "social"
                ? "bg-purple-950/30 border-purple-500/70 shadow-[0_0_15px_rgba(168,85,247,0.2)]"
                : "bg-white/[0.02] border-white/5 hover:border-white/15"
            }`}
          >
            <div className="flex items-start space-x-3">
              {/* Radio circle */}
              <div className="pt-0.5">
                <div
                  className={`w-4 h-4 rounded-full flex items-center justify-center ${
                    resolution === "social"
                      ? "bg-purple-600 ring-2 ring-purple-400/50"
                      : "border border-white/30"
                  }`}
                >
                  {resolution === "social" && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
              </div>

              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-white">Social & Web Optimized</span>
                  <span className="bg-white/10 border border-white/15 text-slate-300 text-[9.5px] font-bold px-2 py-0.5 rounded-full">
                    {webpMb} MB ZIP
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  1080p WebP format • Instant saves for IG & WhatsApp
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 2. TARGET DESTINATION */}
        <div className="space-y-2 pt-1">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">
            TARGET DESTINATION
          </span>

          <div className="grid grid-cols-3 gap-2">
            {/* Tile 1: Camera Roll */}
            <div
              onClick={() => setDestination("camera_roll")}
              className={`p-3 rounded-2xl border text-center cursor-pointer transition-all space-y-1 ${
                destination === "camera_roll"
                  ? "bg-purple-900/30 border-purple-500 text-white shadow-md shadow-purple-900/20"
                  : "bg-white/[0.02] border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              <div className="text-lg">🖼️</div>
              <div className="text-xs font-bold">Camera Roll</div>
              <div className="text-[10px] text-slate-400">Direct iOS</div>
            </div>

            {/* Tile 2: Save as ZIP */}
            <div
              onClick={() => setDestination("zip")}
              className={`p-3 rounded-2xl border text-center cursor-pointer transition-all space-y-1 ${
                destination === "zip"
                  ? "bg-purple-900/30 border-purple-500 text-white shadow-md shadow-purple-900/20"
                  : "bg-white/[0.02] border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              <div className="text-lg">📁</div>
              <div className="text-xs font-bold">Save as ZIP</div>
              <div className="text-[10px] text-slate-400">Files App</div>
            </div>

            {/* Tile 3: AirDrop */}
            <div
              onClick={() => setDestination("airdrop")}
              className={`p-3 rounded-2xl border text-center cursor-pointer transition-all space-y-1 ${
                destination === "airdrop"
                  ? "bg-purple-900/30 border-purple-500 text-white shadow-md shadow-purple-900/20"
                  : "bg-white/[0.02] border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              <div className="text-lg">📡</div>
              <div className="text-xs font-bold">AirDrop</div>
              <div className="text-[10px] text-slate-400">Near devices</div>
            </div>
          </div>
        </div>

        {/* 3. Zipping Progress Bar */}
        <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="flex items-center space-x-1.5 truncate">
              <span className="animate-spin inline-block">🗜️</span>
              <span>Zipping & generating secure download token...</span>
            </span>
            <span className="font-mono text-purple-300 font-bold ml-2">{progress}%</span>
          </div>

          {/* Progress bar track */}
          <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 rounded-full transition-all duration-300 shadow-[0_0_8px_#ec4899]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* 4. Big Gradient Download Button */}
        <button
          onClick={() => onDownload && onDownload(resolution, destination)}
          disabled={downloading || selectedCount === 0}
          type="button"
          className="w-full h-13 py-3.5 px-6 rounded-full bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 active:scale-[0.99] text-white font-bold text-sm shadow-[0_8px_25px_rgba(168,85,247,0.45)] flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-40 border border-white/20"
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          <span>
            {downloading
              ? "Preparing ZIP package..."
              : `Download ${selectedCount} Photos (${activeMb} MB)`}
          </span>
        </button>
      </div>
    </div>
  );
}

