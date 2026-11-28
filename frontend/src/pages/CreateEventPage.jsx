import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { createEvent, ensureAdminToken } from "../api/client.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function generatePin() {
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * 10));
}

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ${
        checked ? "bg-purple-600" : "bg-white/[0.12]"
      } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function SettingCard({ icon, title, badge, description, footer, toggle, children }) {
  return (
    <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center flex-shrink-0 text-purple-300">
            {icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-bold text-white">{title}</p>
              {badge && (
                <span className="px-2 py-0.5 rounded-full bg-purple-900/60 border border-purple-600/40 text-[10px] font-bold text-purple-300">
                  {badge}
                </span>
              )}
            </div>
            {description && (
              <p className="text-[11px] text-white/50 mt-0.5 leading-relaxed">{description}</p>
            )}
          </div>
        </div>
        {toggle !== undefined && <div className="flex-shrink-0 mt-0.5">{toggle}</div>}
      </div>
      {children}
      {footer && (
        <div className="flex items-center gap-1.5 text-[10px] text-white/40 pt-2 border-t border-white/[0.05]">
          <svg className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          {footer}
        </div>
      )}
    </div>
  );
}

// ─── Step components ──────────────────────────────────────────────────────────

function StepBasics({ data, onChange }) {
  const EVENT_TYPES = ["WEDDING", "BIRTHDAY", "CORPORATE", "ENGAGEMENT", "ANNIVERSARY", "BABY_SHOWER", "GRADUATION", "OTHER"];
  const DEFAULT_CATS = { WEDDING: ["Haldi", "Mehendi", "Reception"], CORPORATE: ["Keynote", "Awards", "Networking"], BIRTHDAY: ["Arrival", "Celebration", "Cake Cutting"], OTHER: ["General"] };

  function toggleCat(cat) {
    const cats = data.categories.includes(cat)
      ? data.categories.filter((c) => c !== cat)
      : [...data.categories, cat];
    onChange({ categories: cats });
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-white">Event Basics</h2>
        <p className="text-xs text-white/50 mt-1">Set up your event's core identity and schedule.</p>
      </div>

      {/* Event Name */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-white/70">Event Name *</label>
        <input
          type="text"
          value={data.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="e.g. Wedding of Kabeer & Nishi"
          className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/70 transition-colors"
        />
      </div>

      {/* Event Type */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-white/70">Event Type *</label>
        <div className="grid grid-cols-2 gap-2">
          {EVENT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                const presetCats = DEFAULT_CATS[t] || ["General"];
                onChange({ eventType: t, categories: presetCats });
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
                data.eventType === t
                  ? "bg-purple-600 text-white ring-1 ring-purple-400/60 shadow-lg shadow-purple-600/20"
                  : "bg-white/[0.04] text-white/60 hover:text-white border border-white/[0.07]"
              }`}
            >
              {t.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Slug */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-white/70">Event Code / URL Slug *</label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 text-xs font-mono select-none">/event/</span>
          <input
            type="text"
            value={data.customUrl}
            onChange={(e) => onChange({ customUrl: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
            placeholder="RP2027"
            className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl pl-16 pr-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/70 font-mono tracking-widest uppercase transition-colors"
            maxLength={12}
          />
        </div>
        <p className="text-[10px] text-white/30">Guests access the event at this short code — keep it memorable</p>
      </div>

      {/* Venue / Description */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-white/70">Venue / Description</label>
        <input
          type="text"
          value={data.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="e.g. Betalbatim Beach, South Goa"
          className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/70 transition-colors"
        />
      </div>

      {/* Dates */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-white/70">Event Date *</label>
          <input
            type="date"
            value={data.eventDate}
            onChange={(e) => onChange({ eventDate: e.target.value })}
            className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-3 py-3 text-xs text-white focus:outline-none focus:border-purple-500/70 transition-colors"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-white/70">Expiry Date *</label>
          <input
            type="date"
            value={data.expiryDate}
            onChange={(e) => onChange({ expiryDate: e.target.value })}
            className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-3 py-3 text-xs text-white focus:outline-none focus:border-purple-500/70 transition-colors"
          />
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-white/70">Event Ceremony Tags</label>
        <div className="flex flex-wrap gap-2">
          {["Haldi", "Mehendi", "Reception", "Sangeet", "Pheras", "Cocktail", "DJ Night", "Brunch", "General"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => toggleCat(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                data.categories.includes(cat)
                  ? "bg-purple-600/80 text-white border border-purple-400/50"
                  : "bg-white/[0.04] text-white/50 hover:text-white border border-white/[0.07]"
              }`}
            >
              {data.categories.includes(cat) ? "✓ " : ""}{cat}
            </button>
          ))}
        </div>
      </div>



    </div>
  );
}

function StepMedia({ data, onChange }) {
  const [coverPreview, setCoverPreview] = useState(data.coverPreview || null);

  function handleCoverFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    onChange({ coverFile: file });
    const url = URL.createObjectURL(file);
    setCoverPreview(url);
    onChange({ coverPreview: url });
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-white">Media & Branding</h2>
        <p className="text-xs text-white/50 mt-1">Upload a cover photo and configure gallery appearance.</p>
      </div>

      {/* Cover Photo */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-white/70">Event Cover Photo</label>
        <div className="relative rounded-2xl overflow-hidden border-2 border-dashed border-white/10 hover:border-purple-500/50 transition-colors bg-white/[0.02] aspect-video flex items-center justify-center cursor-pointer">
          <input type="file" accept="image/*" onChange={handleCoverFile} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
          {coverPreview ? (
            <>
              <img src={coverPreview} alt="Cover" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                <span className="text-xs text-white font-bold bg-black/60 px-3 py-1.5 rounded-full">Change Cover</span>
              </div>
            </>
          ) : (
            <div className="text-center space-y-2 py-8">
              <span className="text-4xl block">🖼️</span>
              <p className="text-xs font-semibold text-white/70">Tap to upload cover photo</p>
              <p className="text-[10px] text-white/40">JPG, PNG, WEBP — Recommended 16:9</p>
            </div>
          )}
        </div>
      </div>

      {/* Gallery Layout */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-white/70">Gallery Layout Style</label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "masonry", label: "Masonry", icon: "⊟" },
            { id: "grid", label: "Grid", icon: "⊞" },
            { id: "timeline", label: "Timeline", icon: "☰" },
          ].map((layout) => (
            <button
              key={layout.id}
              type="button"
              onClick={() => onChange({ galleryLayout: layout.id })}
              className={`py-3 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                (data.galleryLayout || "masonry") === layout.id
                  ? "bg-purple-600 text-white ring-1 ring-purple-400/60"
                  : "bg-white/[0.04] text-white/60 hover:text-white border border-white/[0.07]"
              }`}
            >
              <span className="text-lg">{layout.icon}</span>
              <span>{layout.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Color Theme */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-white/70">Guest Gallery Theme</label>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: "dark", label: "Dark Elegance", preview: "bg-gradient-to-r from-[#0A0713] to-[#1C1335]" },
            { id: "blush", label: "Blush & Gold", preview: "bg-gradient-to-r from-rose-950 to-amber-900" },
            { id: "minimal", label: "Clean White", preview: "bg-gradient-to-r from-slate-100 to-slate-200" },
            { id: "forest", label: "Forest Green", preview: "bg-gradient-to-r from-emerald-950 to-teal-900" },
          ].map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => onChange({ galleryTheme: theme.id })}
              className={`flex items-center gap-2 p-3 rounded-xl transition-all ${
                (data.galleryTheme || "dark") === theme.id
                  ? "bg-purple-600/20 border border-purple-500/60 ring-1 ring-purple-400/40"
                  : "bg-white/[0.03] border border-white/[0.07] hover:border-white/20"
              }`}
            >
              <div className={`w-6 h-6 rounded-lg ${theme.preview} flex-shrink-0`} />
              <span className="text-xs font-semibold text-white/80">{theme.label}</span>
              {(data.galleryTheme || "dark") === theme.id && <span className="ml-auto text-purple-400 text-xs">✓</span>}
            </button>
          ))}
        </div>
      </div>

      {/* AI Photo Quality */}
      <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-white">AI Face Recognition Sensitivity</p>
            <p className="text-[11px] text-white/40 mt-0.5">Higher = more precise matches, fewer false positives</p>
          </div>
        </div>
        <div className="flex gap-2">
          {[
            { id: "balanced", label: "Balanced" },
            { id: "precise", label: "Precise" },
            { id: "broad", label: "Broad" },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange({ aiSensitivity: s.id })}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                (data.aiSensitivity || "balanced") === s.id
                  ? "bg-purple-600 text-white ring-1 ring-purple-400/60"
                  : "bg-white/[0.04] text-white/60 hover:text-white border border-white/[0.07]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>



    </div>
  );
}

function StepPrivacy({ data, onChange }) {
  const retentionOptions = ["24 Hours", "48 Hours", "7 Days", "30 Days"];
  const formatOptions = ["JPEG (Web-Ready)", "RAW Uncompressed"];

  function regeneratePin() {
    onChange({ securityPin: generatePin() });
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-bold text-purple-400 uppercase tracking-wider mb-1">
          Step 3 of 4 &nbsp;•&nbsp; Biometric Trust &amp; Governance
        </p>
        <h2 className="text-xl font-black text-white leading-tight">Access, Privacy &amp; Security</h2>
        <p className="text-xs text-white/50 mt-1 leading-relaxed">
          Control biometric retention, download access, and attendee entry parameters.
        </p>
      </div>

      {/* 1. Biometric Zero-Knowledge Vault */}
      <SettingCard
        icon={
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        }
        title="Biometric Zero-Knowledge Vault"
        badge="Mandatory"
        description="Delete guest biometric facial embeddings immediately upon event closure. No face data persists beyond live matching."
        footer="Complies with GDPR Article 9 & CCPA Biometric Privacy Standards"
        toggle={<Toggle checked={true} disabled={true} onChange={() => {}} />}
      />

      {/* 2. Auto-Purge Album */}
      <SettingCard
        icon={
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
        title="Auto-Purge Album"
        description="Scheduled deletion after closure."
        toggle={
          <Toggle
            checked={data.autoPurge}
            onChange={(v) => onChange({ autoPurge: v })}
          />
        }
      >
        {data.autoPurge && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2 text-[11px] text-white/50">
              <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Retention Window
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {retentionOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChange({ retentionWindow: opt })}
                  className={`py-2 rounded-xl text-[11px] font-bold transition-all ${
                    (data.retentionWindow || "48 Hours") === opt
                      ? "bg-purple-600 text-white ring-1 ring-purple-400/60"
                      : "bg-white/[0.04] text-white/50 hover:text-white border border-white/[0.07]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}
      </SettingCard>

      {/* 3. Guest Media Access */}
      <SettingCard
        icon={
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
        }
        title="Guest Media Access"
        description="Allow Full 4K Downloads"
        toggle={
          <Toggle
            checked={data.mediaAccess}
            onChange={(v) => onChange({ mediaAccess: v })}
          />
        }
      >
        {data.mediaAccess && (
          <div className="space-y-2 pt-1">
            <p className="text-[10px] text-white/40 uppercase font-bold tracking-widest">Supported Output Delivery</p>
            <div className="grid grid-cols-2 gap-2">
              {formatOptions.map((fmt) => {
                const selected = (data.outputFormats || ["JPEG (Web-Ready)"]).includes(fmt);
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      const curr = data.outputFormats || ["JPEG (Web-Ready)"];
                      const next = selected ? curr.filter((f) => f !== fmt) : [...curr, fmt];
                      onChange({ outputFormats: next });
                    }}
                    className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold transition-all ${
                      selected
                        ? "bg-purple-600/20 border border-purple-500/60 text-white"
                        : "bg-white/[0.03] border border-white/[0.07] text-white/50"
                    }`}
                  >
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <rect x="2" y="3" width="20" height="14" rx="2" strokeWidth="2" />
                      <path strokeWidth="2" d="M8 21h8M12 17v4" />
                    </svg>
                    <span className="text-[11px] leading-tight">{fmt}</span>
                    {selected && <span className="ml-auto text-purple-400 text-xs">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </SettingCard>

      {/* 4. Security Gate */}
      <SettingCard
        icon={
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        }
        title="Security Gate"
        description="Require 4-Digit Event PIN"
        toggle={
          <Toggle
            checked={data.securityGate}
            onChange={(v) => onChange({ securityGate: v })}
          />
        }
      >
        {data.securityGate && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-white/40">Passcode for attendees</span>
              <button
                type="button"
                onClick={regeneratePin}
                className="flex items-center gap-1 text-[11px] text-purple-400 hover:text-purple-300 font-semibold transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Regenerate
              </button>
            </div>
            <div className="flex gap-3 justify-center">
              {(data.securityPin || [8, 4, 2, 1]).map((digit, i) => (
                <div
                  key={i}
                  className="w-14 h-14 rounded-2xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-2xl font-black text-white shadow-inner"
                >
                  {digit}
                </div>
              ))}
            </div>
          </div>
        )}
      </SettingCard>

      {/* 5. Event Watermark */}
      <SettingCard
        icon={
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
          </svg>
        }
        title="Event Watermark"
        description="Stamp export files with branding"
        toggle={
          <Toggle
            checked={data.watermark}
            onChange={(v) => onChange({ watermark: v })}
          />
        }
      >
        {data.watermark && (
          <div className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/[0.06] rounded-xl">
            <div className="w-10 h-10 rounded-full bg-purple-700 flex items-center justify-center text-xs font-black text-white flex-shrink-0">
              {(data.name || "SF").slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">{data.name || "Event Name"}</p>
              <p className="text-[10px] text-white/40">Bottom-Right • 45% Opacity • Monochrome</p>
            </div>
            <button type="button" className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] flex items-center justify-center transition-colors text-white/50 hover:text-white flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          </div>
        )}
      </SettingCard>

      {/* ── Step 4 Live Simulator Preview ── */}
      <div className="mt-2 rounded-2xl overflow-hidden border border-purple-500/30 bg-[#0D071A]">
        <div className="flex items-center justify-between px-4 py-2.5 bg-purple-900/30 border-b border-purple-500/20">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse" />
            <span className="text-[11px] font-bold text-purple-300 uppercase tracking-widest">Step 4 Live Simulator</span>
          </div>
          <span className="text-[10px] text-white/40">Guest Screen (A2) View</span>
        </div>
        <div className="relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=800"
            alt="Preview"
            className="w-full h-36 object-cover brightness-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D071A] via-black/40 to-transparent" />
          <div className="absolute inset-0 p-4 flex flex-col justify-end">
            {data.securityGate && (
              <div className="mb-2 self-start px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm border border-white/20 text-[10px] font-bold text-white/80 flex items-center gap-1.5">
                <svg className="w-3 h-3 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                Passcode Required
              </div>
            )}
            <h3 className="text-base font-black text-white truncate">{data.name || "Your Event Name"}</h3>
            <p className="text-[11px] text-white/60 mt-0.5">
              {data.description || "Event Venue"} &nbsp;•&nbsp; {data.eventDate || "Date TBD"}
            </p>
          </div>
        </div>
        <div className="p-3">
          <button type="button" className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600/80 to-pink-600/80 text-xs font-bold text-white">
            <span className="flex items-center gap-2">
              <span>📸</span>
              <span>"Take 1 Selfie to Find All Photos"</span>
            </span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>



    </div>
  );
}

function StepLaunch({ data }) {
  const infoRow = (label, value) => (
    <div className="flex items-center justify-between py-2.5 border-b border-white/[0.05] last:border-0">
      <span className="text-xs text-white/50">{label}</span>
      <span className="text-xs font-semibold text-white text-right max-w-[55%] truncate">{value || "—"}</span>
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold text-purple-400 uppercase tracking-wider mb-1">Step 4 of 4 &nbsp;•&nbsp; Final Review</p>
        <h2 className="text-xl font-black text-white">Ready to Launch 🚀</h2>
        <p className="text-xs text-white/50 mt-1">Review your event configuration before publishing.</p>
      </div>

      {/* Cover Preview */}
      {data.coverPreview && (
        <div className="rounded-2xl overflow-hidden h-32">
          <img src={data.coverPreview} alt="Cover" className="w-full h-full object-cover" />
        </div>
      )}

      {/* Summary Cards */}
      <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-4 space-y-0">
        <p className="text-[10px] uppercase font-bold tracking-widest text-white/40 pb-2">Event Details</p>
        {infoRow("Name", data.name)}
        {infoRow("Event Code", `/event/${data.customUrl}`)}
        {infoRow("Type", data.eventType?.replace("_", " "))}
        {infoRow("Date", data.eventDate)}
        {infoRow("Venue", data.description)}
        {infoRow("Categories", data.categories?.join(", "))}
      </div>

      <div className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-4 space-y-0">
        <p className="text-[10px] uppercase font-bold tracking-widest text-white/40 pb-2">Privacy & Security</p>
        {infoRow("Biometric Vault", "✓ Zero-Knowledge (Mandatory)")}
        {infoRow("Auto-Purge", data.autoPurge ? `✓ ${data.retentionWindow || "48 Hours"} retention` : "Off")}
        {infoRow("Media Access", data.mediaAccess ? `✓ ${(data.outputFormats || []).join(", ")}` : "Off")}
        {infoRow("Security Gate", data.securityGate ? `✓ PIN: ${(data.securityPin || []).join("")}` : "Off")}
        {infoRow("Watermark", data.watermark ? "✓ Enabled" : "Off")}
      </div>

      {/* QR Preview placeholder */}
      <div className="bg-white/[0.03] border border-purple-500/30 rounded-2xl p-5 text-center space-y-3">
        <p className="text-xs font-bold text-white/70">QR Code will be generated after publishing</p>
        <div className="w-28 h-28 mx-auto bg-white/[0.06] border border-white/10 rounded-2xl flex items-center justify-center">
          <svg className="w-10 h-10 text-white/20" fill="currentColor" viewBox="0 0 24 24">
            <path d="M3 3h7v7H3V3zm1 1v5h5V4H4zm1 1h3v3H5V5zM13 3h7v7h-7V3zm1 1v5h5V4h-5zm1 1h3v3h-3V5zM3 13h7v7H3v-7zm1 1v5h5v-5H4zm1 1h3v3H5v-3zm7-1h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm0 2h-2v2h2v2h-2v2h2v-2h2v-2h-2v-2zm0 4h2v2h-2v-2zm-2 0h-2v2h2v-2zm-2-4v2h-2v2h2v2h-2v2h2v-2h2v-2h-2v-2h2v-2h-2z"/>
          </svg>
        </div>
        <p className="text-[11px] text-purple-400 font-semibold">
          {data.customUrl ? `/event/${data.customUrl}` : "Set a custom URL in Step 1"}
        </p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CreateEventPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem("snapfind_admin_token") || "";

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [publishedEvent, setPublishedEvent] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [eventData, setEventData] = useState({
    // Step 1 — Basics
    name: "",
    eventType: "WEDDING",
    customUrl: "",
    description: "",
    eventDate: "2026-12-04",
    expiryDate: "2027-12-05",
    categories: ["Haldi", "Mehendi", "Reception"],

    // Step 2 — Media
    coverFile: null,
    coverPreview: null,
    galleryLayout: "masonry",
    galleryTheme: "dark",
    aiSensitivity: "balanced",

    // Step 3 — Privacy
    autoPurge: true,
    retentionWindow: "48 Hours",
    mediaAccess: true,
    outputFormats: ["JPEG (Web-Ready)"],
    securityGate: true,
    securityPin: generatePin(),
    watermark: true,
  });

  function update(patch) {
    setEventData((prev) => ({ ...prev, ...patch }));
  }

  // Ensure valid admin token exists; silently acquires if missing/expired
  useEffect(() => {
    ensureAdminToken(token);
  }, [token]);

  const STEPS = [
    { n: 1, label: "Basics" },
    { n: 2, label: "Media" },
    { n: 3, label: "Privacy" },
    { n: 4, label: "Launch" },
  ];

  function canAdvance() {
    if (step === 1) return eventData.name.trim() && eventData.customUrl.trim() && eventData.eventDate;
    return true;
  }

  async function handlePublish() {
    setSaving(true);
    setPublishError("");
    try {
      const activeToken = await ensureAdminToken(token);
      const created = await createEvent(activeToken, {
        name: eventData.name.trim(),
        eventType: eventData.eventType,
        customUrl: eventData.customUrl.trim().toUpperCase(),
        description: eventData.description,
        eventDate: eventData.eventDate,
        expiryDate: eventData.expiryDate,
        categories: eventData.categories,
      });
      setPublishedEvent(created);
    } catch (err) {
      console.error("Publish event error:", err);
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err.message ||
        "Failed to create event. Please check your connection.";
      setPublishError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDraft() {
    // Save draft locally
    localStorage.setItem("snapfind_event_draft", JSON.stringify({ ...eventData, coverFile: null, coverPreview: null }));
    navigate("/admin");
  }

  return (
    <div className="min-h-screen bg-[#0A0713] text-white flex flex-col pb-28 relative overflow-x-hidden">
      {/* Ambient glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[260px] bg-purple-700/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-72 h-72 bg-pink-700/10 rounded-full blur-[100px] pointer-events-none" />

      {/* ── Topbar ── */}
      <header className="sticky top-0 z-30 bg-[#0A0713]/90 backdrop-blur-xl border-b border-white/[0.07] px-4 py-3.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => (step > 1 ? setStep(step - 1) : navigate("/admin"))}
          className="w-9 h-9 rounded-full bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center transition-colors text-white/70 hover:text-white"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <span className="text-sm font-bold text-white">Create Event</span>

        <div className="flex items-center gap-2">
          <button type="button" className="w-9 h-9 rounded-full bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center transition-colors text-white/60 hover:text-white">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>
            </svg>
          </button>
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-600 text-white font-bold flex items-center justify-center text-xs ring-2 ring-purple-400/40">
            A
          </div>
        </div>
      </header>

      {/* ── Step Progress ── */}
      <div className="px-4 pt-5 pb-2">
        <div className="flex items-center justify-between relative">
          {/* Connecting line */}
          <div className="absolute top-4 left-4 right-4 h-0.5 bg-white/[0.08] z-0" />
          <div
            className="absolute top-4 left-4 h-0.5 bg-purple-600 z-0 transition-all duration-500"
            style={{ width: `${((step - 1) / (STEPS.length - 1)) * (100 - (8 / 4))}%` }}
          />

          {STEPS.map((s) => (
            <div key={s.n} className="flex flex-col items-center gap-1 z-10">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all duration-300 ${
                  s.n < step
                    ? "bg-purple-600 text-white shadow-lg shadow-purple-600/40"
                    : s.n === step
                    ? "bg-purple-600 text-white ring-4 ring-purple-500/30 shadow-lg shadow-purple-600/40"
                    : "bg-white/[0.07] text-white/40 border border-white/[0.1]"
                }`}
              >
                {s.n < step ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  s.n
                )}
              </div>
              <span className={`text-[10px] font-bold transition-colors ${s.n === step ? "text-purple-300" : s.n < step ? "text-white/60" : "text-white/30"}`}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Step Content ── */}
      <main className="flex-1 px-4 pt-5 pb-4 max-w-md mx-auto w-full space-y-4">
        {step === 1 && <StepBasics data={eventData} onChange={update} />}
        {step === 2 && <StepMedia data={eventData} onChange={update} />}
        {step === 3 && <StepPrivacy data={eventData} onChange={update} />}
        {step === 4 && <StepLaunch data={eventData} />}

        {publishError && (
          <div className="p-3 rounded-2xl bg-rose-950/70 border border-rose-800 text-rose-300 text-xs">
            {publishError}
          </div>
        )}
      </main>

      {/* ── Bottom Action Bar ── */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-[#0A0713]/95 backdrop-blur-xl border-t border-white/[0.07] px-4 py-4">
        <div className="max-w-md mx-auto flex items-center gap-3">
          {/* Draft / Back Button */}
          <button
            type="button"
            onClick={step === 4 ? handleDraft : () => navigate("/admin")}
            className="flex-1 py-3 rounded-2xl border border-white/[0.1] hover:border-white/20 text-white/70 hover:text-white font-semibold text-sm transition-all"
          >
            {step === 4 ? "Save Draft" : "Draft"}
          </button>

          {/* Next / Publish */}
          {step < 4 ? (
            <button
              type="button"
              onClick={() => canAdvance() && setStep(step + 1)}
              disabled={!canAdvance()}
              className="flex-[2] py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold text-sm transition-all shadow-lg shadow-purple-600/30 disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {step === 3 ? "Review & Launch" : "Next Step"}
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePublish}
              disabled={saving}
              className="flex-[2] py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold text-sm transition-all shadow-lg shadow-purple-600/30 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Publishing…
                </>
              ) : (
                <>
                  Publish &amp; Generate QR
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                  </svg>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* ── Published Success & QR Modal ── */}
      {publishedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-sm bg-[#130E24] border border-purple-500/30 rounded-3xl p-6 space-y-4 shadow-2xl text-center relative">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
              <span>✓</span> Event Live &amp; Published!
            </div>

            <div>
              <h3 className="text-lg font-black text-white truncate">{publishedEvent.name}</h3>
              <p className="text-xs text-white/50 mt-0.5">Guests can scan this QR code to join and find their photos</p>
            </div>

            {/* High-contrast QR Container */}
            <div className="bg-white p-3.5 rounded-2xl mx-auto w-52 h-52 flex items-center justify-center shadow-xl shadow-purple-900/30">
              <img
                src={publishedEvent.qrCodeUrl || `/api/events/${publishedEvent.customUrl}/qr`}
                alt="Event QR"
                className="w-full h-full object-contain"
                onError={(e) => {
                  // Fallback to static public qr if api proxy is pending
                  e.target.src = `/qr/${publishedEvent.customUrl}.png`;
                }}
              />
            </div>

            {/* Guest URL & Copy Link */}
            <div className="flex items-center justify-between gap-2 p-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-xs">
              <span className="font-mono text-purple-300 truncate text-left flex-1 font-semibold">
                /event/{publishedEvent.customUrl}
              </span>
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/event/${publishedEvent.customUrl}`;
                  navigator.clipboard.writeText(url);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] transition-colors flex-shrink-0"
              >
                {copiedLink ? "Copied! ✓" : "Copy"}
              </button>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-1">
              <a
                href={publishedEvent.qrCodeUrl || `/api/events/${publishedEvent.customUrl}/qr`}
                download={`${publishedEvent.customUrl}-QR.png`}
                className="w-full py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download QR Code (.png)
              </a>

              <button
                type="button"
                onClick={() => navigate(`/admin/events/${publishedEvent.customUrl}/qr`)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-xs font-black shadow-lg shadow-purple-600/30 transition-all flex items-center justify-center gap-1.5"
              >
                Event Detail &amp; QR Kiosk Studio →
              </button>

              <button
                type="button"
                onClick={() => navigate(`/event/${publishedEvent.customUrl}`)}
                className="w-full py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                Open Guest Gallery →
              </button>

              <button
                type="button"
                onClick={() => navigate("/admin")}
                className="w-full py-2 text-white/50 hover:text-white text-xs font-medium transition-colors"
              >
                Back to Studio Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

