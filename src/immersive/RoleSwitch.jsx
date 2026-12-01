import { useEffect, useRef, useState } from "react";
import { ROLES } from "./menuItems.js";

// Preview only: choose whose menu to look at.
export default function RoleSwitch({ role, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const current = ROLES.find((r) => r.id === role) || ROLES[0];

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div className="imo-role" ref={box}>
      {open && (
        <div className="imo-role-list" role="radiogroup" aria-label="Preview as">
          {ROLES.map((r) => (
            <button key={r.id} type="button" className="imo-role-opt" role="radio" aria-checked={r.id === role}
              onClick={() => { setOpen(false); onChange(r.id); }}>{r.label}</button>
          ))}
        </div>
      )}
      <button type="button" className="imo-role-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span>Preview as</span><b>{current.label}</b>
      </button>
    </div>
  );
}
