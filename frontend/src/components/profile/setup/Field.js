// Shared bits of the profile cards (UC-03): the label row with its "Required" / "Optional" badge, the hint
// and error lines, and the class of a plain text control (input, select, textarea).

export function controlClass(error) {
  return `w-full rounded-control border px-3.5 text-base sm:text-[15px] outline-none focus:ring-2 ${
    error ? "border-danger-strong bg-danger-soft/30 focus:ring-danger-strong/20" : "border-line-strong bg-surface focus:border-blue focus:ring-blue/20"
  }`;
}

// `required`: true shows "Required", false shows "Optional", undefined shows no badge.
export default function Field({ id, label, required, hint, error, children }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {required !== undefined && <span className={`text-xs font-semibold ${required ? "text-danger" : "text-slate-500"}`}>{required ? "Required" : "Optional"}</span>}
      </div>
      {children}
      {error ? (
        <div id={`${id}-error`} className="mt-1.5 text-[13px] leading-[1.45] text-danger">
          {error}
        </div>
      ) : hint ? (
        <div id={`${id}-hint`} className="mt-1.5 text-[13px] text-slate-500">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
