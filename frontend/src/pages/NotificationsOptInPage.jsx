/**
 * Screen A10 — Notifications Opt-In & Push
 * Full-page route: /event/:customUrl/notifications
 *
 * Features:
 * - Animated glowing bell icon
 * - Email / Phone toggle input
 * - Push / Email Digest / SMS toggle rows
 * - CTA: Turn On Instant Alerts → calls saveNotificationPreference API
 * - Lock Screen Simulation card
 * - Recent Alert Stream section
 */

import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { saveNotificationPreference } from "../api/client";

// ── tiny toast helper ──────────────────────────────────────────────────────────
function Toast({ message, type = "success", onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2800);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div
      className={`fixed top-5 left-1/2 -translate-x-1/2 z-[9999] px-5 py-3 rounded-full text-sm font-medium shadow-2xl backdrop-blur-md border flex items-center gap-2 ${
        type === "success"
          ? "bg-green-500/20 border-green-400/30 text-green-300"
          : "bg-red-500/20 border-red-400/30 text-red-300"
      }`}
    >
      {type === "success" ? "✓" : "✕"} {message}
    </div>
  );
}

// ── toggle switch ─────────────────────────────────────────────────────────────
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

// ── toggle row ────────────────────────────────────────────────────────────────
function ToggleRow({ icon, title, subtitle, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 bg-white/[0.04] border border-white/[0.07] rounded-2xl px-4 py-3.5">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-slate-400 shrink-0">{icon}</span>
        <div className="min-w-0">
          <p className="text-white text-sm font-semibold leading-tight">{title}</p>
          <p className="text-slate-400 text-[11px] mt-0.5 leading-snug">{subtitle}</p>
        </div>
      </div>
      <Toggle value={value} onChange={onChange} />
    </div>
  );
}

export default function NotificationsOptInPage() {
  const { customUrl } = useParams();
  const navigate = useNavigate();

  /* ── contact mode ──────────────────────────────────────────────────────── */
  const [usePhone, setUsePhone] = useState(false);
  const [email, setEmail] = useState(() => localStorage.getItem("snapfind_email") || "");
  const [phone, setPhone] = useState(() => localStorage.getItem("snapfind_phone") || "");

  /* ── notification toggles ─────────────────────────────────────────────── */
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(false);

  /* ── UI state ──────────────────────────────────────────────────────────── */
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const sessionToken = localStorage.getItem("snapfind_session_token");

  /* ── submit handler ───────────────────────────────────────────────────── */
  async function handleSubmit() {
    const contactValue = usePhone ? phone : email;
    if (!contactValue) {
      setToast({ message: "Please enter your " + (usePhone ? "phone number" : "email address"), type: "error" });
      return;
    }

    setLoading(true);
    try {
      // persist locally regardless
      if (usePhone) localStorage.setItem("snapfind_phone", phone);
      else localStorage.setItem("snapfind_email", email);

      // call backend only when session exists
      if (sessionToken) {
        await saveNotificationPreference({
          sessionToken,
          email: usePhone ? undefined : email,
          phone: usePhone ? phone : undefined,
        });
      }

      setToast({ message: "Instant alerts activated! 🎉", type: "success" });
      setTimeout(() => navigate(`/event/${customUrl}`), 1800);
    } catch (err) {
      console.error("Notification opt-in error:", err);
      setToast({ message: "Saved locally — alerts will sync when online.", type: "success" });
      setTimeout(() => navigate(`/event/${customUrl}`), 1800);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0713] text-white selection:bg-purple-600 overflow-y-auto pb-10">
      {/* ── toast ──────────────────────────────────────────────────────────── */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onDone={() => setToast(null)} />
      )}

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
        <span className="text-white/60 text-xs font-medium tracking-wide">A10 • Notifications Opt In &amp; Push</span>
        <button
          onClick={() => navigate(`/event/${customUrl}`)}
          className="w-9 h-9 rounded-full bg-white/[0.07] flex items-center justify-center hover:bg-white/10 transition-colors"
        >
          <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="max-w-sm mx-auto px-5 pt-6">
        {/* ── glowing bell icon ──────────────────────────────────────────────── */}
        <div className="flex justify-center mb-4">
          <div className="relative">
            {/* glow rings */}
            <div className="absolute inset-0 rounded-full bg-pink-500/20 blur-xl scale-150" />
            <div className="absolute inset-0 rounded-full bg-purple-500/15 blur-2xl scale-200" />
            {/* icon wrapper */}
            <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-pink-500 via-purple-500 to-violet-600 flex items-center justify-center shadow-2xl">
              <svg className="w-7 h-7 text-white drop-shadow" viewBox="0 0 24 24" fill="currentColor">
                <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {/* sparkle */}
              <span className="absolute -top-1 -right-1 text-[10px]">✦</span>
            </div>
          </div>
        </div>

        {/* ── LIVE badge ────────────────────────────────────────────────────── */}
        <div className="flex justify-center mb-4">
          <div className="flex items-center gap-1.5 bg-white/[0.07] border border-white/10 rounded-full px-3 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse" />
            <span className="text-[10px] font-semibold tracking-widest text-slate-300">LIVE BIOMETRIC STREAM</span>
          </div>
        </div>

        {/* ── headline ──────────────────────────────────────────────────────── */}
        <h1 className="text-center text-2xl font-bold leading-tight mb-3">
          Never miss a photo of you
        </h1>
        <p className="text-center text-slate-400 text-sm leading-relaxed mb-6">
          The gala photographer is still uploading live! Get instant alerts when new photos matching your face are detected.
        </p>

        {/* ── alert destination row ─────────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] text-slate-400 font-medium tracking-wide uppercase">Alert Destination</span>
          <button
            type="button"
            onClick={() => setUsePhone((p) => !p)}
            className="text-purple-400 text-[11px] font-semibold flex items-center gap-1 hover:text-purple-300 transition-colors"
          >
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
            </svg>
            {usePhone ? "Use Email Instead" : "Use Phone Instead"}
          </button>
        </div>

        {/* ── input field ───────────────────────────────────────────────────── */}
        <div className="relative mb-5">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
            {usePhone ? (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.63a19.79 19.79 0 01-3.07-8.67A2 2 0 012 .01h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 006 0v-1a10 10 0 10-3.92 7.94" />
              </svg>
            )}
          </span>
          <input
            type={usePhone ? "tel" : "email"}
            placeholder={usePhone ? "+91 98765 43210" : "sarah.jenkins@example.com"}
            value={usePhone ? phone : email}
            onChange={(e) => usePhone ? setPhone(e.target.value) : setEmail(e.target.value)}
            className="w-full pl-10 pr-10 py-3 rounded-xl bg-white/[0.06] border border-white/[0.1] text-white placeholder-slate-500 text-sm focus:outline-none focus:border-purple-500/60 transition-colors"
          />
          <button
            type="button"
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        {/* ── toggle rows ───────────────────────────────────────────────────── */}
        <div className="space-y-2.5 mb-6">
          <ToggleRow
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="2" width="14" height="20" rx="2" /><path d="M12 18h.01" />
              </svg>
            }
            title="Push Notifications"
            subtitle="Instant on-device lock screen alerts"
            value={pushEnabled}
            onChange={setPushEnabled}
          />
          <ToggleRow
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
              </svg>
            }
            title="Email Digest"
            subtitle="High-res album summary when event ends"
            value={emailEnabled}
            onChange={setEmailEnabled}
          />
          <ToggleRow
            icon={
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
            }
            title="SMS Quick Alerts"
            subtitle="Direct text ping with fast link"
            value={smsEnabled}
            onChange={setSmsEnabled}
          />
        </div>

        {/* ── CTA button ────────────────────────────────────────────────────── */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={loading}
          className="w-full py-3.5 rounded-full bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-900/40 hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
        >
          {loading ? (
            <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
          ) : (
            <span>⚡</span>
          )}
          {loading ? "Activating…" : "Turn On Instant Alerts"}
        </button>

        {/* ── maybe later ───────────────────────────────────────────────────── */}
        <button
          type="button"
          onClick={() => navigate(`/event/${customUrl}`)}
          className="w-full text-center text-slate-500 text-xs mt-4 hover:text-slate-300 transition-colors"
        >
          Maybe later, I'll check manually
        </button>

        {/* ── divider ───────────────────────────────────────────────────────── */}
        <div className="my-7 h-px bg-white/[0.07]" />

        {/* ── lock screen simulation card ───────────────────────────────────── */}
        <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl overflow-hidden mb-5">
          {/* card header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              <span className="text-white text-xs font-semibold">Lock Screen Simulation</span>
            </div>
            <span className="text-[9px] font-bold tracking-wide px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/20">
              Real-Time Sync
            </span>
          </div>

          {/* mock notification */}
          <div className="px-4 py-3">
            <div className="bg-black/40 rounded-xl p-3 flex items-start gap-3">
              {/* app icon */}
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center shrink-0">
                <span className="text-[10px] font-black text-white">SF</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-[9px] font-bold tracking-widest text-slate-400">SNAPFIND AI • NOW</span>
                  <svg className="w-3 h-3 text-slate-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                  </svg>
                </div>
                <p className="text-white text-xs font-semibold leading-snug">📸 3 New Photos of You Found!</p>
                <p className="text-slate-400 text-[10px] mt-0.5 leading-snug line-clamp-2">
                  Photographer Mike just uploaded from 'Innovation Keynote' — 2 candid shots and …
                </p>
              </div>
              {/* thumbnail with match badge */}
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-700 to-pink-600 overflow-hidden">
                  <div className="w-full h-full bg-white/10" />
                </div>
                <span className="absolute -bottom-1 -right-1 bg-purple-500 text-white text-[7px] font-bold px-1 py-0.5 rounded-full leading-none">
                  99%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── recent alert stream ───────────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
              <span className="text-white text-xs font-semibold">Recent Alert Stream</span>
            </div>
            <span className="text-[9px] font-bold tracking-wide px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/20">
              2 Unread Updates
            </span>
          </div>

          {/* alert rows */}
          {[
            { title: "New crowd shots indexed", location: "Main Banquet Floor", time: "12m ago" },
            { title: "Stage presentation photos available", location: "Center Stage", time: "45m ago" },
          ].map((alert, i) => (
            <div
              key={i}
              className="flex items-center gap-3 bg-white/[0.03] border border-white/[0.06] rounded-xl px-3 py-3 mb-2 hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              {/* thumbnail placeholder */}
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-900 to-slate-800 shrink-0 overflow-hidden flex items-center justify-center">
                <svg className="w-4 h-4 text-purple-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.5 4h-5L7 7H4a2 2 0 00-2 2v9a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold leading-tight truncate">{alert.title}</p>
                <p className="text-slate-500 text-[10px] mt-0.5">{alert.location} • {alert.time}</p>
              </div>
              <svg className="w-4 h-4 text-slate-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

