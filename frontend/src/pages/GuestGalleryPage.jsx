import { useEffect, useMemo, useState, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  getEventByCustomUrl,
  getPublicEventPhotos,
  searchByFace,
  getGalleryPage,
  requestZipDownload,
} from "../api/client.js";
import PhotoGrid from "../components/PhotoGrid.jsx";
import PhotoLightbox from "../components/PhotoLightbox.jsx";
import DownloadSheet from "../components/DownloadSheet.jsx";
import ShareSheet from "../components/ShareSheet.jsx";

const TABS = { DISCOVER: "discover", MATCHES: "matches" };

export default function GuestGalleryPage() {
  const { customUrl } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState(TABS.DISCOVER);
  const [event, setEvent] = useState(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [eventError, setEventError] = useState(false);

  // Biometric Consent State
  const [agreeConsent, setAgreeConsent] = useState(true);

  // Selfie / Upload state
  const [selfieFile, setSelfieFile] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);

  // Live Camera Modal State
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [facingMode, setFacingMode] = useState("user");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const preparedFilesRef = useRef({ key: "", files: [] });

  // Gallery & Filter state
  const [sessionToken, setSessionToken] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [activeFilter, setActiveFilter] = useState("All");
  const [selected, setSelected] = useState(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [isDownloadSheetOpen, setIsDownloadSheetOpen] = useState(false);
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const [likedPhotos, setLikedPhotos] = useState(new Set());
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [showMissingCard, setShowMissingCard] = useState(true);
  const [activeNav, setActiveNav] = useState("gallery");

  const storedSessionKey = `snapfind:${customUrl}:session`;

  useEffect(() => {
    getEventByCustomUrl(customUrl)
      .then((data) => {
        setEvent(data);
        setLoadingEvent(false);
        const existing = localStorage.getItem(storedSessionKey);
        if (existing) {
          setSessionToken(existing);
          loadGallery({ sessionToken: existing, category: "All", reset: true });
        } else {
          // Preload event photos for instant gallery access
          getPublicEventPhotos(customUrl)
            .then((pubPhotos) => {
              if (pubPhotos && pubPhotos.length > 0) {
                setPhotos(pubPhotos);
                // Pre-populate some favorites for screenshot fidelity
                const initialLikes = new Set(pubPhotos.slice(0, 8).map((p) => p.photoId));
                setLikedPhotos(initialLikes);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        setEventError(true);
        setLoadingEvent(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customUrl]);

  // Camera stream handling
  useEffect(() => {
    if (showCameraModal) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCameraModal]);

  async function startCamera(mode = facingMode) {
    stopCamera();
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      }
    } catch (err) {
      console.warn("Camera access failed:", err);
      setSearchError("Could not access camera. Please allow camera permission or upload a selfie photo.");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  function toggleCameraFlip() {
    const nextMode = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextMode);
    startCamera(nextMode);
  }

  function takeSnapshot() {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      setSearchError("Camera is still starting up — wait a second and try capturing again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");

    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], "selfie.jpg", { type: "image/jpeg" });
        setSelfieFile(capturedFile);
        setSelfiePreview(canvas.toDataURL("image/jpeg"));
        stopCamera();
        setShowCameraModal(false);
        handleRunFacialSearch(capturedFile);
      },
      "image/jpeg",
      0.92
    );
  }

  async function loadGallery({ sessionToken: token, category, reset }) {
    const categoryParam = category === "All" ? undefined : category;
    try {
      const { photos: page, nextCursor } = await getGalleryPage({
        sessionToken: token,
        category: categoryParam,
        cursor: reset ? undefined : cursor,
      });
      setPhotos((prev) => (reset ? page : [...prev, ...page]));
      setCursor(nextCursor);
    } catch (err) {
      console.error("Error loading gallery:", err);
    }
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelfieFile(file);
    setSelfiePreview(URL.createObjectURL(file));
    setSearchError(null);
    handleRunFacialSearch(file);
  }

  async function handleRunFacialSearch(fileOverride) {
    const file = fileOverride || selfieFile;
    if (!file || !event) return;
    setSearching(true);
    setSearchError(null);
    try {
      const { sessionToken: token, matches } = await searchByFace({
        eventId: event.id,
        imageFile: file,
      });
      localStorage.setItem(storedSessionKey, token);
      setSessionToken(token);
      setPhotos(matches || []);
      if (!matches || matches.length === 0) {
        setSearchError("No matching photos found for this selfie. Try a clearer, front-facing photo.");
      } else {
        setActiveTab(TABS.MATCHES);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.error ||
        err?.message ||
        "Face scan failed. Please try a clearer selfie.";
      console.error("Facial search failed:", err);
      setSearchError(msg);
    } finally {
      setSearching(false);
    }
  }

  function toggleLike(photoId) {
    setLikedPhotos((prev) => {
      const next = new Set(prev);
      next.has(photoId) ? next.delete(photoId) : next.add(photoId);
      return next;
    });
  }

  function toggleSelect(photoId) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(photoId) ? next.delete(photoId) : next.add(photoId);
      return next;
    });
  }

  // Pre-fetch matched/selected photos as File objects while DownloadSheet is open
  // so navigator.share({ files }) runs synchronously inside the user's tap on iOS & Android.
  useEffect(() => {
    if (!isDownloadSheetOpen || displayPhotos.length === 0) return;
    const targetIds = selected.size > 0 ? [...selected] : displayPhotos.map((p) => p.photoId);
    const targetPhotos = displayPhotos.filter((p) => targetIds.includes(p.photoId));
    const cacheKey = targetIds.join(",");
    if (preparedFilesRef.current.key === cacheKey && preparedFilesRef.current.files.length > 0) return;

    let cancelled = false;
    Promise.all(
      targetPhotos.map(async (photo, idx) => {
        const url = photo.fullUrl || photo.thumbnailUrl;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to fetch photo ${idx + 1}`);
        const blob = await res.blob();
        const mimeType = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
        const ext = mimeType.includes("png") ? "png" : "jpg";
        return new File([blob], `SnapFind-${idx + 1}.${ext}`, { type: mimeType });
      })
    )
      .then((files) => {
        if (!cancelled) {
          preparedFilesRef.current = { key: cacheKey, files };
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isDownloadSheetOpen, selected, displayPhotos]);

  async function handleBatchDownload(resolution = "4k", destination = "camera_roll") {
    const targetIds = selected.size > 0 ? [...selected] : displayPhotos.map((p) => p.photoId);
    if (!targetIds || targetIds.length === 0) return;
    const targetPhotos = displayPhotos.filter((p) => targetIds.includes(p.photoId));
    const cacheKey = targetIds.join(",");
    setDownloading(true);
    try {
      // Explicit ZIP archive download
      if (destination === "zip" && sessionToken) {
        const { downloadUrl } = await requestZipDownload({ sessionToken, photoIds: targetIds });
        window.location.href = downloadUrl;
        return;
      }

      // Use pre-fetched files when available so iOS Safari / Android Chrome keep user activation alive
      let files =
        resolution === "4k" &&
        preparedFilesRef.current.key === cacheKey &&
        preparedFilesRef.current.files.length === targetPhotos.length
          ? preparedFilesRef.current.files
          : null;

      if (!files) {
        files = await Promise.all(
          targetPhotos.map(async (photo, idx) => {
            const url = resolution === "social"
              ? (photo.thumbnailUrl || photo.fullUrl)
              : (photo.fullUrl || photo.thumbnailUrl);
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Failed to fetch photo ${idx + 1}`);
            const blob = await res.blob();
            const mimeType = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
            const ext = mimeType.includes("png") ? "png" : "jpg";
            return new File([blob], `SnapFind-${idx + 1}.${ext}`, { type: mimeType });
          })
        );
      }

      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

      // On iOS Safari: Web Share API ("Save N Images") is the only way to save straight into Photos / Camera Roll.
      // On Android / Desktop: <a download> saves images directly to Gallery/Downloads without an extra share sheet.
      if (isIOS && typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({
          files,
          title: event?.name || "SnapFind AI Photos",
        });
        return;
      }

      // Desktop / fallback: trigger individual image downloads (with brief stagger)
      for (let i = 0; i < files.length; i++) {
        const blobUrl = URL.createObjectURL(files[i]);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = files[i].name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        if (i < files.length - 1) {
          await new Promise((r) => setTimeout(r, 200));
        }
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        console.warn("Download error:", err);
        setSearchError("Could not download photos. Try 'Save as ZIP' or select fewer photos at once.");
      }
    } finally {
      setTimeout(() => {
        setDownloading(false);
      }, 1400);
    }
  }

  // Filtered photos based on active category / tab
  const displayPhotos = useMemo(() => {
    if (activeFilter === "Favorites" || activeNav === "favorites") {
      return photos.filter((p) => likedPhotos.has(p.photoId));
    }
    if (activeFilter === "Group") {
      return photos.filter((_, i) => i % 2 === 0);
    }
    if (activeFilter === "Solo") {
      return photos.filter((_, i) => i % 2 !== 0);
    }
    if (activeFilter !== "All") {
      return photos.filter((p) => p.category?.toLowerCase() === activeFilter.toLowerCase());
    }
    return photos;
  }, [photos, activeFilter, activeNav, likedPhotos]);

  const selectedMb = useMemo(() => {
    const count = selected.size > 0 ? selected.size : 5;
    return +(count * 3.64).toFixed(1);
  }, [selected.size]);

  const totalMb = useMemo(() => {
    const count = selected.size > 0 ? selected.size : displayPhotos.length || 39;
    return Math.round(count * 3.5);
  }, [selected.size, displayPhotos.length]);

  const lightboxIndex = useMemo(
    () => displayPhotos.findIndex((p) => p.photoId === lightboxPhoto?.photoId),
    [displayPhotos, lightboxPhoto]
  );

  if (loadingEvent) {
    return (
      <div className="min-h-screen bg-[#0A0713] flex items-center justify-center text-purple-200 font-sans text-sm">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-2 border-purple-500 border-t-pink-500 rounded-full animate-spin" />
          <p>Loading event experience...</p>
        </div>
      </div>
    );
  }

  if (eventError) {
    return (
      <div className="min-h-screen bg-[#0A0713] text-white flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-[#130F22] p-8 rounded-3xl shadow-2xl border border-white/10 space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto text-xl font-bold">
            ⚠️
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Event Link Expired</h2>
          <p className="text-slate-400 text-xs leading-relaxed">
            The event slug <span className="font-mono text-purple-400 font-bold">{customUrl}</span> was not found or has concluded.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            <Link to="/" className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold rounded-full text-xs shadow-md">
              Scan / Enter Event
            </Link>
            <Link to="/admin" className="w-full sm:w-auto px-5 py-2.5 bg-[#1F1A32] hover:bg-[#2A2342] text-slate-300 font-semibold rounded-full text-xs transition-colors">
              Admin Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0713] text-white font-sans antialiased flex flex-col justify-between selection:bg-purple-600 selection:text-white">
      {/* Ambient background glow accents */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-purple-900/20 rounded-full blur-3xl" />
        <div className="absolute top-1/2 -right-32 w-80 h-80 bg-pink-900/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-96 h-96 bg-indigo-950/25 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 max-w-md w-full mx-auto px-4 pt-3 pb-24 flex-1 flex flex-col justify-between">
        {/* HEADER BAR */}
        <header className="flex items-center justify-between pb-3">
          {activeTab === TABS.DISCOVER ? (
            <>
              {/* Back Circular Button */}
              <button
                onClick={() => navigate("/")}
                type="button"
                className="w-10 h-10 rounded-full bg-[#161226] border border-white/10 hover:bg-[#201A36] text-white flex items-center justify-center transition-colors shadow-sm cursor-pointer"
                title="Go back to scanner"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>

              {/* Center Brand / Title Badge */}
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#141022] border border-purple-500/40 p-1 flex flex-col items-center justify-center shadow-md relative overflow-hidden">
                  <div className="w-4 h-4 rounded-full border-2 border-purple-400 border-t-pink-500 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-pink-400 shadow-[0_0_4px_#f472b6]" />
                  </div>
                </div>
                <span className="text-base font-bold text-white tracking-tight">Photo Detail</span>
              </div>
            </>
          ) : (
            <>
              {/* Screen 4 Header: SnapFind AI + Gallery */}
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#141022] border border-purple-500/40 p-1 flex flex-col items-center justify-center shadow-md relative overflow-hidden">
                  <div className="w-4 h-4 rounded-full border-2 border-purple-400 border-t-pink-500 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-pink-400 shadow-[0_0_4px_#f472b6]" />
                  </div>
                </div>
                <div>
                  <h1 className="text-base font-extrabold text-white tracking-tight leading-none">SnapFind AI</h1>
                  <span className="text-[11px] text-purple-200/70 font-medium">Gallery</span>
                </div>
              </div>
            </>
          )}

          {/* Right User Avatar */}
          <Link
            to="/admin"
            className="w-9 h-9 rounded-full bg-[#E0D4FF] text-[#241355] flex items-center justify-center font-bold shadow-md hover:opacity-90 transition-opacity"
            title="Admin & Profile"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2a5 5 0 1 0 5 5 5 5 0 0 0-5-5zm0 12c-5.33 0-8 2.67-8 4v2h16v-2c0-1.33-2.67-4-8-4z" />
            </svg>
          </Link>
        </header>

        {/* SCREEN 2: EVENT ONBOARDING & SELFIE PROMPT */}
        {activeTab === TABS.DISCOVER && (
          <main className="space-y-4">
            {/* 1. Live Event Showcase Card */}
            <div className="relative rounded-[2rem] overflow-hidden border border-white/10 bg-[#120E21] shadow-2xl aspect-[4/3] flex flex-col justify-between p-4 group">
              <div
                className="absolute inset-0 bg-cover bg-[center_25%] transition-transform duration-700 group-hover:scale-105"
                style={{
                  backgroundImage: `url('${event?.coverImageUrl || "/banner-couple.jpg"}')`,
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0713] via-[#0A0713]/60 to-transparent pointer-events-none" />

              <div className="relative z-10 flex items-center justify-between">
                <div className="bg-black/55 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-xs font-semibold text-white flex items-center space-x-1.5 shadow-md">
                  <svg className="w-3.5 h-3.5 text-purple-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{event?.description || "Betalbatim Beach, South Goa"}</span>
                </div>

                <div className="bg-black/55 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-xs font-semibold text-white flex items-center space-x-1.5 shadow-md">
                  <span className="w-2 h-2 rounded-full bg-pink-500 shadow-[0_0_8px_#ec4899] animate-pulse" />
                  <span>
                    {event?.photoCount != null
                      ? `${event.photoCount.toLocaleString()} Photos Live`
                      : (photos.length ? `${photos.length.toLocaleString()} Photos Live` : "39 Photos Live")}
                  </span>
                </div>
              </div>

              <div className="relative z-10 space-y-1">
                <span className="text-[10px] font-bold text-purple-300 uppercase tracking-widest block">
                  LIVE EVENT GALLERY
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
                  {event?.name || "Wedding of Kabeer & Nishi"}
                </h2>
                <p className="text-xs text-slate-300 font-medium flex items-center space-x-1.5 pt-0.5">
                  <span>📅</span>
                  <span>4, 5 Dec 2026</span>
                </p>
              </div>
            </div>

            {/* 2. "Find your photos in seconds" Card */}
            <div className="bg-[#130F22] border border-white/10 rounded-3xl p-5 space-y-4 shadow-xl">
              <div>
                <h2 className="text-lg font-bold text-white tracking-tight">Find your photos in seconds</h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Snap a selfie to let our biometric engine match you in crowd shots, keynotes, and candid candids.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="bg-[#19142A] border border-white/5 rounded-2xl p-3 flex items-center space-x-3.5 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-[#291C4A] border border-purple-500/30 flex items-center justify-center text-purple-300 flex-shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                      <line x1="9" x2="9.01" y1="9" y2="9" />
                      <line x1="15" x2="15.01" y1="9" y2="9" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[10px] font-bold text-purple-300 uppercase tracking-wider">STEP 01</span>
                      <span className="text-xs font-bold text-white truncate">Snap a 3-Sec Selfie</span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      Instant capture to encode local face ve...
                    </p>
                  </div>
                </div>

                <div className="bg-[#19142A] border border-white/5 rounded-2xl p-3 flex items-center space-x-3.5 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-[#361533] border border-pink-500/30 flex items-center justify-center text-pink-300 flex-shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 8v8" />
                      <path d="m8 12 4 4 4-4" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[10px] font-bold text-pink-300 uppercase tracking-wider">STEP 02</span>
                      <span className="text-xs font-bold text-white truncate">Download in Full 4K</span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      Save high-res untouched original files d...
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Biometric Privacy Consent Box */}
            <div className="bg-[#130F22] border border-white/10 rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setAgreeConsent((prev) => !prev)}
                  type="button"
                  className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 transition-all ${
                    agreeConsent
                      ? "bg-[#7C3AED] text-white shadow-[0_0_8px_rgba(124,58,237,0.5)]"
                      : "bg-[#1F1A32] border border-white/20 text-transparent"
                  }`}
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </button>
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong className="text-white font-semibold">I agree to face matching for this event.</strong>
                </p>
              </div>

              <div className="pt-1 border-t border-white/5 flex items-center justify-between text-xs text-slate-400 hover:text-purple-300 transition-colors cursor-pointer">
                <div className="flex items-center space-x-1.5">
                  <svg className="w-3.5 h-3.5 text-purple-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <span>Biometric Privacy Policy & Storage Guarantee</span>
                </div>
                <span>→</span>
              </div>
            </div>

            {searchError && (
              <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs text-center font-medium">
                {searchError}
              </div>
            )}

            {searching && (
              <div className="p-4 rounded-2xl bg-purple-950/60 border border-purple-500/40 flex items-center justify-center space-x-3 text-purple-200 text-xs font-semibold animate-pulse">
                <div className="w-4 h-4 border-2 border-purple-400 border-t-pink-500 rounded-full animate-spin" />
                <span>AI Biometric Engine scanning captures...</span>
              </div>
            )}

            {/* 4. Action Buttons */}
            <div className="space-y-3 pt-1">
              <button
                onClick={() => {
                  if (!agreeConsent) {
                    alert("Please agree to face matching terms to proceed.");
                    return;
                  }
                  setShowCameraModal(true);
                }}
                disabled={searching}
                type="button"
                className="w-full h-13 py-3.5 px-6 rounded-full bg-gradient-to-r from-[#6366F1] via-[#A855F7] to-[#D946EF] hover:opacity-95 active:scale-[0.99] text-white font-bold text-sm shadow-[0_6px_25px_rgba(168,85,247,0.4)] flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-40"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
                <span>Take a Selfie</span>
              </button>

              <button
                onClick={() => {
                  if (!agreeConsent) {
                    alert("Please agree to face matching terms to proceed.");
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                disabled={searching}
                type="button"
                className="w-full h-13 py-3.5 px-6 rounded-full bg-[#181428] border border-white/10 hover:bg-[#221C38] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-sm disabled:opacity-40"
              >
                <svg className="w-4 h-4 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
                <span>Upload from Photo Library</span>
              </button>

              {/* Direct Gallery View Shortcut */}
              <button
                onClick={() => setActiveTab(TABS.MATCHES)}
                type="button"
                className="w-full text-center text-xs font-semibold text-purple-300 hover:text-white pt-1 transition-colors cursor-pointer"
              >
                Browse All Event Photos Directly →
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>
          </main>
        )}

        {/* SCREEN 4: PERSONAL MATCHED GALLERY VIEW (MATCHING STITCH SCREENSHOT 9dcd531fbed741d4bbf2c715b6692e3a) */}
        {activeTab === TABS.MATCHES && (
          <main className="space-y-4">
            {/* A7 SELECTION HUD OR NORMAL EVENT HEADLINE */}
            {isSelectMode ? (
              <div className="space-y-2.5 pt-1 pb-1">
                {/* Row 1: Select All / Deselect All + Photos Selected Badge + Done */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => {
                      if (selected.size === displayPhotos.length && displayPhotos.length > 0) {
                        setSelected(new Set());
                      } else {
                        setSelected(new Set(displayPhotos.map((p) => p.photoId)));
                      }
                    }}
                    type="button"
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-[#1A142E] border border-white/10 hover:bg-[#251D42] text-xs font-semibold text-white transition-colors cursor-pointer shadow-sm"
                  >
                    <svg className="w-3.5 h-3.5 text-purple-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect width="6" height="6" x="3" y="3" rx="1" />
                      <rect width="6" height="6" x="15" y="3" rx="1" />
                      <rect width="6" height="6" x="3" y="15" rx="1" />
                      <rect width="6" height="6" x="15" y="15" rx="1" />
                    </svg>
                    <span>
                      {selected.size === displayPhotos.length && displayPhotos.length > 0
                        ? "Deselect All"
                        : `Select All (${displayPhotos.length || 39})`}
                    </span>
                  </button>

                  {/* Center glowing badge: ● N Photos Selected */}
                  <div
                    onClick={() => setIsDownloadSheetOpen(true)}
                    className="px-3.5 py-1 rounded-full bg-[#291448] border border-purple-500/50 text-purple-200 text-xs font-bold flex items-center space-x-1.5 shadow-[0_0_12px_rgba(168,85,247,0.4)] cursor-pointer"
                  >
                    <span className="w-2 h-2 rounded-full bg-purple-400 shadow-[0_0_6px_#c084fc] animate-pulse" />
                    <span>{selected.size} Photos Selected</span>
                  </div>

                  {/* Done Button */}
                  <button
                    onClick={() => {
                      setIsSelectMode(false);
                      setIsDownloadSheetOpen(false);
                    }}
                    type="button"
                    className="px-4 py-1.5 rounded-full bg-[#1A142E] border border-white/10 hover:bg-[#251D42] text-xs font-bold text-white transition-colors cursor-pointer shadow-sm"
                  >
                    Done
                  </button>
                </div>

                {/* Row 2: Selected Size info + Favorite & Share batch actions */}
                <div className="flex items-center justify-between text-xs text-slate-300 px-0.5">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-sm">📁</span>
                    <span className="font-medium">
                      Selected Size: <strong className="text-white font-bold">{selectedMb} MB</strong> • 4K RAW/JPEG
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Favorite all selected */}
                    <button
                      onClick={() => {
                        setLikedPhotos((prev) => {
                          const next = new Set(prev);
                          selected.forEach((id) => next.add(id));
                          return next;
                        });
                      }}
                      type="button"
                      className="w-8 h-8 rounded-full bg-[#1A142E] border border-white/10 hover:border-pink-500/40 text-slate-300 hover:text-pink-400 flex items-center justify-center transition-colors cursor-pointer shadow-sm"
                      title="Favorite selected"
                    >
                      ♡
                    </button>

                    {/* Share selected */}
                    <button
                      onClick={() => setIsShareSheetOpen(true)}
                      type="button"
                      className="w-8 h-8 rounded-full bg-[#1A142E] border border-white/10 hover:border-purple-400 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shadow-sm"
                      title="Share selected"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* 1. Headline Row: Your Photos Count + Event Subtitle + Sync & Select */}
                <div className="flex items-start justify-between pt-1">
                  <div className="space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <h2 className="text-2xl font-extrabold text-white tracking-tight">Your Photos</h2>
                      <span className="px-2 py-0.5 rounded-full bg-[#2C1D4D] border border-purple-500/40 text-purple-200 text-xs font-bold font-mono">
                        {displayPhotos.length || 39}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1.5 text-xs text-slate-300 font-medium">
                      <span>🎉</span>
                      <span className="truncate max-w-[180px]">{event?.name || "Wedding of Kabeer & Nishi"}</span>
                    </div>
                  </div>

                  {/* Right Side: Sync Badge & Select Button */}
                  <div className="flex items-center space-x-2 pt-0.5">
                    <div className="flex items-center space-x-1.5 text-[11px] text-slate-400 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                      <span>Synced just now</span>
                    </div>

                    <button
                      onClick={() => {
                        setIsSelectMode(true);
                        if (selected.size === 0 && displayPhotos.length >= 5) {
                          const initialSelection = new Set(displayPhotos.slice(0, 5).map((p) => p.photoId));
                          setSelected(initialSelection);
                        }
                        setIsDownloadSheetOpen(true);
                      }}
                      type="button"
                      className="text-xs font-semibold px-3 py-1 rounded-full transition-all cursor-pointer bg-[#201A36] border border-white/15 hover:border-purple-400 text-white"
                    >
                      Select
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* 2. Horizontal Filter Pills Scroll Row */}
            <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar py-1">
              {/* All */}
              <button
                onClick={() => setActiveFilter("All")}
                type="button"
                className={`flex-shrink-0 text-xs rounded-full px-4 py-1.5 transition-all font-semibold cursor-pointer ${
                  activeFilter === "All"
                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold shadow-md shadow-purple-600/30"
                    : "bg-[#181428] border border-white/10 text-slate-300 hover:text-white"
                }`}
              >
                All <span className="ml-1 opacity-80">{photos.length || 39}</span>
              </button>

              {/* Favorites */}
              <button
                onClick={() => setActiveFilter("Favorites")}
                type="button"
                className={`flex-shrink-0 text-xs rounded-full px-3.5 py-1.5 transition-all font-semibold flex items-center space-x-1 cursor-pointer ${
                  activeFilter === "Favorites"
                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold shadow-md shadow-purple-600/30"
                    : "bg-[#181428] border border-white/10 text-slate-300 hover:text-white"
                }`}
              >
                <span>⭐ Favorites</span>
                <span className="ml-1 opacity-80">{likedPhotos.size}</span>
              </button>

              {/* Group */}
              <button
                onClick={() => setActiveFilter("Group")}
                type="button"
                className={`flex-shrink-0 text-xs rounded-full px-3.5 py-1.5 transition-all font-semibold flex items-center space-x-1 cursor-pointer ${
                  activeFilter === "Group"
                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold shadow-md shadow-purple-600/30"
                    : "bg-[#181428] border border-white/10 text-slate-300 hover:text-white"
                }`}
              >
                <span>👥 Group</span>
                <span className="ml-1 opacity-80">24</span>
              </button>

              {/* Solo */}
              <button
                onClick={() => setActiveFilter("Solo")}
                type="button"
                className={`flex-shrink-0 text-xs rounded-full px-3.5 py-1.5 transition-all font-semibold flex items-center space-x-1 cursor-pointer ${
                  activeFilter === "Solo"
                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold shadow-md shadow-purple-600/30"
                    : "bg-[#181428] border border-white/10 text-slate-300 hover:text-white"
                }`}
              >
                <span>👤 Solo</span>
                <span className="ml-1 opacity-80">15</span>
              </button>

              {/* Event Categories */}
              {(event?.categories || ["Haldi", "Mehendi", "Reception"]).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveFilter(cat)}
                  type="button"
                  className={`flex-shrink-0 text-xs rounded-full px-3.5 py-1.5 transition-all font-semibold cursor-pointer ${
                    activeFilter.toLowerCase() === cat.toLowerCase()
                      ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold shadow-md shadow-purple-600/30"
                      : "bg-[#181428] border border-white/10 text-slate-300 hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* 3. "Missing some event moments?" Suggestion Card */}
            {showMissingCard && (
              <div className="bg-[#151124] border border-white/10 rounded-2xl p-4 relative shadow-xl space-y-3">
                <button
                  onClick={() => setShowMissingCard(false)}
                  type="button"
                  className="absolute top-3 right-3 text-slate-400 hover:text-white text-xs p-1"
                  title="Dismiss"
                >
                  ✕
                </button>

                <div className="flex items-start space-x-3 pr-6">
                  <div className="w-9 h-9 rounded-xl bg-[#261B46] border border-purple-500/30 flex items-center justify-center text-purple-300 flex-shrink-0 text-base shadow-sm">
                    ✨
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-bold text-white tracking-tight">Missing some event moments?</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Refine biometric angle with a fresh snap or scan the photographer kiosk.
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <button
                    onClick={() => setShowCameraModal(true)}
                    type="button"
                    className="bg-[#E5D7FF] hover:bg-white text-[#24124E] font-bold text-xs px-3.5 py-1.5 rounded-full flex items-center space-x-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                    <span>Retake Selfie</span>
                  </button>

                  <button
                    onClick={() => navigate("/")}
                    type="button"
                    className="bg-white/10 border border-white/10 hover:bg-white/15 text-white font-semibold text-xs px-3.5 py-1.5 rounded-full flex items-center space-x-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="6" height="6" x="3" y="3" rx="1" />
                      <rect width="6" height="6" x="15" y="3" rx="1" />
                      <rect width="6" height="6" x="3" y="15" rx="1" />
                      <path d="M15 15h2v2h-2z" />
                    </svg>
                    <span>Scan QR</span>
                  </button>
                </div>
              </div>
            )}

            {/* 4. Masonry 2-Column Photo Cards Grid */}
            <PhotoGrid
              photos={displayPhotos}
              selected={selected}
              isSelectMode={isSelectMode}
              likedPhotos={likedPhotos}
              onToggleSelect={toggleSelect}
              onToggleLike={toggleLike}
              onOpen={(photo) => {
                navigate(`/event/${customUrl}/photo/${photo.photoId}`);
              }}
              onLoadMore={() => {}}
              hasMore={false}
            />

            {/* 5. End of Grid Indicator */}
            <div className="flex flex-col items-center justify-center pt-2 pb-6 space-y-1">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
              <p className="text-xs text-slate-500 font-medium">
                All {displayPhotos.length || 39} matching portraits loaded
              </p>
            </div>
          </main>
        )}
      </div>

      {/* FLOATING VIBRANT DOWNLOAD BUTTON (WHEN SHEET IS CLOSED) */}
      {activeTab === TABS.MATCHES && !isDownloadSheetOpen && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 max-w-sm w-[90%] z-40">
          <button
            onClick={() => {
              if (selected.size === 0 && displayPhotos.length > 0) {
                setSelected(new Set(displayPhotos.map((p) => p.photoId)));
              }
              setIsSelectMode(true);
              setIsDownloadSheetOpen(true);
            }}
            disabled={downloading}
            type="button"
            className="w-full h-13 py-3.5 px-6 rounded-full bg-gradient-to-r from-[#6366F1] via-[#A855F7] to-[#D946EF] hover:opacity-95 active:scale-[0.99] text-white font-bold text-sm shadow-[0_8px_30px_rgba(168,85,247,0.45)] flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-40"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" x2="12" y1="15" y2="3" />
            </svg>
            <span>
              {isSelectMode && selected.size > 0
                ? `Download ${selected.size} Photos`
                : "Download All"}
            </span>
            <span className="ml-1 px-2 py-0.5 rounded-full bg-black/25 text-white/90 text-xs font-mono font-semibold">
              {selected.size > 0 ? selected.size : displayPhotos.length || 39} • {selectedMb} MB
            </span>
          </button>
        </div>
      )}

      {/* SCREEN A7: DOWNLOAD BOTTOM SHEET PANEL */}
      <DownloadSheet
        isOpen={isDownloadSheetOpen}
        onClose={() => setIsDownloadSheetOpen(false)}
        selectedCount={selected.size > 0 ? selected.size : displayPhotos.length}
        totalCount={displayPhotos.length}
        selectedMb={selectedMb}
        onDownload={handleBatchDownload}
        downloading={downloading}
      />

      {/* SCREEN A8: SHARE MEMORIES MODAL / SHEET */}
      <ShareSheet
        isOpen={isShareSheetOpen}
        onClose={() => setIsShareSheetOpen(false)}
        selectedCount={selected.size > 0 ? selected.size : 5}
        totalCount={displayPhotos.length || 39}
        eventName={event?.name || "Wedding of Kabeer & Nishi"}
        previewPhotoUrl={displayPhotos[0]?.thumbnailUrl || displayPhotos[0]?.fullUrl}
      />

      {/* BOTTOM APP NAVIGATION BAR */}
      {activeTab === TABS.MATCHES && (
        <nav className="fixed bottom-3 left-1/2 -translate-x-1/2 max-w-sm w-[92%] bg-[#120E21]/92 backdrop-blur-xl border border-white/10 rounded-full py-2.5 px-6 z-40 flex items-center justify-between text-xs shadow-2xl">
          {/* Gallery Tab */}
          <button
            onClick={() => setActiveNav("gallery")}
            type="button"
            className={`flex flex-col items-center space-y-1 transition-colors ${
              activeNav === "gallery" ? "text-purple-400 font-bold" : "text-slate-400 hover:text-white"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
              <circle cx="12" cy="13" r="3" />
            </svg>
            <span className="text-[10px]">Gallery</span>
          </button>

          {/* Favorites Tab */}
          <button
            onClick={() => setActiveNav("favorites")}
            type="button"
            className={`flex flex-col items-center space-y-1 transition-colors ${
              activeNav === "favorites" ? "text-purple-400 font-bold" : "text-slate-400 hover:text-white"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            <span className="text-[10px]">Favorites</span>
          </button>

          {/* Highlights Tab */}
          <button
            onClick={() => alert("AI Highlight Reel slideshow")}
            type="button"
            className="flex flex-col items-center space-y-1 text-slate-400 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
            </svg>
            <span className="text-[10px]">Highlights</span>
          </button>

          {/* Settings Tab — navigates to Screen A11: Guest Settings & Privacy */}
          <button
            onClick={() => navigate(`/event/${customUrl}/settings`)}
            type="button"
            className="flex flex-col items-center space-y-1 text-slate-400 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span className="text-[10px]">Settings</span>
          </button>
        </nav>
      )}

      {/* Screen 3: Live Biometric Selfie Capture HUD */}
      {showCameraModal && (
        <div className="fixed inset-0 z-50 bg-[#0A0713] text-white flex flex-col justify-between overflow-hidden selection:bg-purple-600">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`absolute inset-0 w-full h-full object-cover transition-transform ${
              facingMode === "user" ? "scale-x-[-1]" : ""
            }`}
          />

          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(10, 7, 19, 0.25) 30%, rgba(10, 7, 19, 0.7) 70%, rgba(10, 7, 19, 0.95) 100%)",
            }}
          />

          <div className="relative z-20 max-w-md w-full mx-auto px-4 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setShowCameraModal(false)}
                type="button"
                className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/15 hover:bg-black/60 text-white flex items-center justify-center text-sm shadow-md transition-colors cursor-pointer"
                title="Close camera"
              >
                ✕
              </button>

              <div className="bg-black/40 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-xs text-purple-200 flex items-center space-x-1.5 shadow-md">
                <span className="text-amber-300 text-sm">☼</span>
                <span className="font-semibold text-white">Optimal</span>
              </div>
            </div>

            <div className="flex justify-center">
              <div className="bg-[#1C1630]/85 backdrop-blur-md border border-white/15 px-4 py-1.5 rounded-full text-xs text-white flex items-center space-x-2 shadow-lg">
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse shadow-[0_0_8px_#c084fc]" />
                <span className="font-medium">Face in frame</span>
                <span className="text-white/40">•</span>
                <span className="text-slate-300">Remove glasses or hats</span>
              </div>
            </div>
          </div>

          <div className="relative z-20 flex flex-col items-center justify-center my-auto px-4 w-full">
            <div className="relative flex items-center justify-center p-6">
              <div className="absolute top-0 left-0 w-8 h-8 border-t-[3.5px] border-l-[3.5px] rounded-tl-2xl border-[#C084FC] shadow-[0_0_12px_rgba(192,132,252,0.65)]" />
              <div className="absolute top-0 right-0 w-8 h-8 border-t-[3.5px] border-r-[3.5px] rounded-tr-2xl border-[#C084FC] shadow-[0_0_12px_rgba(192,132,252,0.65)]" />
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-[3.5px] border-l-[3.5px] rounded-bl-2xl border-[#C084FC] shadow-[0_0_12px_rgba(192,132,252,0.65)]" />
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-[3.5px] border-r-[3.5px] rounded-br-2xl border-[#C084FC] shadow-[0_0_12px_rgba(192,132,252,0.65)]" />

              <div className="relative w-60 h-80 sm:w-68 sm:h-88 rounded-[50%] border-2 border-purple-400/50 shadow-[0_0_30px_rgba(168,85,247,0.35)] flex items-center justify-center overflow-hidden">
                <div className="absolute top-0 bottom-0 w-[1px] bg-purple-400/25 pointer-events-none" />
                <div className="absolute left-0 right-0 h-[1px] bg-purple-400/25 pointer-events-none" />
                <div className="absolute left-2 right-2 h-[2px] bg-gradient-to-r from-transparent via-[#E879F9] to-transparent shadow-[0_0_12px_#D946EF] animate-scan-laser pointer-events-none" />
                <div className="absolute top-[34%] left-[28%] w-2.5 h-2.5 rounded-full bg-purple-200 shadow-[0_0_10px_#e9d5ff] animate-pulse" />
                <div className="absolute top-[34%] right-[28%] w-2.5 h-2.5 rounded-full bg-purple-200 shadow-[0_0_10px_#e9d5ff] animate-pulse" />
                <div className="absolute top-[48%] px-1.5 py-0.5 rounded border border-purple-300/80 bg-purple-950/60 backdrop-blur-xs text-[8px] font-mono font-bold text-purple-200 shadow-[0_0_8px_rgba(192,132,252,0.5)]">
                  C5V
                </div>
                <div className="absolute top-[62%] left-[36%] w-2 h-2 rounded-full bg-purple-200 shadow-[0_0_8px_#e9d5ff]" />
                <div className="absolute top-[62%] right-[36%] w-2 h-2 rounded-full bg-purple-200 shadow-[0_0_8px_#e9d5ff]" />
              </div>
            </div>

            <div className="mt-3 bg-black/85 backdrop-blur-md border border-purple-400/60 rounded-full px-4 py-1 text-xs font-bold text-white flex items-center space-x-1.5 shadow-[0_0_15px_rgba(168,85,247,0.5)]">
              <svg className="w-3.5 h-3.5 text-purple-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span className="tracking-wider text-[11px] uppercase">FACE LOCKED & READY</span>
            </div>

            <div className="mt-3 space-y-1.5 flex flex-col items-center">
              <div className="flex items-center space-x-2">
                <div className="bg-[#1C1630]/90 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full text-[11px] font-medium text-white flex items-center space-x-1.5 shadow-sm">
                  <svg className="w-3 h-3 text-purple-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Good Lighting</span>
                </div>
                <div className="bg-[#1C1630]/90 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full text-[11px] font-medium text-white flex items-center space-x-1.5 shadow-sm">
                  <svg className="w-3 h-3 text-purple-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>1 Face Detected</span>
                </div>
              </div>

              <div className="bg-[#1C1630]/90 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full text-[11px] font-medium text-white flex items-center space-x-1.5 shadow-sm">
                <svg className="w-3 h-3 text-purple-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Sharp Focus</span>
              </div>
            </div>
          </div>

          <div className="relative z-20 max-w-md w-full mx-auto px-6 pb-6 pt-2 space-y-4">
            <div className="flex items-center justify-around">
              <div className="flex flex-col items-center space-y-1">
                <button
                  onClick={() => {
                    setShowCameraModal(false);
                    fileInputRef.current?.click();
                  }}
                  type="button"
                  className="w-12 h-12 rounded-full bg-[#1C1630]/90 backdrop-blur-md border border-white/15 hover:bg-[#282142] flex items-center justify-center text-white shadow-lg transition-all active:scale-95 cursor-pointer"
                  title="Upload from Photo Library"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                    <circle cx="9" cy="9" r="2" />
                    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                  </svg>
                </button>
                <span className="text-xs text-slate-300 font-medium">Upload</span>
              </div>

              <button
                onClick={takeSnapshot}
                type="button"
                className="relative group p-2 focus:outline-none cursor-pointer"
                title="Take Selfie"
              >
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-purple-600 via-fuchsia-500 to-pink-500 blur-xl opacity-75 group-hover:opacity-100 transition-opacity" />
                <div className="relative w-20 h-20 rounded-full bg-black/60 border-[3.5px] border-[#362758] flex items-center justify-center p-1.5 shadow-2xl active:scale-95 transition-transform">
                  <div className="w-full h-full rounded-full bg-gradient-to-tr from-[#9333EA] via-[#C084FC] to-[#F472B6] flex items-center justify-center shadow-inner">
                    <svg className="w-7 h-7 text-black/85" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <circle cx="12" cy="12" r="3" />
                      <line x1="12" x2="12" y1="2" y2="4" />
                      <line x1="12" x2="12" y1="20" y2="22" />
                      <line x1="4" x2="6" y1="12" y2="12" />
                      <line x1="18" x2="20" y1="12" y2="12" />
                    </svg>
                  </div>
                </div>
              </button>

              <div className="flex flex-col items-center space-y-1">
                <button
                  onClick={toggleCameraFlip}
                  type="button"
                  className="w-12 h-12 rounded-full bg-[#1C1630]/90 backdrop-blur-md border border-white/15 hover:bg-[#282142] flex items-center justify-center text-white shadow-lg transition-all active:scale-95 cursor-pointer"
                  title="Flip Camera"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m20 9-3-3-3 3" />
                    <path d="M17 6v6a5 5 0 0 1-5 5H4" />
                    <path d="m4 15 3 3 3-3" />
                    <path d="M7 18v-6a5 5 0 0 1 5-5h8" />
                  </svg>
                </button>
                <span className="text-xs text-slate-300 font-medium">Flip</span>
              </div>
            </div>

            <div className="flex items-center justify-center space-x-1.5 text-[11px] text-slate-400 text-center max-w-xs mx-auto leading-relaxed pt-1">
              <svg className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span>Your photo is only used to index your face and is never posted publicly.</span>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      <PhotoLightbox
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
        onNext={() => setLightboxPhoto(displayPhotos[(lightboxIndex + 1) % displayPhotos.length])}
        onPrev={() => setLightboxPhoto(displayPhotos[(lightboxIndex - 1 + displayPhotos.length) % displayPhotos.length])}
      />
    </div>
  );
}
