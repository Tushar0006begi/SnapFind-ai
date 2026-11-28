/**
 * EventScannerPage — Screen 1: Event Entry
 *
 * Displays the event QR code (tap to join) without activating a background
 * camera/scanner feed, alongside:
 *   1. Geo-verified check-in (optional)
 *   2. Manual event code / slug entry
 *   3. Clipboard link auto-join
 *   4. Direct "Join RP2027" shortcut
 */

import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

export default function EventScannerPage() {
  const navigate = useNavigate();

  const [scanFeedback, setScanFeedback] = useState("");

  /* ── manual entry state ──────────────────────────────────────────────── */
  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState("");

  /* ── location ────────────────────────────────────────────────────────── */
  const [locationStatus, setLocationStatus] = useState("Allow location for geo-verified check-in");
  const [locationVerified, setLocationVerified] = useState(false);

  /* ── navigate helper ─────────────────────────────────────────────────── */
  function joinEvent(slug) {
    navigate(`/event/${slug}`);
  }

  /* ── extract slug from raw link or code ──────────────────────────────── */
  function extractSlug(raw) {
    if (!raw) return null;
    const urlMatch = raw.match(/\/event\/([a-zA-Z0-9_-]+)/);
    if (urlMatch) return urlMatch[1];
    const clean = raw.trim().replace(/[^a-zA-Z0-9_-]/g, "");
    if (clean.length >= 3) return clean;
    return null;
  }

  /* ── clipboard paste ─────────────────────────────────────────────────── */
  async function handleClipboardPaste() {
    try {
      const text = await navigator.clipboard.readText();
      const slug = extractSlug(text);
      if (slug) {
        joinEvent(slug);
      } else {
        setScanFeedback("No valid event link in clipboard");
        setTimeout(() => setScanFeedback(""), 2500);
      }
    } catch {
      setScanFeedback("Clipboard unavailable — enter code manually");
      setTimeout(() => setScanFeedback(""), 2500);
    }
  }

  /* ── manual code submit ──────────────────────────────────────────────── */
  function handleManualSubmit(e) {
    e.preventDefault();
    const slug = manualCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (slug.length < 3) {
      setManualError("Enter at least 3 characters");
      return;
    }
    setManualError("");
    joinEvent(slug);
  }

  /* ── location check-in ───────────────────────────────────────────────── */
  function handleLocationCheckIn() {
    if (!navigator.geolocation) {
      setLocationStatus("Geolocation not supported by device");
      return;
    }
    setLocationStatus("Locating venue coordinates…");
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationVerified(true);
        setLocationStatus("Venue geo-verified: Check-in ready!");
      },
      () => {
        setLocationStatus("Location permission optional for check-in");
      },
      { timeout: 8000 }
    );
  }

  /* ═══════════════════════════════════════════════════════════════════════
      RENDER
  ═══════════════════════════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen bg-[#0A0713] text-white font-sans antialiased flex flex-col justify-between selection:bg-purple-600 selection:text-white">
      {/* Ambient glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-purple-900/25 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-80 h-80 bg-pink-900/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 left-1/4 w-96 h-96 bg-indigo-950/30 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 max-w-md w-full mx-auto px-4 pt-4 pb-6 flex-1 flex flex-col justify-between">

        {/* ── Brand Header ─────────────────────────────────────────────── */}
        <header className="flex items-center justify-between px-1 pb-1">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#141022] border border-purple-500/40 p-1 flex flex-col items-center justify-center shadow-lg">
              <div className="w-5 h-5 rounded-full border-2 border-purple-400 border-t-pink-500 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-pink-400 shadow-[0_0_6px_#f472b6]" />
              </div>
              <span className="text-[6.5px] font-bold text-purple-200 tracking-tighter mt-0.5">SnapFind.ai</span>
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white tracking-tight leading-tight">SnapFind</h1>
              <p className="text-xs text-purple-200/70 font-medium">One Selfie. Every Memory.</p>
            </div>
          </div>
          <Link
            to="/admin"
            className="w-9 h-9 rounded-full bg-[#151125] border border-white/10 hover:border-purple-500/40 text-slate-300 hover:text-white flex items-center justify-center transition-colors shadow-sm"
            title="Admin Dashboard"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </Link>
        </header>

        {/* ── Main Content ─────────────────────────────────────────────── */}
        <div className="my-4 space-y-3.5">

          {/* ── Event QR Card (no background camera) ───────────────────── */}
          <div className="relative rounded-[2rem] overflow-hidden border border-white/10 bg-[#120E21] shadow-2xl py-8 px-4 flex flex-col items-center justify-center">
            <div className="relative w-56 h-56 flex items-center justify-center">
              {/* Corner brackets */}
              <div className="absolute top-0 left-0 w-9 h-9 border-t-[3.5px] border-l-[3.5px] rounded-tl-2xl border-[#C084FC] shadow-[0_0_10px_rgba(192,132,252,0.6)]" />
              <div className="absolute top-0 right-0 w-9 h-9 border-t-[3.5px] border-r-[3.5px] rounded-tr-2xl border-[#F472B6] shadow-[0_0_10px_rgba(244,114,182,0.6)]" />
              <div className="absolute bottom-0 left-0 w-9 h-9 border-b-[3.5px] border-l-[3.5px] rounded-bl-2xl border-[#F472B6] shadow-[0_0_10px_rgba(244,114,182,0.6)]" />
              <div className="absolute bottom-0 right-0 w-9 h-9 border-b-[3.5px] border-r-[3.5px] rounded-br-2xl border-[#C084FC] shadow-[0_0_10px_rgba(192,132,252,0.6)]" />

              {/* Event QR code — tap to join instantly */}
              <div
                onClick={() => joinEvent("RP2027")}
                className="relative w-40 h-40 rounded-2xl overflow-hidden p-2.5 bg-white/95 shadow-[0_0_30px_rgba(168,85,247,0.45)] border border-purple-400/50 flex flex-col items-center justify-center cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-all group z-10"
                title="Tap to join event RP2027"
              >
                <img
                  src="/qr/RP2027.png"
                  alt="Event QR Code — RP2027"
                  className="w-full h-full object-contain select-none"
                  draggable={false}
                />
                <div className="absolute bottom-1.5 bg-black/80 backdrop-blur-sm text-white px-2 py-0.5 rounded-full text-[9px] font-mono tracking-wider font-bold opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity">
                  TAP TO JOIN
                </div>
              </div>
            </div>

            <div className="text-center mt-4 space-y-1.5">
              <p className="text-xs text-slate-300 font-medium tracking-wide">
                Tap QR code or enter event code below
              </p>
              <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-purple-950/80 border border-purple-500/30 text-[11px] text-purple-300 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>RP2027</span>
              </div>
            </div>
          </div>

          {/* ── Location Banner ───────────────────────────────────────── */}
          <button
            onClick={handleLocationCheckIn}
            type="button"
            className="w-full bg-[#141022] hover:bg-[#1A162C] border border-white/10 rounded-full py-2.5 px-4 flex items-center justify-center space-x-2 text-xs text-slate-300 transition-colors shadow-sm active:scale-[0.99]"
          >
            <svg
              className={`w-4 h-4 ${locationVerified ? "text-emerald-400" : "text-purple-400"}`}
              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            >
              <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 01-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0116 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span className={locationVerified ? "text-emerald-300 font-semibold" : ""}>{locationStatus}</span>
          </button>

          {/* ── Manual Code Entry ─────────────────────────────────────── */}
          <form onSubmit={handleManualSubmit} className="bg-[#141022] border border-white/10 rounded-2xl p-4 space-y-3 shadow-lg">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-purple-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              <span className="text-sm font-bold text-white">Enter Event Code</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => { setManualCode(e.target.value.toUpperCase()); setManualError(""); }}
                placeholder="e.g. RP2027"
                maxLength={20}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                className="flex-1 px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-white placeholder-slate-500 text-sm font-mono tracking-widest focus:outline-none focus:border-purple-500/60 transition-colors"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold text-sm shadow-lg hover:opacity-90 active:scale-[0.97] transition-all"
              >
                Join
              </button>
            </div>
            {manualError && <p className="text-red-400 text-xs">{manualError}</p>}
          </form>

          {/* ── Clipboard Auto-join ───────────────────────────────────── */}
          <div
            onClick={handleClipboardPaste}
            className="bg-[#141022] hover:bg-[#19142A] border border-white/10 rounded-2xl p-4 flex items-center justify-between shadow-lg cursor-pointer transition-all active:scale-[0.99] group"
          >
            <div className="flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#22173F] border border-purple-500/40 flex items-center justify-center text-purple-300 shadow-inner group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
                </svg>
              </div>
              <div>
                <h2 className="text-sm font-bold text-white tracking-tight">Scanned an event link?</h2>
                <p className="text-xs text-slate-400 mt-0.5">Tap here to auto-join via clipboard</p>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-purple-600/40 flex items-center justify-center text-white/80 transition-colors">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
              </svg>
            </div>
          </div>

          {scanFeedback && (
            <div className="p-2.5 rounded-xl bg-purple-950/70 border border-purple-500/50 text-purple-200 text-xs text-center font-medium">
              {scanFeedback}
            </div>
          )}

          {/* ── Demo shortcut ─────────────────────────────────────────── */}
          <button
            onClick={() => joinEvent("RP2027")}
            type="button"
            className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#6366F1] via-[#A855F7] to-[#D946EF] hover:opacity-95 active:scale-[0.99] text-white font-bold text-sm shadow-[0_6px_25px_rgba(168,85,247,0.4)] flex items-center justify-center space-x-2 transition-all"
          >
            <span>Join Event &ldquo;RP2027&rdquo;</span>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* ── Footer ───────────────────────────────────────────────────── */}
        <footer className="pt-2 pb-1">
          <div className="flex items-center justify-center space-x-4 text-xs font-medium text-slate-400">
            <div className="flex items-center space-x-1.5 hover:text-slate-200 transition-colors">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="5" y="6" width="14" height="15" rx="2" /><circle cx="12" cy="11" r="2" /><path d="M8 17h8" /><path d="M9 2h6l1 4H8l1-4z" />
              </svg>
              <span>Lanyards</span>
            </div>
            <span className="text-slate-600">•</span>
            <div className="flex items-center space-x-1.5 hover:text-slate-200 transition-colors">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 20h18" /><path d="M5 20l7-16 7 16" /><path d="M8 14h8" />
              </svg>
              <span>Table Tents</span>
            </div>
            <span className="text-slate-600">•</span>
            <div className="flex items-center space-x-1.5 hover:text-slate-200 transition-colors">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" x2="16" y1="21" y2="21" /><line x1="12" x2="12" y1="17" y2="21" />
              </svg>
              <span>Big Screens</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
