export default function CategoryFilter({ categories, active, onChange }) {
  const all = ["My Photos", ...categories];

  return (
    <div className="flex gap-2 overflow-x-auto px-6 py-4 no-scrollbar">
      {all.map((cat) => {
        const isActive = active === cat;
        return (
          <button
            key={cat}
            onClick={() => onChange(cat)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-body tracking-wide uppercase border transition-colors ${
              isActive
                ? "bg-maroon text-paper border-maroon"
                : "bg-transparent text-ink-soft border-ink-soft/30 hover:border-gold"
            }`}
          >
            {cat}
          </button>
        );
      })}
    </div>
  );
}
