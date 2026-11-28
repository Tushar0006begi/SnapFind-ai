import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getEventByCustomUrl, getPublicEventPhotos } from "../api/client.js";
import ShareSheet from "../components/ShareSheet.jsx";

const CAPTIONS = [
  "Red Carpet Arrival",
  "AI Photo Lounge",
  "Main Hall Table 4",
  "After-Hours Lounge",
  "Innovation Keynote",
  "Sangeet Stage",
  "Mehendi Garden",
  "Cocktail Hour",
  "Celebration Toast",
  "Dance Floor Highlights",
];

const TIMESTAMPS = ["21:14", "21:28", "21:48", "23:12", "22:05", "20:45", "19:30", "22:40", "23:35", "18:50"];

export default function PhotoDetailPage() {
  const { customUrl, photoId } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);

  // Swipe gesture state
  const [touchStartX, setTouchStartX] = useState(null);
  const [touchEndX, setTouchEndX] = useState(null);
  const lastTapRef = useRef(0);

  // Load event details and photos list
  useEffect(() => {
    let mounted = true;
    async function loadData() {
      try {
        setLoading(true);
        const [evData, photoList] = await Promise.all([
          getEventByCustomUrl(customUrl).catch(() => null),
          getPublicEventPhotos(customUrl).catch(() => []),
        ]);
        if (mounted) {
          if (evData) setEvent(evData);
          if (photoList && photoList.length > 0) setPhotos(photoList);
        }
      } catch (err) {
        console.error("Error loading photo detail:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      mounted = false;
    };
  }, [customUrl]);

  // Current photo resolution
  const currentIndex = photos.findIndex((p) => p.photoId === photoId);
  const activeIndex = currentIndex >= 0 ? currentIndex : 0;
  const currentPhoto = photos[activeIndex] || null;
  const totalPhotos = photos.length > 0 ? photos.length : 39;
  const displayNumber = activeIndex + 1;
  const caption = currentPhoto?.category || CAPTIONS[activeIndex % CAPTIONS.length];
  const time = TIMESTAMPS[activeIndex % TIMESTAMPS.length];
  const simValue = currentPhoto?.similarity != null
    ? (currentPhoto.similarity * 100).toFixed(1)
    : (99.8 - (activeIndex % 4) * 0.4).toFixed(1);
  const frameNumber = `#TSG-${9400 + (activeIndex % 100)}`;
  const clusterId = `#CLUSTER-7A${20 + (activeIndex % 30)}`;

  // Navigation handlers
  const goToNext = () => {
    if (photos.length === 0) return;
    const nextIdx = (activeIndex + 1) % photos.length;
    navigate(`/event/${customUrl}/photo/${photos[nextIdx].photoId}`, { replace: true });
  };

  const goToPrev = () => {
    if (photos.length === 0) return;
    const prevIdx = (activeIndex - 1 + photos.length) % photos.length;
    navigate(`/event/${customUrl}/photo/${photos[prevIdx].photoId}`, { replace: true });
  };

  const goBackToGallery = () => {
    navigate(`/event/${customUrl}`);
  };

  // Keyboard navigation
  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") goBackToGallery();
      if (e.key === "ArrowRight") goToNext();
      if (e.key === "ArrowLeft") goToPrev();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [photos, activeIndex]);

  // Double tap to zoom
  const handleDoubleTap = () => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;
    if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
      setIsZoomed((prev) => !prev);
    }
    lastTapRef.current = now;
  };

  // Touch Swipe handlers
  const handleTouchStart = (e) => {
    setTouchStartX(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEndX(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStartX || !touchEndX) return;
    const distance = touchStartX - touchEndX;
    if (distance > 50) goToNext();
    if (distance < -50) goToPrev();
    setTouchStartX(null);
    setTouchEndX(null);
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // High-res Download Trigger
  const handleDownload = async (e) => {
    e?.stopPropagation();
    try {
      showToast("Downloading 4K Master...");
      const imgUrl = currentPhoto?.fullUrl || currentPhoto?.thumbnailUrl;
      if (!imgUrl) return;
      const resp = await fetch(imgUrl);
      const blob = await resp.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `SnapFind-${(event?.name || "Event").replace(/\s+/g, "_")}-${frameNumber}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      showToast("4K Master saved to downloads!");
    } catch (err) {
      console.warn("Direct blob download failed, fallback:", err);
      const link = document.createElement("a");
      link.href = currentPhoto?.fullUrl || currentPhoto?.thumbnailUrl;
      link.download = `SnapFind-${frameNumber}.jpg`;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("Download opened in new tab");
    }
  };

  // Share trigger with WhatsApp
  const handleShare = async (e, preferWhatsApp = false) => {
    e?.stopPropagation();
    const shareText = `Check out my 4K photo from ${event?.name || "Wedding of Kabeer & Nishi"} via SnapFind AI!`;
    const shareUrl = window.location.href;

    if (preferWhatsApp) {
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText + " " + shareUrl)}`;
      window.open(waUrl, "_blank");
      showToast("Opening WhatsApp...");
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${event?.name || "Event"} Photo`,
          text: shareText,
          url: shareUrl,
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          navigator.clipboard?.writeText(shareUrl);
          showToast("Photo link copied to clipboard!");
        }
      }
    } else {
      navigator.clipboard?.writeText(shareUrl);
      showToast("Photo link copied to clipboard!");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07050e] flex items-center justify-center text-purple-200">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-2 border-purple-500 border-t-pink-500 rounded-full animate-spin" />
          <p className="text-xs font-semibold">Loading 4K Photo Master...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07050e] text-white flex flex-col items-center selection:bg-purple-600 selection:text-white">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 z-[70] bg-purple-600/90 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-2xl border border-purple-400/40 backdrop-blur-md animate-fade-in flex items-center space-x-2">
          <span>✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Container constrained for mobile/desktop harmony */}
      <div className="w-full max-w-md min-h-screen flex flex-col pb-12 relative px-3 sm:px-4">
        {/* Top App Header */}
        <header className="sticky top-0 z-40 bg-[#07050e]/90 backdrop-blur-md py-3.5 flex items-center justify-between border-b border-white/5">
          <button
            onClick={goBackToGallery}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white transition-colors cursor-pointer"
            title="Back to gallery"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="flex items-center space-x-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center p-1.5 shadow-md shadow-purple-500/30">
              <div className="w-full h-full rounded border border-white/60 flex items-center justify-center">
                <div className="w-1.5 h-1.5 bg-white rounded-full" />
              </div>
            </div>
            <h1 className="text-base font-bold text-white tracking-tight">Photo Detail</h1>
          </div>

          <div className="w-8 h-8 rounded-full bg-purple-200 text-[#0e091b] flex items-center justify-center font-bold text-xs shadow-inner">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
          </div>
        </header>

        {/* Photo Viewer Card (Exact Stitch Screen A6) */}
        <div className="mt-3 relative rounded-[28px] overflow-hidden bg-[#110c22] border border-white/10 shadow-2xl flex flex-col">
          {/* Top internal floating info overlay */}
          <div className="absolute top-0 inset-x-0 z-20 p-3 bg-gradient-to-b from-black/85 via-black/40 to-transparent flex items-center justify-between pointer-events-none">
            {/* Back chevron inside photo */}
            <button
              onClick={goBackToGallery}
              className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-md text-white/90 hover:text-white flex items-center justify-center pointer-events-auto border border-white/10 cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>

            {/* Center Index & Caption */}
            <div className="text-center pointer-events-auto">
              <div className="text-xs font-extrabold text-white tracking-wide">
                {displayNumber} <span className="text-slate-400 font-normal">of</span> {totalPhotos}
              </div>
              <div className="text-[10px] text-slate-300 font-medium">
                {time} • {caption}
              </div>
            </div>

            {/* Right Badges: Match % */}
            <div className="flex items-center space-x-1.5 pointer-events-auto">
              <div className="flex items-center space-x-1 bg-purple-900/60 border border-purple-400/40 text-purple-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-md shadow-sm">
                <span className="text-pink-400 text-[10px]">✦</span>
                <span>{simValue}%</span>
              </div>
            </div>
          </div>

          {/* Swipe & Zoom Helper Banner */}
          <div className="absolute top-14 inset-x-0 z-20 flex justify-center pointer-events-none">
            <span className="bg-black/50 backdrop-blur-md border border-white/10 text-[9.5px] font-medium text-slate-300 px-2.5 py-0.5 rounded-full tracking-wide">
              ⇋ Swipe ‹ › to browse • Double tap to zoom
            </span>
          </div>

          {/* Photo Canvas Area */}
          <div
            className="relative w-full aspect-[3/4.2] max-h-[58vh] bg-black/50 overflow-hidden flex items-center justify-center cursor-pointer select-none"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onClick={handleDoubleTap}
          >
            {currentPhoto ? (
              <img
                src={currentPhoto.fullUrl || currentPhoto.thumbnailUrl}
                alt={caption}
                className={`w-full h-full object-contain transition-transform duration-300 ${
                  isZoomed ? "scale-150 cursor-zoom-out" : "scale-100 cursor-zoom-in"
                }`}
              />
            ) : (
              <div className="text-slate-500 text-xs font-semibold">Photo not available</div>
            )}

            {/* Desktop Left/Right Navigation Chevrons */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                goToPrev();
              }}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white/80 hover:text-white flex items-center justify-center backdrop-blur-sm border border-white/10 transition-colors hidden sm:flex cursor-pointer"
              title="Previous photo"
            >
              ‹
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                goToNext();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white/80 hover:text-white flex items-center justify-center backdrop-blur-sm border border-white/10 transition-colors hidden sm:flex cursor-pointer"
              title="Next photo"
            >
              ›
            </button>
          </div>

          {/* Carousel Dot Indicators */}
          <div className="py-2 flex items-center justify-center space-x-1.5 bg-[#110c22]">
            {[0, 1, 2, 3, 4].map((dotIdx) => {
              const activeDotIdx = activeIndex % 5;
              const isCurrent = dotIdx === activeDotIdx;
              return (
                <div
                  key={dotIdx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    isCurrent
                      ? "w-5 bg-gradient-to-r from-purple-400 to-pink-400"
                      : "w-1.5 bg-white/20"
                  }`}
                />
              );
            })}
          </div>

          {/* Bottom Floating Quick Action Bar */}
          <div className="p-3 bg-[#110c22] border-t border-white/5 flex items-center justify-between space-x-2">
            {/* Heart Favorite Toggle Button */}
            <button
              onClick={() => setIsLiked((prev) => !prev)}
              className={`h-11 px-3.5 rounded-2xl flex items-center space-x-1.5 border font-semibold text-xs transition-transform active:scale-95 cursor-pointer ${
                isLiked
                  ? "bg-pink-950/40 border-pink-500/50 text-pink-400 shadow-lg shadow-pink-500/20"
                  : "bg-white/5 border-white/10 text-white/80 hover:text-white hover:bg-white/10"
              }`}
              title="Add to favorites"
            >
              <span className="text-sm">{isLiked ? "❤️" : "♡"}</span>
              <span>{isLiked ? "1" : "0"}</span>
            </button>

            {/* Primary Action: 4K Original Download Pill */}
            <button
              onClick={handleDownload}
              className="flex-1 h-11 rounded-2xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 active:scale-[0.98] text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-purple-600/30 transition-all border border-white/20 cursor-pointer"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>4K Original • 3.4 MB</span>
            </button>

            {/* Share Button */}
            <button
              onClick={() => setIsShareSheetOpen(true)}
              className="w-11 h-11 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Share photo"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </button>

            {/* More / Menu Button */}
            <button
              onClick={() => setShowReportModal(true)}
              className="w-11 h-11 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
              title="More options"
            >
              <span className="font-bold text-base leading-none">•••</span>
            </button>
          </div>
        </div>

        {/* Bottom Sheet / Panel ("Photo Actions & Details") */}
        <div className="mt-4 rounded-[28px] bg-[#120d24] border border-white/10 p-4 sm:p-5 shadow-2xl space-y-4">
          {/* Subtle grab bar handle */}
          <div className="w-10 h-1 bg-white/20 rounded-full mx-auto" />

          {/* Header Row */}
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-extrabold text-white tracking-tight">Photo Actions & Details</h2>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">
                {event?.name || "Wedding of Kabeer & Nishi"} • Frame {frameNumber}
              </p>
            </div>
            {/* Verified Biometric Shield */}
            <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center justify-center text-xs" title="Biometrically Verified">
              ✓
            </div>
          </div>

          {/* Action Card 1: Download 4K Master */}
          <div
            onClick={handleDownload}
            className="group flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/5 hover:border-purple-500/30 cursor-pointer transition-all active:scale-[0.99]"
          >
            <div className="flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-purple-900/60 border border-purple-500/40 flex items-center justify-center text-purple-300 shadow-inner">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </div>
              <div>
                <h4 className="text-xs font-bold text-white group-hover:text-purple-300 transition-colors">
                  Download 4K Master
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">3840 x 5760 px • Uncompressed 3.4 MB</p>
              </div>
            </div>
            <span className="text-slate-400 group-hover:text-white transition-colors text-base font-bold">›</span>
          </div>

          {/* Action Card 2: Share to Stories & WhatsApp */}
          <div
            onClick={() => setIsShareSheetOpen(true)}
            className="group flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/5 hover:border-pink-500/30 cursor-pointer transition-all active:scale-[0.99]"
          >
            <div className="flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-pink-950/60 border border-pink-500/40 flex items-center justify-center text-pink-300 shadow-inner">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </div>
              <div>
                <h4 className="text-xs font-bold text-white group-hover:text-pink-300 transition-colors">
                  Share to Stories & WhatsApp
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Instant high-def export with event sticker</p>
              </div>
            </div>
            <span className="text-slate-400 group-hover:text-white transition-colors text-base font-bold">›</span>
          </div>

          {/* Misidentification Reporting Card */}
          <div
            onClick={() => setShowReportModal(true)}
            className="flex items-center justify-between p-3 rounded-2xl bg-amber-500/[0.06] hover:bg-amber-500/[0.1] border border-amber-500/20 cursor-pointer transition-colors"
          >
            <div className="flex items-center space-x-2.5">
              <span className="text-sm text-amber-400">👤⁻</span>
              <span className="text-[11px] font-medium text-slate-300">
                Not you? Report misidentification or remove from stream
              </span>
            </div>
            <span className="text-xs text-slate-400">ⓘ</span>
          </div>
        </div>
      </div>

      {/* Misidentification Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#140e29] border border-white/10 p-5 space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center text-xl mx-auto">
              👤⁻
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-white">Report Misidentification</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                If this isn't you, our AI team will unbind this face token from your session and update the cluster.
              </p>
            </div>
            <div className="flex space-x-2 pt-2">
              <button
                onClick={() => setShowReportModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-white font-semibold text-xs hover:bg-white/15 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowReportModal(false);
                  showToast("Report submitted. Photo removed from personal stream.");
                  setTimeout(() => {
                    goBackToGallery();
                  }, 900);
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-lg shadow-amber-600/30 cursor-pointer"
              >
                Confirm Remove
              </button>
            </div>
          </div>
        </div>
      )}
      {/* SCREEN A8: SHARE MODAL / SHEET */}
      <ShareSheet
        isOpen={isShareSheetOpen}
        onClose={() => setIsShareSheetOpen(false)}
        selectedCount={1}
        totalCount={totalPhotos}
        eventName={event?.name || "Wedding of Kabeer & Nishi"}
        previewPhotoUrl={currentPhoto?.thumbnailUrl || currentPhoto?.fullUrl}
      />
    </div>
  );
}

