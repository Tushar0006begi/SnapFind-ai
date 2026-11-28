import { useState } from "react";

export default function NotifyOptIn({ onSave, saved }) {
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);

  if (saved) {
    return (
      <div className="px-6 py-4 text-center text-ink-soft text-xs font-body">
        You're set — we'll email you when new photos of you are added.
      </div>
    );
  }

  return (
    <div className="px-6 py-6 border-t border-ink-soft/15 text-center">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="text-gold text-xs font-body uppercase tracking-wide underline underline-offset-4"
        >
          Notify me when new photos are added
        </button>
      ) : (
        <div className="flex flex-col items-center gap-3 max-w-xs mx-auto">
          <p className="text-ink-soft text-xs font-body">
            The photographer is still shooting — we'll email you as soon as new matches show up.
          </p>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your@email.com"
            className="w-full px-3 py-2 text-sm font-body bg-paper-dim border border-ink-soft/20 rounded-card focus:outline-none focus:border-gold"
          />
          <button
            onClick={() => onSave({ email })}
            disabled={!email.includes("@")}
            className="w-full bg-maroon text-paper text-xs font-body uppercase tracking-wide py-2.5 rounded-card disabled:opacity-40"
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}
