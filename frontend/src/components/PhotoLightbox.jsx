import { useEffect } from "react";

export default function PhotoLightbox({ photo, onClose, onNext, onPrev }) {
  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onNext();
      if (e.key === "ArrowLeft") onPrev();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, onNext, onPrev]);

  if (!photo) return null;

  return (
    <div className="fixed inset-0 bg-ink/95 z-50 flex items-center justify-center" onClick={onClose}>
      <button
        className="absolute top-5 right-5 text-paper/80 hover:text-paper text-sm font-body tracking-wide uppercase"
        onClick={onClose}
      >
        Close
      </button>

      <button
        className="absolute left-3 md:left-8 text-paper/60 hover:text-paper p-3"
        onClick={(e) => {
          e.stopPropagation();
          onPrev();
        }}
        aria-label="Previous photo"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>

      <img
        src={photo.fullUrl}
        alt=""
        className="max-h-[85vh] max-w-[90vw] object-contain"
        onClick={(e) => e.stopPropagation()}
      />

      <button
        className="absolute right-3 md:right-8 text-paper/60 hover:text-paper p-3"
        onClick={(e) => {
          e.stopPropagation();
          onNext();
        }}
        aria-label="Next photo"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>

      <a
        href={photo.fullUrl}
        download
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-6 bg-gold text-ink text-xs font-body tracking-wide uppercase px-5 py-2.5 rounded-card hover:bg-gold-light transition-colors"
      >
        Download this photo
      </a>
    </div>
  );
}
