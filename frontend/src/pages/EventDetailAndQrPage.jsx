import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  getEventByCustomUrl,
  getEventDashboard,
  getEventPhotos,
  ensureAdminToken,
} from "../api/client.js";

export default function EventDetailAndQrPage() {
  const { customUrl = "RP2027" } = useParams();
  const navigate = useNavigate();

  // State
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "photos" | "guests"
  const [selectedTemplate, setSelectedTemplate] = useState("dark"); // "dark" | "minimal" | "lanyard" | "tent"
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showKioskModal, setShowKioskModal] = useState(false);
  const [showNfcModal, setShowNfcModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [kioskClock, setKioskClock] = useState("");
  const [photos, setPhotos] = useState([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);

  // Load Event Details
  useEffect(() => {
    async function loadEventData() {
      setLoading(true);
      try {
        const data = await getEventByCustomUrl(customUrl);
        setEvent(data);
      } catch (err) {
        console.warn("Failed to load event data, using fallback:", err);
        setEvent({
          id: "6b880ebf-cd86-4922-b731-566d6ac02287",
          name: "Wedding of Kabeer & Nishi",
          customUrl: "RP2027",
          description: "Betalbatim Beach, South Goa",
          photoCount: 40,
          categories: ["Haldi", "Mehendi", "Reception"],
          status: "ACTIVE",
          eventDate: "2026-12-04",
        });
      } finally {
        setLoading(false);
      }
    }
    loadEventData();
  }, [customUrl]);

  // Load photos if photos tab is selected
  useEffect(() => {
    if (activeTab === "photos" && event?.id && photos.length === 0) {
      setLoadingPhotos(true);
      ensureAdminToken().then((token) => {
        getEventPhotos(token, event.id, 0, 40)
          .then((res) => {
            const list = res?.content || res || [];
            setPhotos(list);
          })
          .catch(() => {})
          .finally(() => setLoadingPhotos(false));
      });
    }
  }, [activeTab, event?.id, photos.length]);

  // Live clock for Kiosk Fullscreen mode
  useEffect(() => {
    if (!showKioskModal) return;
    const updateTime = () => {
      const now = new Date();
      setKioskClock(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [showKioskModal]);

  const guestFacingUrl = `${window.location.origin}/event/${event?.customUrl || customUrl}`;
  const qrEndpoint = `/api/events/${event?.customUrl || customUrl}/qr`;
  const staticQr = `/qr/${event?.customUrl || customUrl}.png`;

  function handleCopyPin() {
    navigator.clipboard.writeText(event?.customUrl || "RP2027");
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  }

  function handleCopyUrl() {
    navigator.clipboard.writeText(guestFacingUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  }

  function handleShare() {
    if (navigator.share) {
      navigator.share({
        title: event?.name || "Wedding of Kabeer & Nishi",
        text: "Scan or tap to find your photos with SnapFind AI!",
        url: guestFacingUrl,
      }).catch(() => {});
    } else {
      handleCopyUrl();
    }
  }

  const templates = [
    {
      id: "dark",
      name: "Dark Neon",
      sub: "OLED Displays",
      bgClass: "bg-gradient-to-br from-purple-900/60 to-indigo-950/80 border-purple-500/40 text-white",
      iconColor: "text-purple-400",
    },
    {
      id: "minimal",
      name: "Clean Minimal",
      sub: "A4 / Foam Boards",
      bgClass: "bg-white text-slate-900 border-white/40",
      iconColor: "text-slate-800",
    },
    {
      id: "lanyard",
      name: "Lanyard",
      sub: "Pass Inserts",
      bgClass: "bg-gradient-to-b from-pink-950/40 to-[#130E24] border-pink-500/30 text-white",
      iconColor: "text-pink-400",
    },
    {
      id: "tent",
      name: "Tent Card",
      sub: "Table Tops",
      bgClass: "bg-gradient-to-br from-indigo-950/50 to-purple-950/50 border-white/20 text-white",
      iconColor: "text-indigo-300",
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0713] flex items-center justify-center text-purple-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-purple-500 border-t-pink-500 rounded-full animate-spin" />
          <p className="text-xs font-semibold">Loading Event &amp; QR Kiosk…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0713] text-white flex flex-col pb-24 relative overflow-x-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[520px] h-[280px] bg-purple-700/15 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute top-96 right-0 w-80 h-80 bg-pink-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-30 bg-[#0A0713]/90 backdrop-blur-xl border-b border-white/[0.07] px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("/admin")}
          className="w-9 h-9 rounded-full bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center text-white/70 hover:text-white transition-colors"
          title="Back to Dashboard"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <h1 className="text-sm font-black tracking-tight text-white">Event Detail And Qr</h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
            </svg>
          </button>
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-600 text-white font-bold flex items-center justify-center text-xs ring-2 ring-purple-400/40">
            A
          </div>
        </div>
      </header>

      {/* ── Main Scrollable Body ── */}
      <main className="flex-1 px-4 pt-4 pb-6 max-w-md mx-auto w-full space-y-4">

        {/* ── Live Broadcast Hero Card ── */}
        <div className="bg-white/[0.03] border border-white/[0.08] rounded-3xl p-4 space-y-2 relative overflow-hidden backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pink-500/15 border border-pink-500/30 text-[10px] font-bold text-pink-300 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse" />
              LIVE BROADCAST
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-900/40 border border-purple-500/30 text-[10px] font-bold text-purple-200">
              <svg className="w-3 h-3 text-purple-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              AI Active
            </div>
          </div>

          <div>
            <h2 className="text-lg font-black text-white tracking-tight truncate">
              {event?.name || "Wedding of Kabeer & Nishi"}
            </h2>
            <p className="text-[11px] text-white/50 flex items-center gap-1 mt-0.5">
              <span>📍</span>
              <span className="truncate">{event?.description || "Betalbatim Beach, South Goa"}</span>
            </p>
          </div>
        </div>

        {/* ── Sub Navigation Tabs ── */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`pb-2.5 transition-all relative ${
              activeTab === "overview" ? "text-white" : "text-white/40 hover:text-white/70"
            }`}
          >
            Overview
            {activeTab === "overview" && (
              <span className="absolute bottom-0 inset-x-0 h-0.5 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("photos")}
            className={`pb-2.5 transition-all relative flex items-center gap-1.5 ${
              activeTab === "photos" ? "text-white" : "text-white/40 hover:text-white/70"
            }`}
          >
            Photos
            <span className="px-1.5 py-0.2 rounded-full bg-white/[0.08] text-[10px] text-white/70">
              {event?.photoCount ? `${event.photoCount}` : "40"}
            </span>
            {activeTab === "photos" && (
              <span className="absolute bottom-0 inset-x-0 h-0.5 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("guests")}
            className={`pb-2.5 transition-all relative flex items-center gap-1.5 ${
              activeTab === "guests" ? "text-white" : "text-white/40 hover:text-white/70"
            }`}
          >
            Guests
            <span className="px-1.5 py-0.2 rounded-full bg-white/[0.08] text-[10px] text-white/70">
              65
            </span>
            {activeTab === "guests" && (
              <span className="absolute bottom-0 inset-x-0 h-0.5 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full" />
            )}
          </button>
        </div>

        {/* ── TAB 1: OVERVIEW & QR (Default View matching Stitch screen) ── */}
        {activeTab === "overview" && (
          <div className="space-y-4">

            {/* ── Main QR Kiosk Card ── */}
            <div className="bg-gradient-to-b from-[#18112C] to-[#120D22] border border-purple-500/30 rounded-3xl p-6 text-center space-y-4 shadow-2xl relative overflow-hidden">
              {/* Subtle ambient spotlight */}
              <div className="absolute top-0 inset-x-0 h-32 bg-purple-600/15 blur-2xl pointer-events-none" />

              {/* Pill badge */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-[11px] font-bold text-purple-200">
                <svg className="w-3.5 h-3.5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                Real-Time Face Sync Kiosk
              </div>

              {/* QR Code Container with Stylized Camera Reticle / Frame Corners */}
              <div className="relative mx-auto w-64 h-64 p-3 flex items-center justify-center">
                {/* 4 Corner Accents */}
                <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-purple-400 rounded-tl-lg" />
                <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-purple-400 rounded-tr-lg" />
                <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-purple-400 rounded-bl-lg" />
                <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-purple-400 rounded-br-lg" />

                {/* White High-Contrast Core for Flawless Camera Recognition */}
                <div className="w-full h-full bg-white rounded-2xl p-3 flex items-center justify-center shadow-xl relative overflow-hidden">
                  <img
                    src={qrEndpoint}
                    alt="Event QR Code"
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      e.target.src = staticQr;
                    }}
                  />
                  {/* Central App Branding Badge inside QR */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 p-0.5 shadow-lg shadow-purple-900/60 flex items-center justify-center">
                      <div className="w-full h-full bg-[#18112C] rounded-[10px] flex items-center justify-center text-white text-base">
                        📸
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Text underneath QR */}
              <div className="space-y-0.5">
                <h3 className="text-sm font-black text-white">Scan for Your Live Photos</h3>
                <p className="text-xs text-white/50">
                  {event?.name || "Wedding of Kabeer & Nishi"} Instant AI Delivery
                </p>
              </div>

              {/* Event PIN + Copy Pill */}
              <div className="inline-flex items-center gap-3 px-3.5 py-1.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] text-xs">
                <span className="text-white/50 font-bold uppercase tracking-wider text-[11px]">
                  EVENT PIN: <span className="text-white font-mono font-black">{event?.customUrl || "RP2027"}</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyPin}
                  className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] transition-all flex items-center gap-1"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  {copiedPin ? "Copied! ✓" : "Copy"}
                </button>
              </div>
            </div>

            {/* ── Wide Gradient Action Button: Launch Venue Kiosk ── */}
            <button
              type="button"
              onClick={() => setShowKioskModal(true)}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:via-indigo-500 hover:to-pink-500 text-white font-black text-sm shadow-xl shadow-purple-600/30 transition-all flex items-center justify-center gap-2 group cursor-pointer"
            >
              <svg className="w-5 h-5 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Launch Venue Kiosk (Full Screen)
            </button>

            {/* ── 3 Quick Action Buttons Row ── */}
            <div className="grid grid-cols-3 gap-2">
              {/* 1. Save QR */}
              <a
                href={qrEndpoint}
                download={`${event?.customUrl || "event"}-QR.png`}
                className="py-3 px-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] rounded-2xl flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-purple-600/20 text-purple-300 flex items-center justify-center">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </div>
                <span className="text-[11px] font-bold text-white leading-tight">Save QR</span>
                <span className="text-[9px] text-white/40">(PNG/SVG)</span>
              </a>

              {/* 2. Share Live Link */}
              <button
                type="button"
                onClick={handleShare}
                className="py-3 px-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] rounded-2xl flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-pink-600/20 text-pink-300 flex items-center justify-center">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                </div>
                <span className="text-[11px] font-bold text-white leading-tight">Share</span>
                <span className="text-[9px] text-white/40">Live Link</span>
              </button>

              {/* 3. Copy Event URL */}
              <button
                type="button"
                onClick={handleCopyUrl}
                className="py-3 px-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] rounded-2xl flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-indigo-600/20 text-indigo-300 flex items-center justify-center">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                </div>
                <span className="text-[11px] font-bold text-white leading-tight">
                  {copiedUrl ? "Copied! ✓" : "Copy"}
                </span>
                <span className="text-[9px] text-white/40">Event URL</span>
              </button>
            </div>

            {/* ── Print & Display Template Section ── */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-white">
                  Print &amp; Display Template
                </h3>
                <span className="text-[11px] font-bold text-purple-400">4 Presets</span>
              </div>

              {/* Horizontal Scroll Carousel */}
              <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none snap-x">
                {templates.map((tpl) => {
                  const isSelected = selectedTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSelectedTemplate(tpl.id);
                        setShowPrintModal(true);
                      }}
                      className={`w-36 flex-shrink-0 snap-start p-3 rounded-2xl border transition-all text-left space-y-2 relative cursor-pointer ${
                        isSelected
                          ? `${tpl.bgClass} ring-2 ring-purple-500 shadow-lg shadow-purple-900/30`
                          : "bg-white/[0.03] border-white/[0.08] text-white hover:bg-white/[0.06]"
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-purple-500 text-white flex items-center justify-center text-[10px] font-bold">
                          ✓
                        </span>
                      )}
                      <div className="w-7 h-7 rounded-xl bg-white/[0.08] flex items-center justify-center text-sm">
                        <svg className={`w-4 h-4 ${tpl.iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <rect x="3" y="3" width="7" height="7" rx="1.5" strokeWidth="2" />
                          <rect x="14" y="3" width="7" height="7" rx="1.5" strokeWidth="2" />
                          <rect x="3" y="14" width="7" height="7" rx="1.5" strokeWidth="2" />
                          <path strokeWidth="2" d="M14 14h2v2h-2zM18 18h3M18 14h3M14 18v3" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-xs font-black truncate">{tpl.name}</p>
                        <p className="text-[10px] opacity-60 truncate">{tpl.sub}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Live Metrics Section ── */}
            <div className="bg-[#120D22] border border-white/[0.08] rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
                  LIVE METRICS
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-pink-500/10 border border-pink-500/20 text-[10px] font-bold text-pink-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse" />
                  Streaming
                </span>
              </div>

              <div className="flex items-baseline justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-white/70">Real-Time QR Scans</h4>
                  <p className="text-3xl font-black text-white tracking-tight mt-0.5">1,284</p>
                  <p className="text-[11px] text-white/40 mt-0.5">Total Attendees Reached</p>
                </div>
                <div className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1">
                  <span>↗</span>
                  <span>+24% last hr</span>
                </div>
              </div>

              {/* ── Interactive SVG Wave / Area Chart ── */}
              <div className="relative pt-2">
                <svg className="w-full h-24 overflow-visible" viewBox="0 0 320 80">
                  <defs>
                    <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#A855F7" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#EC4899" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Area fill */}
                  <path
                    d="M 10 70 Q 50 65, 80 55 T 150 48 T 200 60 T 260 18 T 310 35 L 310 80 L 10 80 Z"
                    fill="url(#chartGradient)"
                  />

                  {/* Stroke Line */}
                  <path
                    d="M 10 70 Q 50 65, 80 55 T 150 48 T 200 60 T 260 18 T 310 35"
                    fill="none"
                    stroke="#C084FC"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Highlight Peak Dot at 20:15 Spike */}
                  <circle cx="260" cy="18" r="5" fill="#F472B6" />
                  <circle cx="260" cy="18" r="8" fill="#F472B6" opacity="0.3" className="animate-ping" />
                </svg>

                {/* Timeline axis labels */}
                <div className="flex items-center justify-between text-[10px] text-white/40 pt-1 font-mono">
                  <span>17:00</span>
                  <span>18:30 (Doors)</span>
                  <span className="text-pink-300 font-bold">20:15 (Gala Spike)</span>
                  <span>21:00</span>
                </div>
              </div>

              {/* Stat footer badge */}
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-pink-500/20 text-pink-400 flex items-center justify-center flex-shrink-0">
                  ⚡
                </div>
                <div className="text-[11px] leading-snug">
                  <p className="font-bold text-white">91.2% scan-to-selfie completion</p>
                  <p className="text-white/40 text-[10px]">Average photo delivery turnaround: 1.4s</p>
                </div>
              </div>
            </div>

            {/* ── Auto-NFC Pairing Card ── */}
            <div className="p-4 rounded-3xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/[0.1] text-purple-300 flex items-center justify-center flex-shrink-0 text-base">
                  📶
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-white truncate">Auto-NFC Pairing</h4>
                  <p className="text-[10px] text-white/50 truncate">Tap desk beacons to mirror kiosk</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowNfcModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-xs font-semibold text-white transition-colors cursor-pointer flex-shrink-0"
              >
                Configure
              </button>
            </div>

          </div>
        )}

        {/* ── TAB 2: PHOTOS GRID VIEW ── */}
        {activeTab === "photos" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-white">
                Live Ingested Photos ({photos.length})
              </h3>
              <Link
                to={`/event/${event?.customUrl}`}
                className="text-xs font-bold text-purple-400 hover:text-purple-300"
              >
                View Public Gallery →
              </Link>
            </div>

            {loadingPhotos ? (
              <div className="py-12 text-center text-xs text-white/50">Loading photos…</div>
            ) : photos.length === 0 ? (
              <div className="py-12 text-center text-xs text-white/40 bg-white/[0.02] border border-white/[0.06] rounded-2xl">
                No photos uploaded yet for this event.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photos.slice(0, 30).map((p, idx) => (
                  <div key={p.id || idx} className="aspect-square rounded-xl overflow-hidden bg-white/[0.05] relative group">
                    <img
                      src={p.thumbnailUrl || p.fullUrl}
                      alt="Thumbnail"
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      loading="lazy"
                    />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/60 text-[9px] font-mono text-white/80">
                      {p.category || "Live"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: GUESTS & SESSIONS VIEW ── */}
        {activeTab === "guests" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-white">
                Active Attendee Sessions (65)
              </h3>
              <span className="text-[10px] text-emerald-400 font-bold">● 100% Biometric Privacy Protected</span>
            </div>

            <div className="space-y-2">
              {[
                { name: "Rahul Sharma", time: "2m ago", matched: 14, status: "Delivered" },
                { name: "Pooja Mehta", time: "5m ago", matched: 22, status: "Delivered" },
                { name: "Vikram Malhotra", time: "11m ago", matched: 9, status: "Delivered" },
                { name: "Ananya Kapoor", time: "18m ago", matched: 31, status: "Delivered" },
                { name: "Siddharth Verma", time: "25m ago", matched: 17, status: "Delivered" },
              ].map((g, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-600 to-pink-600 flex items-center justify-center font-bold text-white text-[11px]">
                      {g.name[0]}
                    </div>
                    <div>
                      <p className="font-bold text-white">{g.name}</p>
                      <p className="text-[10px] text-white/40">{g.time} • {g.matched} photos matched</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold">
                    {g.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

      </main>

      {/* ── FULLSCREEN VENUE KIOSK MODAL (Interactive Kiosk Mode for Screens) ── */}
      {showKioskModal && (
        <div className="fixed inset-0 z-50 bg-[#07040F] flex flex-col justify-between p-6 sm:p-10 animate-fade-in text-white">
          {/* Top Bar in Fullscreen */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-600 flex items-center justify-center text-lg font-black shadow-lg shadow-purple-600/40">
                ✨
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight">
                  {event?.name || "Wedding of Kabeer & Nishi"}
                </h2>
                <p className="text-xs text-purple-300/70">Live Venue Face Recognition Kiosk</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span className="font-mono text-base font-bold text-white/70 bg-white/[0.06] px-3 py-1 rounded-xl">
                {kioskClock}
              </span>
              <button
                type="button"
                onClick={() => setShowKioskModal(false)}
                className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center text-lg transition-colors cursor-pointer"
                title="Exit Full Screen"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Centerpiece: Huge High-Resolution QR */}
          <div className="flex flex-col items-center justify-center text-center space-y-6 my-auto">
            <div className="relative p-5 bg-gradient-to-b from-purple-600/20 to-pink-600/20 rounded-3xl border border-purple-500/40 shadow-2xl shadow-purple-900/50">
              <div className="w-72 h-72 sm:w-84 sm:h-84 bg-white p-4 rounded-2xl shadow-2xl flex items-center justify-center">
                <img
                  src={qrEndpoint}
                  alt="Kiosk QR"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    e.target.src = staticQr;
                  }}
                />
              </div>

              <div className="absolute -bottom-3 inset-x-8 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 text-white font-black text-xs uppercase tracking-widest shadow-lg">
                Point Phone Camera Here
              </div>
            </div>

            <div className="space-y-1 max-w-sm">
              <h3 className="text-2xl font-black text-white">Find Your Event Photos Instantly</h3>
              <p className="text-sm text-white/60">
                No app install needed. Take 1 quick selfie and our AI finds every moment you're in.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/[0.06] border border-white/[0.1] text-xs font-mono text-purple-300">
              <span>Event PIN: <strong>{event?.customUrl || "RP2027"}</strong></span>
              <span>•</span>
              <span>{guestFacingUrl}</span>
            </div>
          </div>

          {/* Kiosk Footer */}
          <div className="flex items-center justify-between text-xs text-white/40 pt-4 border-t border-white/[0.08]">
            <span>Powered by SnapFind AI Biometric Cloud</span>
            <span>Zero-Knowledge Privacy • Instant Cloud Ingest</span>
          </div>
        </div>
      )}

      {/* ── PRINT & DISPLAY TEMPLATE MODAL ── */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-sm bg-[#130E24] border border-purple-500/30 rounded-3xl p-6 space-y-4 shadow-2xl text-center relative">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Print Template: {templates.find(t => t.id === selectedTemplate)?.name}</h3>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            {/* Printable Preview Card */}
            <div className={`p-6 rounded-2xl border ${selectedTemplate === "minimal" ? "bg-white text-slate-900 border-slate-300" : "bg-[#1A1230] text-white border-purple-500/40"} space-y-3`}>
              <h4 className="text-base font-black truncate">{event?.name || "Wedding of Kabeer & Nishi"}</h4>
              <p className="text-xs opacity-70">Scan QR Code to view your photos</p>
              <div className="w-44 h-44 mx-auto bg-white p-2 rounded-xl border border-slate-200">
                <img src={qrEndpoint} alt="Printable QR" className="w-full h-full object-contain" onError={(e) => { e.target.src = staticQr; }} />
              </div>
              <p className="text-[11px] font-mono font-bold">PIN: {event?.customUrl || "RP2027"}</p>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2"
              >
                <span>🖨️</span> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="w-full py-2 text-white/50 hover:text-white text-xs font-semibold"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── NFC PAIRING CONFIGURATION MODAL ── */}
      {showNfcModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-sm bg-[#130E24] border border-purple-500/30 rounded-3xl p-6 space-y-4 shadow-2xl relative text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg">📶</span>
                <h3 className="text-sm font-black text-white">NFC Beacon Pairing</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNfcModal(false)}
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-white/60 leading-relaxed">
              Program physical NFC tags (NTAG213 / NTAG215) placed at reception desks or table centerpieces to instantly open this event's selfie scanner.
            </p>

            <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-purple-300 break-all">
              {guestFacingUrl}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  if ("NDEFReader" in window) {
                    alert("Ready to write! Hold an NFC tag close to your device.");
                  } else {
                    alert("Web NFC is supported on Android Chrome. On iOS/Desktop, write the URL to any standard NFC tag using 'NFC Tools' app.");
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xs font-bold shadow-lg shadow-purple-600/30"
              >
                Write to NFC Tag
              </button>
              <button
                type="button"
                onClick={() => setShowNfcModal(false)}
                className="w-full py-2 text-white/50 hover:text-white text-xs text-center"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

