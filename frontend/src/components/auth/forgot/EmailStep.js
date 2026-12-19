import Link from "next/link";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

const MAIL_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-slate-400">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

// Step 1: ask for the university email. A presentational piece: ForgotForm owns the state and
// passes values and callbacks in. `notice` is an already-built alert element (or null).
export default function EmailStep({ email, emailError, onEmailChange, onSubmit, loading, notice }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-14 items-center justify-center rounded-[14px] bg-blue-soft">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-blue">
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
        </span>
        <span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-strong">Step 1 of 3</span>
      </div>
      <div>
        <h1 className="font-display text-[28px] font-extrabold text-navy">Forgot your password?</h1>
        <p className="mt-2 text-[15px] leading-normal text-slate-500">
          Enter your university email. If an account exists, we will send a 6-digit code.
        </p>
      </div>

      {notice}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-[22px]">
        <Input
          id="fp-email"
          label="University email"
          type="email"
          icon={MAIL_ICON}
          placeholder="yourname@uog.edu.pk"
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          error={emailError}
        />
        <Button type="submit" loading={loading} loadingText="Sending code…">Send Code</Button>
      </form>

      <Link href="/login" className="self-center text-sm font-medium text-slate-700 hover:text-navy">← Back to log in</Link>
    </>
  );
}
