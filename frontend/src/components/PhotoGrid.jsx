import { useCallback, useEffect, useRef } from "react";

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

const FILE_SPECS = [
  "4.6 MB • 4K RAW",
  "3.9 MB • JPEG",
  "3.1 MB • 4K RAW",
  "3.8 MB • 4K RAW",
  "2.8 MB • JPEG",
  "3.5 MB • JPEG",
  "4.2 MB • 4K RAW",
  "3.4 MB • JPEG",
];

export default function PhotoGrid({
  photos,
  selected,
  isSelectMode,
  likedPhotos = new Set(),
  onToggleSelect,
  onToggleLike,
  onOpen,
  onLoadMore,
  hasMore,
}) {
  const sentinelRef = useRef(null);

  const observerCallback = useCallback(
    (entries) => {
      if (entries[0].isIntersecting && hasMore && onLoadMore) onLoadMore();
    },
    [hasMore, onLoadMore]
  );

  useEffect(() => {
    const observer = new IntersectionObserver(observerCallback, { rootMargin: "400px" });
    if (sentinelRef.current) observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [observerCallback]);

  if (!photos || photos.length === 0) {
    return (
      <div className="flex flex-col items-center py-16 text-center px-4 space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-purple-950/40 border border-purple-500/30 text-purple-300 flex items-center justify-center text-2xl">
          📷
        </div>
        <h3 className="text-base font-bold text-white">No photos found</h3>
        <p className="text-slate-400 text-xs max-w-xs leading-relaxed">
          Snap a selfie or select a category to discover your photos.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 py-1">
        {photos.map((photo, idx) => {
          const isSelected = selected.has(photo.photoId);
          const isLiked = likedPhotos.has(photo.photoId);
          const simValue = photo.similarity != null ? Math.round(photo.similarity * 100) : 99 - (idx % 5);
          const caption = photo.category || CAPTIONS[idx % CAPTIONS.length];
          const time = TIMESTAMPS[idx % TIMESTAMPS.length];
          const isEven = idx % 2 === 0;

          return (
            <div
              key={photo.photoId || idx}
              onClick={() => {
                if (isSelectMode) {
                  onToggleSelect(photo.photoId);
                } else {
                  onOpen(photo);
                }
              }}
              className={`relative rounded-2xl overflow-hidden bg-[#141022] cursor-pointer group border transition-all duration-300 shadow-lg ${
                isEven ? "aspect-[3/4.2]" : "aspect-[3/3.9]"
              } ${
                isSelected
                  ? "border-purple-500 ring-2 ring-purple-500/50"
                  : "border-white/10 hover:border-purple-400/50"
              }`}
            >
              {/* Photo Image */}
              <img
                src={photo.thumbnailUrl || photo.fullUrl}
                loading="lazy"
                alt=""
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />

              {/* Bottom Gradient Vignette for Text Contrast */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />

              {/* Top Controls Row */}
              <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between z-10 pointer-events-none">
                {/* Left Badges */}
                <div className="flex items-center space-x-1.5">
                  {isSelectMode ? (
                    <span className="bg-black/65 backdrop-blur-md border border-white/15 px-2 py-0.5 rounded-full text-[9.5px] font-bold text-white flex items-center space-x-1.5 shadow-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 shadow-[0_0_6px_#c084fc]" />
                      <span>{simValue}% Match</span>
                    </span>
                  ) : (
                    <>
                      <span className="bg-black/60 backdrop-blur-md border border-white/15 px-1.5 py-0.5 rounded text-[9px] font-extrabold text-white tracking-wider">
                        4K
                      </span>
                      <span className="bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 px-2 py-0.5 rounded-full text-[9.5px] font-bold flex items-center space-x-1 backdrop-blur-md">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>{simValue}%</span>
                      </span>
                    </>
                  )}
                </div>

                {/* Right: Checkbox (Select Mode) or Heart Button (Normal Mode) */}
                <div className="flex items-center space-x-1.5 pointer-events-auto">
                  {isSelectMode ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSelect(photo.photoId);
                      }}
                      type="button"
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-md cursor-pointer ${
                        isSelected
                          ? "bg-purple-600 text-white ring-2 ring-purple-400/50 shadow-purple-600/40"
                          : "bg-black/50 border border-white/40 text-transparent"
                      }`}
                    >
                      ✓
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLike(photo.photoId);
                      }}
                      type="button"
                      className={`w-7 h-7 rounded-full backdrop-blur-md flex items-center justify-center text-xs transition-transform active:scale-90 cursor-pointer ${
                        isLiked
                          ? "bg-pink-600/90 text-white shadow-[0_0_8px_#ec4899]"
                          : "bg-black/40 hover:bg-black/60 text-white/90"
                      }`}
                      title={isLiked ? "Unlike" : "Favorite"}
                    >
                      {isLiked ? "❤️" : "♡"}
                    </button>
                  )}
                </div>
              </div>

              {/* Bottom Caption & Specs */}
              {isSelectMode ? (
                <div className="absolute bottom-2.5 inset-x-2.5 z-10 pointer-events-none space-y-0.5">
                  <div className="text-[11.5px] font-bold text-white tracking-tight leading-tight drop-shadow truncate">
                    {caption}
                  </div>
                  <div className="text-[9.5px] text-slate-300 font-mono tracking-tight drop-shadow">
                    {FILE_SPECS[idx % FILE_SPECS.length]}
                  </div>
                </div>
              ) : (
                <div className="absolute bottom-2.5 inset-x-2.5 flex items-end justify-between z-10 pointer-events-none">
                  <span className="text-[11.5px] font-bold text-white tracking-tight leading-tight drop-shadow truncate max-w-[105px]">
                    {caption}
                  </span>
                  <span className="text-[10px] text-slate-300 font-mono tracking-tight drop-shadow ml-1 flex-shrink-0">
                    {time}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {hasMore && <div ref={sentinelRef} className="h-10" />}
    </>
  );
}
