const TONES = {
  error: "border-danger-line bg-danger-soft text-danger",
  warning: "border-warning-icon/30 bg-warning-soft text-warning",
  info: "border-line bg-blue-tint text-blue-strong",
  success: "border-success/30 bg-success-soft text-success",
};

const DEFAULT_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 flex-none">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </svg>
);

// Alert box used by every auth form. kind: "error" | "warning" | "info" | "success". `icon` replaces the default.
export default function Notice({ kind, title, icon, children }) {
  return (
    <div role="alert" className={`flex gap-3 rounded-xl border px-4 py-3.5 ${TONES[kind]}`}>
      {icon || DEFAULT_ICON}
      <div className="text-sm leading-normal text-ink">
        {title && <strong className="block">{title}</strong>}
        {children}
      </div>
    </div>
  );
}
