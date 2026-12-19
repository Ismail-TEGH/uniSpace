import Link from "next/link";
import Button from "@/components/ui/Button";
import OtpInput from "@/components/auth/OtpInput";

function clock(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function expiryText(s) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

// Step 2: the six-digit code. This step never calls the server; the code is checked together with
// the new password in step 3.
// `blocked` means the code cannot be used any more (expired or locked): the form then offers only
// "Resend Code". `blockedNotice` explains why and `notice` is any other message; both are built by
// ForgotForm. `invalid` turns the digit boxes red.
export default function CodeStep({
  email,
  code,
  onCodeChange,
  onContinue,
  onResend,
  onBackToEmail,
  expiresIn,
  cooldown,
  blocked,
  blockedNotice,
  notice,
  invalid,
  loading,
}) {
  return (
    <>
      <div className="flex items-start justify-end">
        <span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-strong">Step 2 of 3</span>
      </div>
      <div>
        <h1 className="font-display text-[28px] font-extrabold text-navy">Enter the reset code</h1>
        <p className="mt-2 text-[15px] leading-normal text-slate-500">
          If an account exists for <strong className="break-all text-ink">{email}</strong>, we sent a 6-digit code to it. Check your inbox and spam folder.
        </p>
        <button type="button" onClick={onBackToEmail} className="mt-1.5 text-sm font-semibold text-blue hover:text-navy">Use a different email</button>
      </div>

      <form onSubmit={onContinue} noValidate className="flex flex-col gap-[22px]">
        <div>
          <div className="mb-2.5 flex items-baseline justify-between">
            <label htmlFor="otp-1" className="text-sm font-semibold text-ink">Enter code</label>
            {expiresIn !== null && (
              <span className="text-sm text-slate-700">
                Expires in <strong className="text-navy">{expiryText(expiresIn)}</strong>
              </span>
            )}
          </div>
          <OtpInput value={code} onChange={onCodeChange} invalid={invalid} disabled={blocked || loading} autoFocus />
          {!blocked && !notice && (
            <p className="mt-2 text-[13px] text-slate-500">5 attempts. After 5 wrong codes you must request a new one.</p>
          )}
        </div>

        {blockedNotice}
        {notice}

        {blocked ? (
          <Button type="button" onClick={onResend} loading={loading} loadingText="Sending…" disabled={cooldown > 0}>
            {cooldown > 0 ? `Resend Code in ${clock(cooldown)}` : "Resend Code"}
          </Button>
        ) : (
          <>
            <Button type="submit" disabled={loading}>Continue</Button>
            <p className="text-center text-sm text-slate-500">
              Didn&apos;t get the code?{" "}
              {cooldown > 0 ? (
                <span className="font-semibold text-slate-400">Resend in {clock(cooldown)}</span>
              ) : (
                <button type="button" onClick={onResend} disabled={loading} className="font-semibold text-blue hover:text-navy disabled:text-slate-400">
                  {loading ? "Sending…" : "Resend code"}
                </button>
              )}
            </p>
          </>
        )}
      </form>

      <Link href="/login" className="self-center text-sm font-medium text-slate-700 hover:text-navy">← Back to log in</Link>
    </>
  );
}
