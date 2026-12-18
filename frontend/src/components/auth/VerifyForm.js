"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import Button from "@/components/ui/Button";
import OtpInput from "@/components/auth/OtpInput";

// These mirror the backend rules (api-contract.md): code valid 10 minutes, one resend per 60 s.
// They only drive the countdowns; the server still decides (OTP_EXPIRED, RATE_LIMITED).
const CODE_LIFETIME_S = 10 * 60;
const RESEND_COOLDOWN_S = 60;
const REDIRECT_DELAY_MS = 2000;

// The API does not return when a code expires, so the time the code was sent is kept in
// sessionStorage under this key. RegisterForm writes the same key after a successful register.
const startKey = (email) => `otpStart:${email}`;

function expiryText(s) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function cooldownText(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ali.tariq@uog.edu.pk -> a***.t***@uog.edu.pk
function maskEmail(email) {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  return `${local.split(".").map((part) => `${part[0] || ""}***`).join(".")}@${domain}`;
}

const TONES = {
  error: "border-danger-line bg-danger-soft text-danger",
  warning: "border-warning-icon/30 bg-warning-soft text-warning",
  info: "border-line bg-blue-tint text-blue-strong",
};

function Notice({ kind, title, children }) {
  return (
    <div role="alert" className={`flex gap-3 rounded-xl border px-4 py-3.5 ${TONES[kind]}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 flex-none">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
      <div className="text-sm leading-normal text-ink">
        {title && <strong className="block">{title}</strong>}
        {children}
      </div>
    </div>
  );
}

const Card = ({ children }) => (
  <section className="flex w-full max-w-[500px] flex-col gap-[22px] rounded-auth border border-line bg-surface p-6 shadow-raised sm:p-10">
    {children}
  </section>
);

export default function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const email = (params.get("email") || "").trim().toLowerCase();

  const [code, setCode] = useState("");
  const [view, setView] = useState("enter"); // enter | expired | locked | done
  const [notice, setNotice] = useState(null); // { kind, title?, text, invalid? }
  const [sendFailed, setSendFailed] = useState(params.get("sent") === "0");
  const alreadyPending = params.get("pending") === "1"; // set by the register page (api-contract: alreadyPending)
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resentAt, setResentAt] = useState(null); // set when a resend succeeds on this page
  const [lastResendAt, setLastResendAt] = useState(null); // last resend try, for the 60 s cooldown
  const [now, setNow] = useState(() => Date.now());

  // The send time saved by the register page (survives a refresh in the same tab).
  // useSyncExternalStore reads browser storage safely: the server render sees null, so
  // there is no hydration mismatch. Nothing changes it from outside this tab, so no subscription.
  const savedStart = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem(startKey(email)),
    () => null,
  );
  const startedAt = resentAt ?? (Number(savedStart) || null); // ms, null = unknown

  // One clock for both countdowns; cleared when the page is left.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // After success the server has already signed the student in (cookies set by verify-otp),
  // so show the message for a moment, then go to the dashboard. UC-03 will send them to profile setup.
  useEffect(() => {
    if (view !== "done") return;
    const id = setTimeout(() => router.push("/dashboard"), REDIRECT_DELAY_MS);
    return () => clearTimeout(id);
  }, [view, router]);

  const expiresIn = startedAt ? Math.max(0, CODE_LIFETIME_S - Math.floor((now - startedAt) / 1000)) : null;
  const lastSent = Math.max(startedAt || 0, lastResendAt || 0);
  const cooldown = lastSent ? Math.max(0, RESEND_COOLDOWN_S - Math.floor((now - lastSent) / 1000)) : 0;
  const mode = view === "enter" && expiresIn === 0 ? "expired" : view;

  function changeCode(next) {
    setCode(next);
    if (notice) setNotice(null);
  }

  function handleVerifyError(err) {
    if (!(err instanceof ApiError)) {
      console.error("Verify request failed", err);
      setNotice({ kind: "error", text: "Could not reach the server. Check your connection and try again." });
      return;
    }
    switch (err.code) {
      case "OTP_INVALID":
        setNotice({ kind: "error", title: "Wrong code.", text: "After 5 wrong tries the code is locked.", invalid: true });
        break;
      case "OTP_EXPIRED":
        setCode("");
        setNotice(null);
        setView("expired");
        break;
      case "OTP_LOCKED":
        setCode("");
        setNotice(null);
        setView("locked");
        break;
      case "ALREADY_VERIFIED":
        setNotice({ kind: "info", title: "This email is already verified.", text: "You can log in now." });
        break;
      case "RATE_LIMITED":
        setNotice({ kind: "error", text: "Too many attempts. Please wait a few minutes and try again." });
        break;
      default:
        console.error("Verify failed", err.code, err.message);
        setNotice({ kind: "error", text: err.message });
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (loading || mode !== "enter") return;
    if (code.length !== 6) {
      setNotice({ kind: "error", text: "Enter all 6 digits of the code.", invalid: true });
      return;
    }
    setNotice(null);
    setLoading(true);
    try {
      await apiFetch("/auth/verify-otp", { method: "POST", body: { email, code } });
      sessionStorage.removeItem(startKey(email));
      setView("done");
      return; // the page changes; no need to re-enable the button
    } catch (err) {
      handleVerifyError(err);
    }
    setLoading(false);
  }

  async function onResend() {
    if (resending || cooldown > 0) return;
    setResending(true);
    setNotice(null);
    try {
      await apiFetch("/auth/resend-otp", { method: "POST", body: { email } });
      const sentAt = Date.now();
      sessionStorage.setItem(startKey(email), String(sentAt));
      setResentAt(sentAt);
      setNow(sentAt);
      setCode("");
      setSendFailed(false);
      setView("enter");
      setNotice({ kind: "info", text: "A new code is on its way. Check your inbox and spam folder." });
    } catch (err) {
      // The server counts this try even when it fails, so start our cooldown too.
      setLastResendAt(Date.now());
      if (!(err instanceof ApiError)) {
        console.error("Resend request failed", err);
        setNotice({ kind: "error", text: "Could not reach the server. Check your connection and try again." });
      } else if (err.code === "RATE_LIMITED") {
        setNotice({ kind: "error", text: "Too many requests. Please wait a minute before asking for another code." });
      } else if (err.code === "EMAIL_SEND_FAILED") {
        setNotice({ kind: "error", text: "We could not send the email. Try again in a minute." });
      } else {
        console.error("Resend failed", err.code, err.message);
        setNotice({ kind: "error", text: err.message });
      }
    } finally {
      setResending(false);
    }
  }

  if (!email) {
    return (
      <Card>
        <h1 className="text-center font-display text-[28px] font-extrabold text-navy">Verify your university email</h1>
        <Notice kind="warning">We don&apos;t know which email to verify. Please register first.</Notice>
        <Link href="/register" className="text-center text-sm font-semibold text-blue hover:text-navy">← Back to registration</Link>
      </Card>
    );
  }

  if (mode === "done") {
    return (
      <Card>
        <div className="flex size-16 items-center justify-center self-center rounded-2xl bg-success-soft">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-success">
            <path d="m5 12 5 5 9-10" />
          </svg>
        </div>
        <div role="status" className="text-center">
          <h1 className="font-display text-[28px] font-extrabold text-navy">Email verified</h1>
          <p className="mt-2 text-[15px] leading-normal text-slate-500">Your account is ready. Taking you to your dashboard…</p>
        </div>
        <Link href="/dashboard" className="text-center text-sm font-semibold text-blue hover:text-navy">Go to your dashboard now</Link>
      </Card>
    );
  }

  if (mode === "locked") {
    return (
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="flex size-14 items-center justify-center rounded-[14px] bg-danger-soft">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-danger">
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
          </div>
          <span className="rounded-full bg-danger-soft px-3 py-1 text-xs font-bold text-danger">Locked</span>
        </div>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy">Verification locked</h1>
          <p className="mt-1.5 text-[15px] leading-normal text-slate-500">You entered a wrong code 5 times.</p>
        </div>
        <Notice kind="error" title="For your security, this code is now blocked.">
          Request a new code to try again. A new code also gives you 5 new attempts.
        </Notice>
        {notice && <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>}
        <Button type="button" onClick={onResend} loading={resending} loadingText="Sending…" disabled={cooldown > 0}>
          {cooldown > 0 ? `Send New Code in ${cooldownText(cooldown)}` : "Send New Code"}
        </Button>
        <p className="text-center text-sm text-slate-500">
          Need help? {/* Help page does not exist yet. */}
          <a href="#" className="font-semibold text-blue hover:text-navy">Contact Help Center</a>
        </p>
      </Card>
    );
  }

  const expired = mode === "expired";
  return (
    <Card>
      <span className="self-center rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-strong">Step 2 of 3 · Verify email</span>
      <div className="flex size-16 items-center justify-center self-center rounded-2xl bg-blue-soft">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="text-blue">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      </div>
      <div className="text-center">
        <h1 className="font-display text-[28px] font-extrabold text-navy">Verify your university email</h1>
        <p className="mt-2 text-[15px] leading-normal text-slate-500">
          We sent a 6-digit code to <strong className="break-all text-ink">{maskEmail(email)}</strong>
        </p>
        <Link href="/register" className="mt-1.5 inline-block text-sm font-semibold text-blue hover:text-navy">Change email</Link>
      </div>

      {alreadyPending && (
        <Notice kind="info" title="You already started registering with this email.">
          We sent a new code. Your password is the one you chose the first time. If you forgot it, verify your email first,
          then use{" "}
          {/* /forgot-password is a placeholder until UC-24. */}
          <Link href="/forgot-password" className="font-semibold text-blue hover:text-navy">Forgot password</Link>.
        </Notice>
      )}

      {sendFailed && !expired && (
        <Notice kind="warning" title="We couldn't send the email.">
          Your account is saved. Tap “Resend code” to get a new code.
        </Notice>
      )}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-[22px]">
        <div>
          <div className="mb-2.5 flex items-baseline justify-between">
            <label htmlFor="otp-1" className="text-sm font-semibold text-ink">Enter code</label>
            {expiresIn !== null && (
              <span className="text-sm text-slate-700">
                Expires in <strong className="text-navy">{expiryText(expiresIn)}</strong>
              </span>
            )}
          </div>
          <OtpInput value={code} onChange={changeCode} invalid={Boolean(notice?.invalid)} disabled={expired || loading} autoFocus />
          {!expired && !notice && (
            <p className="mt-2 text-[13px] text-slate-500">Check your university inbox and spam folder. You have 5 attempts.</p>
          )}
        </div>

        {expired && (
          <Notice kind="warning" title="This code has expired.">
            Codes are valid for 10 minutes. Request a new one to continue.
          </Notice>
        )}
        {notice && <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>}

        {expired ? (
          <Button type="button" onClick={onResend} loading={resending} loadingText="Sending…" disabled={cooldown > 0}>
            {cooldown > 0 ? `Resend Code in ${cooldownText(cooldown)}` : "Resend Code"}
          </Button>
        ) : (
          <>
            <Button type="submit" loading={loading} loadingText="Verifying…">Verify Email</Button>
            <p className="text-center text-sm text-slate-500">
              Didn&apos;t get the code?{" "}
              {cooldown > 0 ? (
                <span className="font-semibold text-slate-400">Resend in {cooldownText(cooldown)}</span>
              ) : (
                <button type="button" onClick={onResend} disabled={resending} className="font-semibold text-blue hover:text-navy disabled:text-slate-400">
                  {resending ? "Sending…" : "Resend code"}
                </button>
              )}
            </p>
          </>
        )}
      </form>

      <Link href="/register" className="self-center text-sm font-medium text-slate-700 hover:text-navy">← Back to registration</Link>
    </Card>
  );
}
