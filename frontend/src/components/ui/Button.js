// Primary button. `loading` disables it and swaps the label, so a double click cannot send twice
// (money and account actions are pessimistic: see frontend/CLAUDE.md).
export default function Button({ children, loading = false, loadingText, disabled, className = "", ...rest }) {
  const off = disabled || loading;
  return (
    <button
      disabled={off}
      className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-control bg-navy text-base font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:bg-line disabled:text-slate-400 ${className}`}
      {...rest}
    >
      {loading ? loadingText || "Please wait…" : children}
    </button>
  );
}
