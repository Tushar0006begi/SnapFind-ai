export default function DownloadBar({ selectedCount, totalCount, onDownloadSelected, onDownloadAll, downloading }) {
  const count = selectedCount > 0 ? selectedCount : totalCount;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 max-w-sm w-[92%] bg-[#0F172A] border border-slate-800 text-white rounded-3xl p-3 shadow-2xl z-30 flex items-center justify-between">
      <div className="flex items-center space-x-3 pl-1">
        <div className="w-10 h-10 rounded-2xl bg-indigo-600/30 text-indigo-400 flex items-center justify-center text-lg">
          🖼️
        </div>
        <div>
          <p className="font-bold text-xs text-slate-100">
            {selectedCount > 0 ? `${selectedCount} photos selected` : `${totalCount} photos matched`}
          </p>
          <p className="text-[10px] text-slate-400 font-medium">Original High-Res JPEG</p>
        </div>
      </div>

      <button
        onClick={selectedCount > 0 ? onDownloadSelected : onDownloadAll}
        disabled={downloading || totalCount === 0}
        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold rounded-full shadow-lg shadow-indigo-600/30 transition-all flex items-center space-x-1.5 disabled:opacity-40"
      >
        <span>📥</span>
        <span>{downloading ? "Preparing ZIP..." : "Download Pack"}</span>
      </button>
    </div>
  );
}
