// Sharp and flat signs and note names, shared by every game in the preview.
// Moved here unchanged from CircleGame.jsx. Styles are in circle.css.

/* ---------- sharp and flat signs, drawn so every browser shows the same shape ---------- */

export function Accidental({ kind, h }) {
  const sharp = kind === "#";
  return (
    <svg className={"cg-acc cg-acc-" + (sharp ? "sharp" : "flat")} width={h * (sharp ? 0.56 : 0.5)} height={h}
      viewBox={sharp ? "0 0 56 100" : "0 0 50 100"} aria-hidden="true" focusable="false">
      {sharp ? (
        <>
          <path d="M18 9V100M38 0V91" stroke="currentColor" strokeWidth="8.5" fill="none" />
          <path d="M0 38L56 24V38L0 52ZM0 74L56 60V74L0 88Z" fill="currentColor" />
        </>
      ) : (
        <>
          <path d="M10 0V99" stroke="currentColor" strokeWidth="11" fill="none" strokeLinecap="round" />
          <path fillRule="evenodd" fill="currentColor"
            d="M10 55C22 41 50 41 50 62C50 81 27 93 10 100ZM15 70C21 62 35 59 35 66C35 73 25 82 15 87Z" />
        </>
      )}
    </svg>
  );
}

export function Note({ name, size }) {
  const kind = name[1];
  return (
    <span className="cg-note">
      <span>{name[0]}</span>
      {kind && <Accidental kind={kind} h={size * (kind === "#" ? 0.74 : 0.68)} />}
    </span>
  );
}
