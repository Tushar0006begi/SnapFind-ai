import { useRef, useState, useEffect } from "react";

/**
 * Modern AI Selfie Capture Scanner matching the sleek indigo theme.
 */
export default function SelfieCapture({ onSubmit, loading, error, onClose }) {
  const [mode, setMode] = useState("camera"); // "camera" | "upload"
  const [preview, setPreview] = useState(null);
  const [file, setFile] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (mode === "camera" && !file) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [mode, file]);

  async function startCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMode("upload");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (err) {
      console.warn("WebRTC camera access failed:", err);
      setMode("upload");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  function takeSnapshot() {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 640;
    const ctx = canvas.getContext("2d");

    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const selfieFile = new File([blob], "selfie.jpg", { type: "image/jpeg" });
        setFile(selfieFile);
        setPreview(canvas.toDataURL("image/jpeg"));
        stopCamera();
      },
      "image/jpeg",
      0.92
    );
  }

  function handleFileUpload(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    stopCamera();
  }

  function resetCapture() {
    setFile(null);
    setPreview(null);
    if (mode === "camera") {
      startCamera();
    }
  }

  function handleSubmit() {
    if (file) onSubmit(file);
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xl p-6 sm:p-8 max-w-md w-full mx-auto relative text-center">
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
        >
          ✕
        </button>
      )}

      <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3 text-xl font-bold">
        ✨
      </div>

      <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Snap Your Selfie</h2>
      <p className="text-slate-500 text-xs mt-1 mb-6">
        Take a quick photo or pick one from your library to discover every event photo you appear in.
      </p>

      {/* Mode Tabs */}
      {!preview && (
        <div className="inline-flex bg-slate-100 p-1 rounded-full text-xs font-semibold mb-6">
          <button
            type="button"
            onClick={() => {
              setMode("camera");
              setFile(null);
              setPreview(null);
            }}
            className={`px-4 py-1.5 rounded-full transition-all ${
              mode === "camera" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            📷 Camera
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("upload");
              setFile(null);
              setPreview(null);
            }}
            className={`px-4 py-1.5 rounded-full transition-all ${
              mode === "upload" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            📁 Choose Photo
          </button>
        </div>
      )}

      {/* Scanning Target Box */}
      <div className="relative w-60 h-60 mx-auto rounded-full border-4 border-indigo-100 flex items-center justify-center overflow-hidden bg-slate-100 mb-6 shadow-inner">
        {loading && (
          <div className="absolute inset-0 bg-indigo-900/40 backdrop-blur-sm z-20 flex flex-col items-center justify-center text-white p-4 animate-scan-pulse">
            <div className="w-12 h-12 rounded-full border-4 border-white/30 border-t-white animate-spin mb-3" />
            <span className="text-xs font-bold tracking-wide uppercase">AI Scanning Gallery...</span>
            <span className="text-[10px] text-indigo-200 mt-1">Matching InsightFace embeddings</span>
          </div>
        )}

        {preview ? (
          <img src={preview} alt="Selfie preview" className="w-full h-full object-cover" />
        ) : mode === "camera" && cameraActive ? (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover -scale-x-100" />
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center gap-2 text-slate-400 cursor-pointer p-6 hover:text-slate-600 transition-colors"
          >
            <CameraIcon />
            <span className="text-xs font-semibold text-indigo-600">
              {mode === "camera" ? "Tap to open camera" : "Tap to browse photo file"}
            </span>
          </div>
        )}
      </div>

      {/* Capture Actions */}
      {mode === "camera" && cameraActive && !preview && (
        <button
          type="button"
          onClick={takeSnapshot}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs tracking-wider uppercase rounded-full mb-4 shadow-lg shadow-indigo-500/20 transition-all"
        >
          📸 Capture Photo
        </button>
      )}

      {preview && (
        <button
          type="button"
          onClick={resetCapture}
          className="text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-4 block mx-auto"
        >
          Retake / Choose different photo
        </button>
      )}

      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />

      {(error || cameraError) && (
        <p className="text-rose-600 text-xs font-medium mb-4">{error || cameraError}</p>
      )}

      <button
        onClick={handleSubmit}
        disabled={!file || loading}
        className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm tracking-wide rounded-full disabled:opacity-40 shadow-xl shadow-indigo-500/25 transition-all"
      >
        {loading ? "Matching Photos..." : "✨ Run AI Facial Scan"}
      </button>

      <p className="text-[11px] text-slate-400 mt-4">🔒 Private & secure • Instant match in ~2 seconds</p>
    </div>
  );
}

function CameraIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
