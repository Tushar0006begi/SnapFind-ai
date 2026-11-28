import { useState } from "react";

const CHANNELS = [
  {
    id: "stories",
    label: "Stories",
    icon: (
      <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M14.31 8l5.74 9.94M9.69 8h11.48M7.38 12l5.74-9.94M9.69 16L3.95 6.06M14.31 16H2.83M16.62 12l-5.74 9.94" />
      </svg>
    ),
    gradient: "from-pink-500 via-rose-500 to-amber-500",
    buttonLabel: "Share to Stories",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    icon: (
      <svg className="w-5 h-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      </svg>
    ),
    bg: "bg-emerald-950/40 border-emerald-500/40",
    buttonLabel: "Share via WhatsApp",
  },
  {
    id: "messages",
    label: "Messages",
    icon: (
      <svg className="w-5 h-5 text-indigo-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
    bg: "bg-indigo-600/30 border-indigo-400/50",
    buttonLabel: "Send via Messages",
  },
  {
    id: "airdrop",
    label: "AirDrop",
    icon: (
      <svg className="w-5 h-5 text-slate-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
        <path d="M7.76 16.24a6 6 0 0 1 0-8.48" />
        <circle cx="12" cy="12" r="2" />
        <path d="M16.24 7.76a6 6 0 0 1 0 8.48" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      </svg>
    ),
    bg: "bg-white/5 border-white/10",
    buttonLabel: "AirDrop to Nearby Devices",
  },
  {
    id: "email",
    label: "Email",
    icon: (
      <svg className="w-5 h-5 text-slate-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
    bg: "bg-white/5 border-white/10",
    buttonLabel: "Share via Email",
  },
  {
    id: "more",
    label: "More",
    icon: <span className="font-bold text-lg leading-none">•••</span>,
    bg: "bg-white/5 border-white/10",
    buttonLabel: "Open System Share Sheet",
  },
];

export default function ShareSheet({
  isOpen,
  onClose,
  selectedCount = 5,
  totalCount = 39,
  eventName = "Wedding of Kabeer & Nishi",
  previewPhotoUrl,
}) {
  const [shareScope, setShareScope] = useState("selected"); // "selected" | "vault"
  const [expiresWithEvent, setExpiresWithEvent] = useState(true);
  const [activeChannel, setActiveChannel] = useState("whatsapp");
  const [copied, setCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  if (!isOpen) return null;

  const currentUrl = typeof window !== "undefined" ? window.location.href : "https://snapfind.ai/e/event";
  const displayUrl = currentUrl.replace(/^https?:\/\//, "").slice(0, 24) + "...";

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(currentUrl);
    setCopied(true);
    showToast("Encrypted link copied to clipboard!");
    setTimeout(() => setCopied(false), 2500);
  };

  const activeChannelConfig = CHANNELS.find((c) => c.id === activeChannel) || CHANNELS[1];

  const handleExecuteShare = async () => {
    const scopeLabel = shareScope === "selected" ? `${selectedCount} photos` : "all personal memories";
    const shareText = `Check out my ${scopeLabel} from ${eventName} on SnapFind AI!`;

    if (activeChannel === "whatsapp") {
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText + " " + currentUrl)}`;
      window.open(waUrl, "_blank");
      showToast("Opening WhatsApp...");
      return;
    }

    if (activeChannel === "email") {
      const mailto = `mailto:?subject=${encodeURIComponent(eventName + " Photos")}&body=${encodeURIComponent(shareText + "\n\n" + currentUrl)}`;
      window.location.href = mailto;
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${eventName} Photos`,
          text: shareText,
          url: currentUrl,
        });
        showToast("Shared successfully!");
      } catch (err) {
        if (err.name !== "AbortError") {
          handleCopyLink();
        }
      }
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-5 z-[70] bg-purple-600/90 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-2xl border border-purple-400/40 backdrop-blur-md animate-fade-in flex items-center space-x-2 pointer-events-auto">
          <span>✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto transition-opacity"
        onClick={onClose}
      />

      {/* Sliding Bottom Sheet Container */}
      <div className="relative w-full max-w-md bg-[#130E24] border-t border-x border-white/10 rounded-t-[32px] p-5 pb-8 shadow-2xl pointer-events-auto space-y-4 animate-slide-up max-h-[88vh] overflow-y-auto">
        {/* Grab Handle */}
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto" />

        {/* Header */}
        <div className="flex items-start justify-between pt-1">
          <div className="space-y-0.5">
            <div className="flex items-center space-x-2">
              <span className="text-purple-300 text-base">✨</span>
              <h3 className="text-base font-extrabold text-white tracking-tight">Share Memories</h3>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {eventName} • {shareScope === "selected" ? `${selectedCount} Photos Selected` : `All ${totalCount} Photos`}
            </p>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* 1. Selection Scope Toggle Pills */}
        <div className="flex items-center space-x-2 pt-1">
          {/* Option A: N Selected */}
          <button
            onClick={() => setShareScope("selected")}
            type="button"
            className={`flex-1 py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
              shareScope === "selected"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/30 ring-1 ring-purple-400/50"
                : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5"
            }`}
          >
            <span>✓</span>
            <span>{selectedCount} Selected</span>
          </button>

          {/* Option B: Personal Vault */}
          <button
            onClick={() => setShareScope("vault")}
            type="button"
            className={`flex-1 py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
              shareScope === "vault"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/30 ring-1 ring-purple-400/50"
                : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5"
            }`}
          >
            <svg className="w-3.5 h-3.5 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
            <span>Personal Vault ({totalCount})</span>
          </button>
        </div>

        {/* 2. Encrypted Link Card */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between space-x-3 shadow-inner">
          <div className="flex items-center space-x-3 min-w-0">
            {/* Thumbnail with AI badge */}
            <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-purple-950 flex-shrink-0 border border-white/10 shadow-sm">
              <img
                src={previewPhotoUrl || "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&q=80&w=200"}
                alt=""
                className="w-full h-full object-cover"
              />
              <span className="absolute top-0.5 left-0.5 bg-black/70 backdrop-blur-sm text-[8px] font-extrabold text-purple-200 px-1 py-0.2 rounded">
                AI
              </span>
            </div>

            {/* Link Info */}
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-bold text-white truncate">SnapFind ...</span>
                <span className="bg-pink-950/60 border border-pink-500/40 text-pink-300 text-[9px] font-bold px-1.5 py-0.2 rounded-full flex items-center space-x-1">
                  <span>🔒</span>
                  <span>Encrypted</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono truncate">{displayUrl}</p>
              <div className="flex items-center space-x-1.5 text-[10px] text-slate-400 pt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-pink-400 shadow-[0_0_6px_#f472b6] animate-pulse" />
                <span className="truncate">Biometric match tokens active</span>
              </div>
            </div>
          </div>

          {/* Copy Button */}
          <button
            onClick={handleCopyLink}
            type="button"
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white font-bold text-xs flex items-center space-x-1.5 transition-all flex-shrink-0 border border-white/10 cursor-pointer shadow-sm"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>
        </div>

        {/* 3. Link Expiry Card */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between space-x-3">
          <div className="flex items-start space-x-3">
            <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 text-slate-300 flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Link expires with event</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                Automatically deactivates when the host locks the album in 48 hours.
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <button
            onClick={() => setExpiresWithEvent((prev) => !prev)}
            type="button"
            className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 cursor-pointer flex-shrink-0 ${
              expiresWithEvent ? "bg-purple-600 justify-end" : "bg-white/15 justify-start"
            }`}
          >
            <div className="w-4 h-4 rounded-full bg-white shadow-md flex items-center justify-center text-[9px] font-bold text-purple-700">
              {expiresWithEvent ? "✓" : ""}
            </div>
          </button>
        </div>

        {/* 4. SEND DIRECTLY TO */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">
              SEND DIRECTLY TO
            </span>
            <span className="text-[10px] text-slate-500 font-medium">6 available</span>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {CHANNELS.map((ch) => {
              const isSelected = activeChannel === ch.id;
              return (
                <div
                  key={ch.id}
                  onClick={() => setActiveChannel(ch.id)}
                  className="flex flex-col items-center space-y-1.5 cursor-pointer group"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                      ch.gradient
                        ? `bg-gradient-to-tr ${ch.gradient} shadow-lg shadow-pink-500/20`
                        : `${ch.bg || "bg-white/5 border-white/10"} border`
                    } ${
                      isSelected
                        ? "ring-2 ring-purple-400 ring-offset-2 ring-offset-[#130E24] scale-105"
                        : "group-hover:scale-105"
                    }`}
                  >
                    {ch.icon}
                  </div>
                  <span
                    className={`text-[10px] text-center font-medium truncate max-w-full ${
                      isSelected ? "text-white font-bold" : "text-slate-400"
                    }`}
                  >
                    {ch.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. Main Action Button */}
        <button
          onClick={handleExecuteShare}
          type="button"
          className="w-full h-13 py-3.5 px-6 rounded-full bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 active:scale-[0.99] text-white font-bold text-sm shadow-[0_8px_25px_rgba(168,85,247,0.45)] flex items-center justify-center space-x-2 transition-all cursor-pointer border border-white/20 mt-2"
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          <span>{activeChannelConfig.buttonLabel}</span>
        </button>

        {/* 6. Footer Privacy Guarantee */}
        <div className="flex items-center justify-center space-x-1.5 text-[10.5px] text-slate-400 text-center pt-1">
          <svg className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span>Protected by SnapFind on-device biometric privacy</span>
        </div>
      </div>
    </div>
  );
}

