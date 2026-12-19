import Link from "next/link";

// Header (logo + links) and footer shared by the auth screens: register, verify, login.
// `headerLink` picks the link on the right: "login" (default) or "register" (the login page shows "Create Account").
export default function AuthShell({ children, headerLink = "login" }) {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-surface px-5 py-4 sm:px-10">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-control bg-navy">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-white">
              <path d="M22 10 12 5 2 10l10 5 10-5Z" />
              <path d="M6 12v5c3 2 9 2 12 0v-5" />
            </svg>
          </span>
          <span>
            <span className="block font-display text-xl font-extrabold leading-[1.1] text-navy">UniSpace</span>
            <span className="block text-[11px] font-bold tracking-[.08em] text-blue">CAMPUS NETWORK</span>
          </span>
        </Link>
        <nav className="flex items-center gap-7 text-[15px]">
          {/* Help page does not exist yet. */}
          <a href="#" className="font-medium text-slate-700 hover:text-navy">Help Center</a>
          {headerLink === "register" ? (
            <Link href="/register" className="font-semibold text-blue hover:text-navy">Create Account</Link>
          ) : (
            <Link href="/login" className="font-semibold text-blue hover:text-navy">Log In</Link>
          )}
        </nav>
      </header>

      {children}

      <footer className="flex flex-wrap justify-between gap-3 border-t border-line bg-surface px-5 py-5 text-[13px] text-slate-500 sm:px-10">
        <span>© 2026 UniSpace. Campus network for verified university students.</span>
        <span className="flex gap-6">
          <a href="#" className="font-medium text-slate-700 hover:text-navy">Privacy Policy</a>
          <a href="#" className="font-medium text-slate-700 hover:text-navy">Terms of Service</a>
        </span>
      </footer>
    </div>
  );
}
