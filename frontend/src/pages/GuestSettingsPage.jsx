/**
 * Screen A11 — Guest Settings & Privacy
 * Route: /event/:customUrl/settings
 *
 * Sections:
 * 1. Guest Profile card (name, event tag, face ID, retake selfie)
 * 2. EVENT SECURITY & ACCESS — Album PIN, Auto-Purge countdown
 * 3. DISPLAY & DOWNLOADS — Appearance toggle, Notifications row, Export Quality
 * 4. BIOMETRIC PRIVACY GUARD — On-Device Engine info, Biometric Retention, Revoke CTA
 * 5. COMPLIANCE & SYSTEM — Privacy Policy, Terms of Service, Client Version
 */

import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";

// ── tiny toast ──────────────────────────────────────────────────────────────
function Toast({ message, type = "info", onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, [onDone]);
  const colors =
    type === "danger"
      ? "bg-red-500/20 border-red-400/30 text-red-300"
      : type === "success"
      ? "bg-green-500/20 border-green-400/30 text-green-300"
      : "bg-purple-500/20 border-purple-400/30 text-purple-300";
  return (
    <div
      className={`fixed top-5 left-1/2 -translate-x-1/2 z-[9999] px-5 py-3 rounded-full text-sm font-medium shadow-2xl backdrop-blur-md border flex items-center gap-2 ${colors}`}
    >
      {message}
    </div>
  );
}

// ── toggle switch ───────────────────────────────────────────────────────────
function Toggle({ value, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${
        value ? "bg-purple-500" : "bg-slate-600"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
          value ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

// ── section header ──────────────────────────────────────────────────────────
function SectionHeader({ label, badge }) {
  return (
    <div className="flex items-center justify-between px-1 mb-2 mt-6">
      <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">{label}</span>
      {badge && (
        <span className="text-[9px] font-semibold tracking-wide text-slate-400 flex items-center gap-1">
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          {badge}
        </span>
      )}
    </div>
  );
}

// ── card wrapper ────────────────────────────────────────────────────────────
function Card({ children, className = "" }) {
  return (
    <div className={`bg-white/[0.04] border border-white/[0.07] rounded-2xl overflow-hidden ${className}`}>
      {children}
    </div>
  );
}

// ── row ─────────────────────────────────────────────────────────────────────
function Row({ icon, label, sublabel, right, onClick, danger = false, noBorder = false }) {
  const Wrapper = onClick ? "button" : "div";
  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3.5 ${
        !noBorder ? "border-b border-white/[0.05]" : ""
      } ${onClick ? "hover:bg-white/[0.04] transition-colors active:bg-white/[0.07] text-left" : ""}`}
    >
      {icon && (
        <span className={`shrink-0 ${danger ? "text-red-400" : "text-slate-400"}`}>{icon}</span>
      )}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold leading-tight ${danger ? "text-red-400" : "text-white"}`}>
          {label}
        </p>
        {sublabel && (
          <p className={`text-[11px] mt-0.5 leading-snug ${danger ? "text-red-400/70" : "text-slate-400"}`}>
            {sublabel}
          </p>
        )}
      </div>
      {right && <div className="shrink-0 ml-auto">{right}</div>}
    </Wrapper>
  );
}

// ── countdown hook ──────────────────────────────────────────────────────────
function useCountdown(targetHours = 36, targetMins = 40) {
  const [display, setDisplay] = useState(`${targetHours}h ${targetMins}m`);
  useEffect(() => {
    // Real countdown from a fixed future offset; simplified for UI demo
    const end = Date.now() + (targetHours * 3600 + targetMins * 60) * 1000;
    const tick = () => {
      const diff = Math.max(0, end - Date.now());
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setDisplay(`${h}h ${m}m`);
    };
    const id = setInterval(tick, 60000);
    tick();
    return () => clearInterval(id);
  }, [targetHours, targetMins]);
  return display;
}

// ═══════════════════════════════════════════════════════════════════════════
export default function GuestSettingsPage() {
  const { customUrl } = useParams();
  const navigate = useNavigate();

  /* ── local state ────────────────────────────────────────────────────────── */
  const [darkMode, setDarkMode] = useState(true);
  const [exportQuality, setExportQuality] = useState("4K RAW / JPEG");
  const [showRevokeConfirm, setShowRevokeConfirm] = useState(false);
  const [toast, setToast] = useState(null);

  const autoPurgeCountdown = useCountdown(36, 40);

  // pull stored values
  const guestName = localStorage.getItem("snapfind_guest_name") || "Sarah Jenkins";
  const faceId = localStorage.getItem("snapfind_face_id") || "#VEC-B12-7A29";

  /* ── revoke biometrics ──────────────────────────────────────────────────── */
  function handleRevoke() {
    if (!showRevokeConfirm) {
      setShowRevokeConfirm(true);
      return;
    }
    // Clear all stored guest data
    ["snapfind_session_token", "snapfind_email", "snapfind_phone", "snapfind_guest_name", "snapfind_face_id"].forEach(
      (k) => localStorage.removeItem(k)
    );
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith("snapfind:")) localStorage.removeItem(k);
    });
    setToast({ message: "🗑 Selfie & face data permanently deleted.", type: "danger" });
    setTimeout(() => navigate("/"), 2000);
  }

  /* ── quality cycle ──────────────────────────────────────────────────────── */
  function cycleQuality() {
    setExportQuality((q) => (q === "4K RAW / JPEG" ? "1080p WebP" : "4K RAW / JPEG"));
    setToast({ message: "Export quality updated", type: "success" });
  }

  return (
    <div className="min-h-screen bg-[#0A0713] text-white selection:bg-purple-600 overflow-y-auto pb-10">
      {/* ── toast ──────────────────────────────────────────────────────────── */}
      {toast && <Toast message={toast.message} type={toast.type} onDone={() => setToast(null)} />}

      {/* ── top bar ────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-5 pt-5 pb-2">
        <button
          onClick={() => navigate(`/event/${customUrl}`)}
          className="w-9 h-9 rounded-full bg-white/[0.07] flex items-center justify-center hover:bg-white/10 transition-colors"
        >
          <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div>
          <div className="flex items-center gap-2">
            {/* SnapFind mini logo */}
            <div className="w-5 h-5 rounded-md bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center">
              <span className="text-[7px] font-black text-white">SF</span>
            </div>
            <span className="text-white text-sm font-bold tracking-tight">SnapFind AI</span>
          </div>
          <p className="text-slate-500 text-[10px] text-center mt-0.5">A11 • Guest Settings &amp; Privacy</p>
        </div>
        {/* avatar placeholder */}
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
          <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
          </svg>
        </div>
      </div>

      <div className="max-w-sm mx-auto px-4 pt-3">

        {/* ══════════════════════════════════════════════════════════════════
            GUEST PROFILE CARD
        ══════════════════════════════════════════════════════════════════ */}
        <Card className="p-4">
          <div className="flex items-center gap-3">
            {/* avatar */}
            <div className="relative">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-purple-600 to-pink-500 flex items-center justify-center">
                <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              {/* active indicator */}
              <span className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-green-400 border-2 border-[#0A0713]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-base leading-tight">{guestName}</span>
                <span className="text-[9px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/20 px-1.5 py-0.5 rounded-full">Guest</span>
              </div>
              <div className="flex items-center gap-1 mt-1">
                <svg className="w-3 h-3 text-pink-400" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
                <span className="text-slate-400 text-[11px]">TechSummit Gala 2025</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-[10px] font-mono text-slate-500 bg-white/[0.05] px-2 py-0.5 rounded-full border border-white/[0.07]">
                  {faceId}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              </div>
            </div>
            {/* retake selfie */}
            <button
              onClick={() => navigate(`/event/${customUrl}`)}
              className="shrink-0 flex items-center gap-1.5 bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] rounded-xl px-3 py-2 transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-purple-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" />
              </svg>
              <span className="text-[10px] font-semibold text-white">Retake Selfie</span>
            </button>
          </div>

          {/* face model status */}
          <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between">
            <div>
              <p className="text-[9px] font-bold tracking-widest text-slate-500 uppercase mb-0.5">Face Model Status</p>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                <span className="text-green-400 text-xs font-semibold">Active &amp; Calibrated</span>
              </div>
            </div>
            <button
              onClick={() => navigate(`/event/${customUrl}`)}
              className="text-purple-400 text-[11px] font-semibold flex items-center gap-1 hover:text-purple-300 transition-colors"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
              </svg>
              Retake Selfie
            </button>
          </div>
        </Card>

        {/* ══════════════════════════════════════════════════════════════════
            EVENT SECURITY & ACCESS
        ══════════════════════════════════════════════════════════════════ */}
        <SectionHeader label="Event Security & Access" badge="Zero-Knowledge" />
        <div className="grid grid-cols-2 gap-2.5">
          {/* Album Access */}
          <Card className="p-4 relative overflow-visible">
            <div className="flex items-start justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                <svg className="w-4 h-4 text-purple-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                </svg>
              </div>
              <span className="text-[8px] font-bold tracking-wide px-1.5 py-0.5 rounded-full bg-green-500/20 text-green-400 border border-green-500/20">
                Active
              </span>
            </div>
            <p className="text-slate-400 text-[9px] font-medium tracking-wide uppercase mb-0.5">Album Access</p>
            <p className="text-white text-lg font-bold leading-none">4-Digit PIN</p>
            <p className="text-slate-500 text-[10px] mt-1 leading-snug">Required to view master media pool</p>
          </Card>

          {/* Auto-Purge */}
          <Card className="p-4">
            <div className="flex items-start justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center">
                <svg className="w-4 h-4 text-orange-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <span className="text-[8px] font-bold tracking-wide px-1.5 py-0.5 rounded-full bg-orange-500/20 text-orange-400 border border-orange-500/20">
                Auto-Purge
              </span>
            </div>
            <p className="text-slate-400 text-[9px] font-medium tracking-wide uppercase mb-0.5">Auto-Purge In</p>
            <p className="text-white text-lg font-bold leading-none font-mono">{autoPurgeCountdown}</p>
            <p className="text-slate-500 text-[10px] mt-1 leading-snug">Host wipes on Oct 26, 2025</p>
          </Card>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            DISPLAY & DOWNLOADS
        ══════════════════════════════════════════════════════════════════ */}
        <SectionHeader label="Display & Downloads" />
        <Card>
          {/* Appearance */}
          <Row
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            }
            label="Appearance"
            sublabel="Deep Dark OLED Mode"
            right={<Toggle value={darkMode} onChange={setDarkMode} />}
          />
          {/* Notifications */}
          <Row
            onClick={() => navigate(`/event/${customUrl}/notifications`)}
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            }
            label="Notifications"
            sublabel="Instant Match Alerts (Push & Email)"
            right={
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold text-green-400 bg-green-500/15 border border-green-500/20 px-2 py-0.5 rounded-full">Active</span>
                <svg className="w-3.5 h-3.5 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </div>
            }
          />
          {/* Original Export Quality */}
          <Row
            noBorder
            onClick={cycleQuality}
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            }
            label="Original Export Quality"
            sublabel="Uncompressed gallery assets"
            right={
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-purple-300 bg-purple-500/15 border border-purple-500/20 px-2 py-0.5 rounded-full whitespace-nowrap">
                  {exportQuality}
                </span>
                <svg className="w-3.5 h-3.5 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </div>
            }
          />
        </Card>

        {/* ══════════════════════════════════════════════════════════════════
            BIOMETRIC PRIVACY GUARD
        ══════════════════════════════════════════════════════════════════ */}
        <SectionHeader label="Biometric Privacy Guard" badge="Zero Sharing" />
        <Card>
          {/* On-Device Privacy Engine */}
          <div className="px-4 py-4 border-b border-white/[0.05]">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-700 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div>
                <p className="text-white text-sm font-bold leading-tight">On-Device Privacy Engine</p>
                <p className="text-slate-400 text-[11px] mt-1 leading-relaxed">
                  Your 512-point facial vector is mathematically encoded and never stored as raw imagery. Encrypted in volatile host RAM, it self-destructs upon event conclusion.
                </p>
              </div>
            </div>
          </div>

          {/* Biometric Retention Guarantee */}
          <div className="px-4 py-3.5 border-b border-white/[0.05]">
            <div className="flex items-start gap-3">
              <svg className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><polyline points="9 12 11 14 15 10" />
              </svg>
              <div>
                <p className="text-white text-xs font-semibold">Biometric Retention Guarantee</p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-snug">
                  100% Zero 3rd-party brokers, no public index catalogs.
                </p>
              </div>
            </div>
          </div>

          {/* Revoke Biometrics Warning */}
          <div className="px-4 py-3.5 border-b border-white/[0.05]">
            <div className="flex items-start gap-2 mb-3">
              <svg className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <div>
                <p className="text-amber-400 text-xs font-bold">Revoke Biometrics Now</p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-snug">
                  Instantly removes your face vector from host memory and detaches all 42 matched gallery photos from your feed.
                </p>
              </div>
            </div>

            {/* Revoke CTA */}
            {showRevokeConfirm && (
              <p className="text-red-400 text-[11px] text-center mb-2 font-medium">
                ⚠️ This cannot be undone. Tap again to confirm.
              </p>
            )}
            <button
              type="button"
              onClick={handleRevoke}
              className={`w-full py-3 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                showRevokeConfirm
                  ? "bg-red-600 hover:bg-red-700 shadow-lg shadow-red-900/40"
                  : "bg-red-600/80 hover:bg-red-600"
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
              </svg>
              {showRevokeConfirm ? "Confirm: Delete My Selfie & Face Data" : "Delete My Selfie & Face Data"}
            </button>
          </div>

          {/* cancel revoke if confirm mode */}
          {showRevokeConfirm && (
            <div className="px-4 py-2">
              <button
                type="button"
                onClick={() => setShowRevokeConfirm(false)}
                className="w-full text-center text-slate-500 text-xs hover:text-slate-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </Card>

        {/* ══════════════════════════════════════════════════════════════════
            COMPLIANCE & SYSTEM
        ══════════════════════════════════════════════════════════════════ */}
        <SectionHeader label="Compliance & System" />
        <Card>
          {/* Biometric Privacy Policy */}
          <Row
            onClick={() => {}}
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            }
            label="Biometric Privacy Policy"
            sublabel="GDPR / BIPA Compliant"
            right={
              <svg className="w-3.5 h-3.5 text-slate-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
            }
          />
          {/* Terms of Service */}
          <Row
            onClick={() => {}}
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
              </svg>
            }
            label="Terms of Service"
            right={
              <svg className="w-3.5 h-3.5 text-slate-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
            }
          />
          {/* Client Version */}
          <Row
            noBorder
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            }
            label="Client Version"
            right={
              <span className="text-slate-500 text-[11px] font-mono">SnapFind AI v2.4.1 (Guest Edition)</span>
            }
          />
        </Card>

        {/* ── bottom spacer for nav bar ─────────────────────────────────────── */}
        <div className="h-6" />
      </div>

      {/* ── bottom nav (settings tab highlighted) ────────────────────────── */}
      <nav className="fixed bottom-3 left-1/2 -translate-x-1/2 max-w-sm w-[92%] bg-[#120E21]/92 backdrop-blur-xl border border-white/10 rounded-full py-2.5 px-6 z-40 flex items-center justify-between text-xs shadow-2xl">
        {/* Gallery */}
        <button
          onClick={() => navigate(`/event/${customUrl}`)}
          className="flex flex-col items-center space-y-1 text-slate-400 hover:text-white transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.5 4h-5L7 7H4a2 2 0 00-2 2v9a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <span className="text-[10px]">Gallery</span>
        </button>
        {/* Favorites */}
        <button
          onClick={() => navigate(`/event/${customUrl}`)}
          className="flex flex-col items-center space-y-1 text-slate-400 hover:text-white transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0016.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 002 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
          <span className="text-[10px]">Favorites</span>
        </button>
        {/* Highlights */}
        <button
          onClick={() => navigate(`/event/${customUrl}`)}
          className="flex flex-col items-center space-y-1 text-slate-400 hover:text-white transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m12 3-1.9 5.8a2 2 0 01-1.3 1.3L3 12l5.8 1.9a2 2 0 011.3 1.3L12 21l1.9-5.8a2 2 0 011.3-1.3L21 12l-5.8-1.9a2 2 0 01-1.3-1.3Z" />
          </svg>
          <span className="text-[10px]">Highlights</span>
        </button>
        {/* Settings — active */}
        <button
          className="flex flex-col items-center space-y-1 text-purple-400 font-bold"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
          <span className="text-[10px]">Settings</span>
        </button>
      </nav>
    </div>
  );
}

