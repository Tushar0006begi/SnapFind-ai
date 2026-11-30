import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  loginAdmin,
  getAdminEvents,
  getEventDashboard,
  getEventPhotos,
  uploadEventPhotos,
  forgotPassword,
  verifyOtp,
} from "../api/client.js";

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => localStorage.getItem("snapfind_admin_token") || "");
  const [adminUser, setAdminUser] = useState(() => {
    const saved = localStorage.getItem("snapfind_admin_user");
    return saved ? JSON.parse(saved) : null;
  });

  // Login form state
  const [email, setEmail] = useState("testadmin@snapfind.ai");
  const [password, setPassword] = useState("password123");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Login UI state
  const [activeRole, setActiveRole] = useState("organizer");
  const [showPassword, setShowPassword] = useState(false);
  const [showOtpPanel, setShowOtpPanel] = useState(false);
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [otpCountdown, setOtpCountdown] = useState(42);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [otpSuccess, setOtpSuccess] = useState("");
  const otpCountdownRef = useRef(null);

  // Dashboard Data state
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [dashboardData, setDashboardData] = useState(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  // UI Navigation & Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const [activeBottomNav, setActiveBottomNav] = useState("events");
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState(null);

  // Modals & Drawers
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showFeedModal, setShowFeedModal] = useState(false);
  const [feedPhotos, setFeedPhotos] = useState([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showAlertsDrawer, setShowAlertsDrawer] = useState(false);
  const [showAnalyticsDrawer, setShowAnalyticsDrawer] = useState(false);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);

  // Batch Upload state
  const [uploadCategory, setUploadCategory] = useState("Reception");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  // New Event — navigate to wizard page
  // (state kept minimal — creation is handled by CreateEventPage.jsx)

  useEffect(() => {
    if (token) fetchEvents();
  }, [token]);

  useEffect(() => {
    if (token && selectedEventId) fetchDashboard(selectedEventId);
  }, [token, selectedEventId]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await loginAdmin({ email, password });
      setToken(res.token);
      setAdminUser({ name: res.name, email: res.email });
      localStorage.setItem("snapfind_admin_token", res.token);
      localStorage.setItem("snapfind_admin_user", JSON.stringify({ name: res.name, email: res.email }));
      localStorage.setItem("snapfind_admin_role", activeRole);
    } catch (err) {
      setLoginError(err?.response?.data?.error || "Login failed. Please check your credentials.");
    } finally {
      setLoggingIn(false);
    }
  }

  function startOtpCountdown() {
    if (otpCountdownRef.current) clearInterval(otpCountdownRef.current);
    setOtpCountdown(42);
    otpCountdownRef.current = setInterval(() => {
      setOtpCountdown((prev) => {
        if (prev <= 1) { clearInterval(otpCountdownRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  function handleOpenOtpPanel() {
    setShowOtpPanel(true);
    setOtpDigits(["", "", "", "", "", ""]);
    setOtpError("");
    setOtpSuccess("");
    forgotPassword({ email }).catch(() => {});
    startOtpCountdown();
  }

  function handleOtpDigitChange(index, value) {
    if (!/^\d?$/.test(value)) return;
    const next = [...otpDigits];
    next[index] = value;
    setOtpDigits(next);
    if (value && index < 5) document.getElementById(`otp-digit-${index + 1}`)?.focus();
  }

  function handleOtpKeyDown(index, e) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0)
      document.getElementById(`otp-digit-${index - 1}`)?.focus();
  }

  async function handleResendOtp() {
    if (otpCountdown > 0) return;
    setOtpError(""); setOtpSuccess("");
    try { await forgotPassword({ email }); startOtpCountdown(); }
    catch { setOtpError("Failed to resend OTP."); }
  }

  async function handleVerifyOtp() {
    const otp = otpDigits.join("");
    if (otp.length < 6) { setOtpError("Please enter all 6 digits."); return; }
    setOtpLoading(true); setOtpError(""); setOtpSuccess("");
    const newPassword = "TempPass" + Math.random().toString(36).slice(2, 8) + "!";
    try {
      await verifyOtp({ email, otp, newPassword });
      setOtpSuccess(`Password reset! Your temporary password: ${newPassword}`);
      clearInterval(otpCountdownRef.current);
    } catch (err) {
      setOtpError(err?.response?.data?.error || "Invalid or expired OTP.");
    } finally { setOtpLoading(false); }
  }

  function handleLogout() {
    setToken(""); setAdminUser(null);
    localStorage.removeItem("snapfind_admin_token");
    localStorage.removeItem("snapfind_admin_user");
    setDashboardData(null); setShowProfileDrawer(false);
  }

  async function fetchEvents() {
    try {
      const data = await getAdminEvents(token);
      setEvents(data);
      const rpEvent = data.find((e) => e.customUrl === "RP2027");
      if (rpEvent) setSelectedEventId(rpEvent.id);
      else if (data.length > 0 && !selectedEventId) setSelectedEventId(data[0].id);
    } catch (err) {
      if (err?.response?.status === 401) handleLogout();
    }
  }

  async function fetchDashboard(eventId) {
    setLoadingDashboard(true);
    try {
      const data = await getEventDashboard(token, eventId);
      setDashboardData(data);
    } catch (err) {
      console.error("Failed to load dashboard:", err);
    } finally { setLoadingDashboard(false); }
  }

  async function handleOpenFeed(eventId) {
    setShowFeedModal(true); setLoadingFeed(true);
    try {
      const res = await getEventPhotos(token, eventId, 0, 40);
      setFeedPhotos(res?.content || []);
    } catch (err) {
      console.error("Failed to load feed photos:", err);
    } finally { setLoadingFeed(false); }
  }

  async function handleBatchUpload(e) {
    e.preventDefault();
    if (!selectedFiles.length || !selectedEventId) return;
    setUploading(true); setUploadResult(null);
    try {
      const res = await uploadEventPhotos(token, selectedEventId, uploadCategory, selectedFiles);
      setUploadResult(`Successfully ingested ${res.succeeded}/${res.totalFiles} photos into "${uploadCategory}"!`);
      setSelectedFiles([]);
      fetchDashboard(selectedEventId);
      fetchEvents();
    } catch (err) {
      setUploadResult(`Error: ${err?.response?.data?.error || err.message}`);
    } finally { setUploading(false); }
  }

  function handleCopyShareLink(url) {
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  // Computed event references (prefer RP2027, else first real event from DB)
  const liveEvent = events.find((e) => e.customUrl === "RP2027") || events[0] || {
    id: "6b880ebf-cd86-4922-b731-566d6ac02287",
    name: "Wedding of Kabeer & Nishi",
    customUrl: "RP2027",
    guestUrl: "http://localhost:5173/event/RP2027",
    eventDate: "2026-12-04",
    photoCount: 40,
    description: "Betalbatim Beach, South Goa",
    categories: ["Haldi", "Mehendi", "Reception"],
  };

  const draftEvent = {
    id: "draft-1", name: "Kabeer & Nishi VIP Sundowner After-Party",
    customUrl: "KN-AFTER", eventDate: "2026-12-06", photoCount: 0,
    description: "Palace Hotel & Rooftop Lounge", modifiedTime: "Modified 4h ago",
  };

  const { photoManagement, analytics } = dashboardData || {};
  const totalPhotosCount = photoManagement?.totalPhotos || liveEvent.photoCount || 40;
  const totalGuestsCount = analytics?.totalGuests || 65;

  // ── LOGIN VIEW ──────────────────────────────────────────────────
  if (!token) {
    return (
      <div className="min-h-screen bg-[#0A0713] text-white flex items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-purple-700/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-pink-700/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="w-full max-w-md z-10 space-y-4">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl shadow-lg shadow-purple-500/40">📸</div>
            <div className="flex items-center justify-center gap-2 mt-2">
              <span className="text-white font-bold text-xl">SnapFind AI</span>
              <span className="px-2 py-0.5 rounded-full bg-purple-600/80 text-purple-200 text-[10px] font-semibold tracking-wider">PRO CREW</span>
            </div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-white/40 font-medium">Organizer &amp; Crew Portal</p>
            <p className="text-sm text-white/50 italic">"One Selfie. Every Memory."</p>
          </div>
          <div className="bg-white/[0.04] border border-white/[0.07] rounded-2xl p-6 space-y-5">
            <div className="flex p-1 bg-white/[0.05] rounded-full">
              {["organizer","studio_lead"].map((role) => (
                <button key={role} type="button" onClick={() => setActiveRole(role)}
                  className={`flex-1 py-2 rounded-full text-sm font-medium transition-all flex items-center justify-center gap-1.5 ${activeRole === role ? "bg-[#1e1030] text-white shadow" : "text-white/40 hover:text-white/60"}`}>
                  {role === "organizer" ? <><span>■</span> Organizer</> : <><span>📷</span> Studio Lead</>}
                </button>
              ))}
            </div>
            {loginError && <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs">{loginError}</div>}
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between"><label className="text-xs font-medium text-white/70">Work Email</label><span className="text-[11px] text-white/30">Single Sign-On Enabled</span></div>
                <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30 text-sm">@</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="alex.morgan@studiopro.io" className="w-full bg-white/[0.06] border border-white/[0.08] rounded-xl pl-8 pr-4 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/60 transition-colors" /></div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-medium text-white/70">Studio Password</label>
                  <div className="flex items-center gap-2">
                    <button type="button" className="text-[11px] text-white/30 hover:text-white/60 transition-colors" onClick={handleOpenOtpPanel}>Forgot password?</button>
                    <button type="button" onClick={handleOpenOtpPanel} className="px-2.5 py-0.5 rounded-full bg-purple-600/80 text-purple-200 text-[10px] font-semibold hover:bg-purple-500/80 transition-colors">OTP Reset</button>
                  </div>
                </div>
                <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30 text-sm">🔒</span>
                  <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full bg-white/[0.06] border border-white/[0.08] rounded-xl pl-8 pr-10 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/60 transition-colors" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 text-sm">{showPassword ? "🙈" : "👁"}</button>
                </div>
              </div>
              <button type="submit" disabled={loggingIn} className="w-full py-3 px-4 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-full text-sm transition-all shadow-lg shadow-purple-500/25 disabled:opacity-50">
                {loggingIn ? "Authenticating…" : "Log In to Studio →"}
              </button>
            </form>
          </div>
          {showOtpPanel && (
            <div className="bg-white/[0.04] border border-white/[0.07] rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div><h3 className="text-sm font-bold text-white">🔒 Reset Password • OTP Verification</h3><p className="text-[11px] text-white/40 mt-1">Enter the 6-digit token sent to your studio email.</p></div>
                <button type="button" onClick={() => { setShowOtpPanel(false); clearInterval(otpCountdownRef.current); }} className="text-white/30 hover:text-white/70 text-lg leading-none ml-2">×</button>
              </div>
              <div className="flex gap-2 justify-center">
                {otpDigits.map((digit, i) => (
                  <input key={i} id={`otp-digit-${i}`} type="text" inputMode="numeric" maxLength={1} value={digit}
                    onChange={(e) => handleOtpDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    className="w-10 h-12 bg-white/[0.06] border border-white/[0.1] rounded-xl text-center text-white text-lg font-bold focus:outline-none focus:border-purple-500/70 transition-colors" />
                ))}
              </div>
              {otpError && <p className="text-xs text-rose-400 text-center">{otpError}</p>}
              {otpSuccess && <p className="text-xs text-emerald-400 text-center">{otpSuccess}</p>}
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={handleResendOtp} disabled={otpCountdown > 0} className={`text-xs transition-colors ${otpCountdown > 0 ? "text-white/30 cursor-default" : "text-purple-400 hover:text-purple-300"}`}>
                  {otpCountdown > 0 ? `Resend code (${otpCountdown}s)` : "Resend code"}
                </button>
                <button type="button" onClick={handleVerifyOtp} disabled={otpLoading} className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xs font-semibold rounded-full disabled:opacity-50">
                  {otpLoading ? "Verifying…" : "Verify & Set Password"}
                </button>
              </div>
            </div>
          )}
          <div className="text-center space-y-1">
            <p className="text-[11px] text-white/30">🛡 256-Bit Encrypted • SOC2 Type II Certified</p>
            <p className="text-[10px] text-white/20">● Node US-East (Virginia)  •  v2.8.4-pro</p>
          </div>
        </div>
      </div>
    );
  }

  // ── AUTHENTICATED DASHBOARD VIEW ───────────────────────────────
  return (
    <div className="min-h-screen bg-[#0A0713] text-white flex flex-col pb-28 relative overflow-x-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[650px] h-[340px] bg-purple-700/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-96 right-0 w-80 h-80 bg-pink-600/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md mx-auto px-4 pt-5 space-y-5">

        {/* ── Header ── */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x="3" y="3" width="18" height="18" rx="5" strokeWidth="2"/>
                <circle cx="12" cy="12" r="3.5" strokeWidth="2"/>
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base tracking-tight text-white">SnapFind</span>
                <span className="text-purple-400 font-extrabold text-base">AI</span>
              </div>
              <p className="text-[10px] uppercase font-bold tracking-[0.2em] text-purple-300/80 -mt-0.5">ORGANIZER</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => setShowAlertsDrawer(true)}
              className="relative w-9 h-9 rounded-full bg-white/[0.05] border border-white/[0.08] hover:bg-white/[0.1] flex items-center justify-center transition-colors text-white/80">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
              </svg>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-pink-500 ring-2 ring-[#0A0713] animate-pulse" />
            </button>
            <button type="button" onClick={() => setShowProfileDrawer(true)}
              className="w-9 h-9 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-600 text-white font-bold flex items-center justify-center text-xs ring-2 ring-purple-400/40 shadow-sm transition-transform active:scale-95">
              {adminUser?.name?.charAt(0) || "A"}
            </button>
          </div>
        </header>

        {/* ── Overview Hero Card ── */}
        <div className="bg-gradient-to-b from-[#1C1335]/90 to-[#120B22]/90 border border-white/[0.09] rounded-3xl p-5 shadow-2xl relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-purple-600/25 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-4">
            <div>
              <p className="text-[10px] uppercase font-bold tracking-widest text-white/40">DASHBOARD OVERVIEW</p>
              <div className="flex items-center gap-2 mt-0.5">
                <h1 className="text-xl font-black text-white tracking-tight">Welcome back, {adminUser?.name?.split(" ")[0] || "Alex"}</h1>
                <span className="text-sm">✨</span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pink-500/10 border border-pink-500/30 text-[11px] font-semibold text-pink-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse"/>● Active Events
                </span>
                <span className="text-[11px] text-white/60 font-medium">{totalPhotosCount} Photos Live</span>
              </div>
            </div>
            <div className="bg-[#0D071A]/80 border border-white/[0.07] rounded-2xl p-3 grid grid-cols-3 divide-x divide-white/[0.07]">
              <div className="text-center px-1"><p className="text-[11px] text-white/40 font-medium">👥 Guests</p><p className="text-base font-extrabold text-white mt-0.5">{totalGuestsCount}</p></div>
              <div className="text-center px-1"><p className="text-[11px] text-white/40 font-medium">🎯 Matches</p><p className="text-base font-extrabold text-purple-300 mt-0.5">99.4%</p></div>
              <div className="text-center px-1"><p className="text-[11px] text-white/40 font-medium">⚡ Speed</p><p className="text-base font-extrabold text-white mt-0.5">180ms</p></div>
            </div>
          </div>
        </div>

        {/* ── Search Bar ── */}
        <div className="relative">
          <svg className="w-4 h-4 text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" strokeWidth="2"/><path strokeLinecap="round" strokeWidth="2" d="M21 21l-4.35-4.35"/>
          </svg>
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events by name or venue..."
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-2xl py-3 pl-10 pr-4 text-xs text-white placeholder-white/30 focus:outline-none focus:border-purple-500/60 transition-all" />
        </div>

        {/* ── Filter Pills ── */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
          {[{ id:"all", label:"All (2)" },{ id:"live", label:"Live Now (1)" },{ id:"draft", label:"Draft (1)" }].map((tab) => (
            <button key={tab.id} type="button" onClick={() => setFilterTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${filterTab === tab.id ? "bg-purple-600 text-white shadow-lg shadow-purple-600/40 ring-1 ring-purple-400/50" : "bg-white/[0.04] text-white/60 hover:text-white border border-white/[0.06]"}`}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── EVENT CARDS ── */}
        <div className="space-y-4 pt-1">

          {/* CARD 1 — LIVE: Wedding of Kabeer & Nishi */}
          {(filterTab === "all" || filterTab === "live") && (!searchQuery || liveEvent.name.toLowerCase().includes(searchQuery.toLowerCase())) && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-3xl overflow-hidden shadow-2xl hover:border-purple-500/30 transition-all duration-300">
              {/* Hero Image */}
              <div className="relative h-44 w-full bg-slate-900 overflow-hidden">
                <img src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=1000" alt="Wedding" className="w-full h-full object-cover brightness-[0.8] hover:scale-105 transition-transform duration-700"/>
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E091C] via-black/20 to-black/60"/>
                <div className="absolute top-3 left-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-pink-500/40 text-[11px] font-bold text-pink-300">
                    <span className="w-2 h-2 rounded-full bg-pink-500 shadow-[0_0_8px_#ec4899] animate-pulse"/>LIVE • Real-Time Ingest
                  </span>
                </div>
                <div className="absolute bottom-3 left-4 right-4 flex items-center text-[11px] text-white/80 font-medium">
                  <span>📅 Dec 04, 2026</span><span className="mx-2 text-white/40">•</span><span className="truncate">📍 Betalbatim Beach, South Goa</span>
                </div>
              </div>

              <div className="p-4 space-y-3.5">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-white tracking-tight">{liveEvent.name}</h2>
                    <p className="text-[11px] text-purple-300/70 font-medium mt-0.5">Biometric cluster auto-sync active</p>
                  </div>
                  <div className="relative">
                    <button type="button" onClick={() => setActiveMenuId(activeMenuId === liveEvent.id ? null : liveEvent.id)}
                      className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center transition-colors">⋮</button>
                    {activeMenuId === liveEvent.id && (
                      <div className="absolute right-0 top-8 w-44 bg-[#181128] border border-white/[0.1] rounded-2xl p-1.5 shadow-2xl z-20 space-y-0.5 text-xs">
                        <Link to={`/admin/events/${liveEvent.customUrl}/qr`} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.08] text-white/80 hover:text-white flex items-center gap-2"><span>📱</span> Event Detail &amp; QR Kiosk</Link>
                        <Link to={`/event/${liveEvent.customUrl}`} target="_blank" className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.08] text-white/80 hover:text-white flex items-center gap-2 block"><span>🌐</span> Public Gallery</Link>
                        <button type="button" onClick={() => { setShowAnalyticsDrawer(true); setActiveMenuId(null); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.08] text-white/80 hover:text-white flex items-center gap-2"><span>📊</span> Analytics</button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-white/[0.02] border border-white/[0.06] rounded-2xl py-2 px-3 text-center">
                  <div><p className="text-[10px] text-white/40 uppercase font-semibold">📷 Photos</p><p className="text-xs font-bold text-white mt-0.5">{totalPhotosCount}</p></div>
                  <div><p className="text-[10px] text-white/40 uppercase font-semibold">👥 Guests</p><p className="text-xs font-bold text-white mt-0.5">{totalGuestsCount}</p></div>
                  <div><p className="text-[10px] text-white/40 uppercase font-semibold">🎯 Match</p><p className="text-xs font-bold text-purple-300 mt-0.5">99.4%</p></div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <Link to={`/admin/events/${liveEvent.customUrl}/qr`} className="py-2.5 px-2 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-2xl text-xs font-semibold text-white/90 text-center flex items-center justify-center gap-1.5 transition-colors"><span>🪪</span> Live Kiosk</Link>
                  <button type="button" onClick={() => { setSelectedEventId(liveEvent.id); setShowUploadModal(true); }} className="py-2.5 px-2 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-2xl text-xs font-semibold text-white/90 text-center flex items-center justify-center gap-1.5 transition-colors cursor-pointer"><span>☁️</span> Upload</button>
                  <button type="button" onClick={() => handleOpenFeed(liveEvent.id)} className="py-2.5 px-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 rounded-2xl text-xs font-bold text-white text-center flex items-center justify-center gap-1 shadow-lg shadow-purple-600/30 transition-all cursor-pointer">View Feed →</button>
                </div>
              </div>
            </div>
          )}



          {/* CARD 3 — DRAFT */}
          {(filterTab === "all" || filterTab === "draft") && (!searchQuery || draftEvent.name.toLowerCase().includes(searchQuery.toLowerCase())) && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-3xl p-4 space-y-3 hover:border-purple-500/30 transition-all duration-300">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/[0.05] text-white/50 font-medium border border-white/[0.06]">● DRAFT • Unpublished</span>
                <span className="text-white/40 text-[10px] font-mono">{draftEvent.modifiedTime}</span>
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white tracking-tight">{draftEvent.name}</h3>
                <div className="flex items-center gap-2 text-[11px] text-white/40 mt-1">
                  <span>📅 {draftEvent.eventDate}</span><span>•</span><span>🏢 {draftEvent.description}</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
                <span className="text-[11px] text-white/40 flex items-center gap-1.5"><span>📝</span> Draft settings saved • 0 Photos</span>
                <button type="button" onClick={() => navigate("/admin/create-event")} className="px-3.5 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-xs font-semibold text-white/90 transition-colors">Resume →</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── FAB New Event ── */}
      <button type="button" onClick={() => navigate("/admin/create-event")}
        className="fixed bottom-20 right-5 z-40 bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-500 hover:to-pink-400 text-white font-extrabold py-3 px-5 rounded-full shadow-2xl shadow-purple-600/50 flex items-center gap-2 cursor-pointer transition-all hover:scale-105 active:scale-95 text-xs">
        <span className="text-base font-black">+</span> New Event
      </button>

      {/* ── Bottom Nav ── */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#0E091C]/95 backdrop-blur-xl border-t border-white/[0.08] py-2 px-6">
        <div className="max-w-md mx-auto flex items-center justify-between text-[10px] font-bold">
          {[
            { id: "events", label: "Events", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" strokeWidth="2"/><path strokeWidth="2" d="M16 2v4M8 2v4M3 10h18"/></svg>, action: () => setActiveBottomNav("events") },
            { id: "upload", label: "Upload", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>, action: () => { setActiveBottomNav("upload"); setSelectedEventId(liveEvent.id); setShowUploadModal(true); } },
            { id: "analytics", label: "Analytics", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>, action: () => { setActiveBottomNav("analytics"); setShowAnalyticsDrawer(true); } },
            { id: "alerts", label: "Alerts", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>, action: () => { setActiveBottomNav("alerts"); setShowAlertsDrawer(true); } },
            { id: "profile", label: "Profile", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4" strokeWidth="2"/><path strokeLinecap="round" strokeWidth="2" d="M4 21v-2a4 4 0 014-4h8a4 4 0 014 4v2"/></svg>, action: () => { setActiveBottomNav("profile"); setShowProfileDrawer(true); } },
          ].map((item) => (
            <button key={item.id} type="button" onClick={item.action}
              className={`flex flex-col items-center gap-1 transition-colors cursor-pointer ${activeBottomNav === item.id ? "text-purple-400" : "text-white/40 hover:text-white/70"}`}>
              {item.icon}<span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* ══ MODALS & DRAWERS ══ */}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#130E24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2"><span>☁️</span> Upload Event Photos</h3>
                <p className="text-xs text-white/50 mt-0.5">Target: <span className="text-purple-300 font-semibold">{liveEvent.name}</span></p>
              </div>
              <button type="button" onClick={() => { setShowUploadModal(false); setUploadResult(null); }} className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center">✕</button>
            </div>
            {uploadResult && (
              <div className={`p-3 rounded-2xl text-xs font-medium border ${uploadResult.startsWith("Successfully") ? "bg-emerald-950/70 border-emerald-800 text-emerald-300" : "bg-rose-950/70 border-rose-800 text-rose-300"}`}>{uploadResult}</div>
            )}
            <form onSubmit={handleBatchUpload} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-white/70">Ceremony / Category</label>
                <div className="grid grid-cols-3 gap-2">
                  {["Haldi", "Mehendi", "Reception"].map((cat) => (
                    <button key={cat} type="button" onClick={() => setUploadCategory(cat)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${uploadCategory === cat ? "bg-purple-600 text-white shadow-md ring-1 ring-purple-400" : "bg-white/[0.04] text-white/60 hover:text-white border border-white/[0.06]"}`}>
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-white/70">Select Photos</label>
                <div className="border-2 border-dashed border-white/10 hover:border-purple-500/50 rounded-2xl p-6 text-center bg-white/[0.02] transition-colors relative cursor-pointer">
                  <input type="file" multiple accept="image/*" onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                  <div className="space-y-1 text-white/50">
                    <span className="text-3xl block">📸</span>
                    <p className="text-xs font-semibold text-white/80">Tap or drag photos here</p>
                    <p className="text-[10px] text-white/40">JPG, PNG • Up to 25MB each</p>
                  </div>
                </div>
                {selectedFiles.length > 0 && <p className="text-xs text-purple-300 font-bold text-center">✓ {selectedFiles.length} file(s) selected</p>}
              </div>
              <button type="submit" disabled={uploading || selectedFiles.length === 0} className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-2xl text-xs shadow-lg disabled:opacity-40">
                {uploading ? "Ingesting & Face Indexing…" : `Ingest ${selectedFiles.length} Photos →`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Feed Modal */}
      {showFeedModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#130E24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2"><span>📸</span> Live Photo Feed</h3>
                <p className="text-xs text-white/50">{liveEvent.name} • {feedPhotos.length} photos indexed</p>
              </div>
              <button type="button" onClick={() => setShowFeedModal(false)} className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center">✕</button>
            </div>
            {loadingFeed ? (
              <div className="py-16 text-center text-xs text-white/50 space-y-2">
                <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto"/>
                <p>Loading event photos from cloud…</p>
              </div>
            ) : feedPhotos.length === 0 ? (
              <div className="py-12 text-center text-xs text-white/40 space-y-1"><span className="text-2xl block">📁</span><p>No photos ingested yet.</p></div>
            ) : (
              <div className="overflow-y-auto pr-1 max-h-[60vh]">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {feedPhotos.map((photo) => (
                    <div key={photo.id} className="group relative rounded-2xl overflow-hidden bg-black/40 border border-white/[0.08] aspect-square">
                      <img src={photo.thumbnailUrl || photo.fullUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"/>
                      <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[10px]">
                        <span className="px-1.5 py-0.5 rounded-full bg-purple-900/80 text-purple-200 font-bold">{photo.category || "General"}</span>
                        <span className={`font-semibold ${photo.processingStatus === "DONE" ? "text-emerald-400" : photo.processingStatus === "FAILED" ? "text-rose-400" : "text-amber-400"}`}>
                          {photo.processingStatus === "DONE" ? "✓ AI" : photo.processingStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs">
              <span className="text-white/40">Biometric FAISS index active</span>
              <button type="button" onClick={() => handleOpenFeed(liveEvent.id)} className="text-purple-400 hover:text-purple-300 font-bold">↻ Refresh</button>
            </div>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-[#130E24] border border-white/10 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Event QR &amp; Guest Access</h3>
              <button type="button" onClick={() => setShowQrModal(false)} className="text-white/40 hover:text-white text-lg leading-none">✕</button>
            </div>
            <div className="w-48 h-48 mx-auto bg-white p-3 rounded-2xl shadow-xl flex items-center justify-center">
              <img src="/RP2027.png" alt="QR Code" className="w-full h-full object-contain" onError={(e) => { e.target.src = "/qr/RP2027.png"; }}/>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-white">{liveEvent.name}</p>
              <p className="text-xs text-purple-300 font-mono font-bold">Code: {liveEvent.customUrl}</p>
            </div>
            <div className="space-y-2 pt-2">
              <button type="button" onClick={() => handleCopyShareLink(`${window.location.origin}/event/${liveEvent.customUrl}`)} className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30">
                {copiedLink ? "✓ Link Copied!" : "Copy Guest Link"}
              </button>
              <Link to={`/event/${liveEvent.customUrl}`} target="_blank" className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-white/80 font-bold text-xs block">Open Gallery →</Link>
            </div>
          </div>
        </div>
      )}

      {/* Analytics Drawer */}
      {showAnalyticsDrawer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#130E24] border-t border-x border-white/10 rounded-t-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2"><span>📊</span> Live Analytics</h3>
              <button type="button" onClick={() => setShowAnalyticsDrawer(false)} className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Total Photos", value: totalPhotosCount, sub: "38 Processed", color: "text-white", accent: "text-emerald-400" },
                { label: "Active Guests", value: totalGuestsCount, sub: "65 Scans & Queries", color: "text-purple-300", accent: "text-purple-400" },
                { label: "Match Rate", value: "99.4%", sub: "Avg 180ms latency", color: "text-pink-300", accent: "text-white/40" },
                { label: "Notifications", value: analytics?.totalNotificationsSent || 14, sub: "Push / SMS sent", color: "text-white", accent: "text-emerald-400" },
              ].map((stat) => (
                <div key={stat.label} className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-4">
                  <p className="text-[10px] text-white/40 uppercase font-bold">{stat.label}</p>
                  <p className={`text-2xl font-black mt-1 ${stat.color}`}>{stat.value}</p>
                  <span className={`text-[10px] font-semibold mt-1 block ${stat.accent}`}>{stat.sub}</span>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setShowAnalyticsDrawer(false)} className="w-full py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-xs font-bold text-white">Close</button>
          </div>
        </div>
      )}

      {/* Alerts Drawer */}
      {showAlertsDrawer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#130E24] border-t border-x border-white/10 rounded-t-3xl p-6 space-y-4 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2"><span>🔔</span> Alerts &amp; Activity</h3>
              <button type="button" onClick={() => setShowAlertsDrawer(false)} className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center">✕</button>
            </div>
            <div className="space-y-2">
              {[
                { icon: "✨", bg: "bg-purple-600/30", title: "New Photo Ingest Complete", sub: "ktm_friends.jpg processed • 2 faces matched", time: "Just now" },
                { icon: "👥", bg: "bg-pink-600/30", title: "Guest Selfie Match", sub: "Sarah Jenkins accessed personalized gallery", time: "12m ago" },
                { icon: "🛡️", bg: "bg-emerald-600/30", title: "Biometric Cluster Healthy", sub: "FAISS index synced across 40 photos", time: "1h ago" },
              ].map((alert) => (
                <div key={alert.title} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center gap-3">
                  <span className={`w-8 h-8 rounded-full ${alert.bg} flex items-center justify-center text-sm`}>{alert.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{alert.title}</p>
                    <p className="text-[10px] text-white/40">{alert.sub}</p>
                  </div>
                  <span className="text-[10px] text-white/30 font-mono">{alert.time}</span>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setShowAlertsDrawer(false)} className="w-full py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-xs font-bold text-white">Dismiss All</button>
          </div>
        </div>
      )}

      {/* Profile Drawer */}
      {showProfileDrawer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#130E24] border-t border-x border-white/10 rounded-t-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Organizer Profile</h3>
              <button type="button" onClick={() => setShowProfileDrawer(false)} className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center">✕</button>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-600 text-white font-black text-lg flex items-center justify-center ring-2 ring-purple-400/40">
                {adminUser?.name?.charAt(0) || "A"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-white truncate">{adminUser?.name || "Admin User"}</p>
                <p className="text-xs text-white/40 truncate">{adminUser?.email || "admin@snapfind.ai"}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-purple-900/60 text-purple-200 text-[10px] font-bold border border-purple-700/50">Role: Organizer</span>
              </div>
            </div>
            <button type="button" onClick={handleLogout} className="w-full py-3 rounded-2xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 font-bold text-xs border border-rose-500/30 transition-colors flex items-center justify-center gap-2">
              <span>🚪</span> Sign Out of Studio
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
