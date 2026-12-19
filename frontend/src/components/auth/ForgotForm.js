"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, ApiError } from "@/lib/api";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import OtpInput from "@/components/auth/OtpInput";

// Same email pattern as LoginForm and RegisterForm. The server still decides; this is quick feedback.
const EMAIL_PATTERN = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

// These mirror the backend rules (api-contract.md): reset code valid 10 minutes, one request per
// email per 60 s. They only drive the countdowns; the server still decides (RATE_LIMITED, OTP_EXPIRED).
const CODE_LIFETIME_S = 10 * 60;
const RESEND_COOLDOWN_S = 60;

const NETWORK_TEXT = "Could not reach the server. Check your connection and try again.";

const TONES = {
  error: "border-danger-line bg-danger-soft text-danger",
  warning: "border-warning-icon/30 bg-warning-soft text-warning",
  info: "border-line bg-blue-tint text-blue-strong",
};

const MAIL_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-slate-400">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

// Same markup as in VerifyForm and LoginForm (copied on purpose; one shared Notice comes in UC-24 task 7).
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
  <section className="flex w-full max-w-[560px] flex-col gap-[22px] rounded-auth border border-line bg-surface p-6 shadow-raised sm:p-10">
    {children}
  </section>
);

function clock(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function expiryText(s) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function ForgotForm() {
  const [step, setStep] = useState("email"); // email | code (steps 3 and 4 arrive in task 6)
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState(null); // { kind, title?, text, invalid? }
  const [loading, setLoading] = useState(false);
  const [sentAt, setSentAt] = useState(null); // ms when the last code request succeeded
  const [lastTryAt, setLastTryAt] = useState(null); // ms of the last request, for the 60 s cooldown
  const [now, setNow] = useState(() => Date.now());

  // One clock for both countdowns, only while the code step is shown; cleared when it is left.
  useEffect(() => {
    if (step !== "code") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  const expiresIn = sentAt ? Math.max(0, CODE_LIFETIME_S - Math.floor((now - sentAt) / 1000)) : null;
  const lastRequest = Math.max(sentAt || 0, lastTryAt || 0);
  const cooldown = lastRequest ? Math.max(0, RESEND_COOLDOWN_S - Math.floor((now - lastRequest) / 1000)) : 0;
  const expired = step === "code" && expiresIn === 0;

  // Asks the server for a code. Returns true when the request was accepted.
  // The answer is the same for every email (api-contract), so the page never says if the account exists.
  // The address is passed in because `email` in state may not be updated yet when this runs.
  async function requestCode(address) {
    setNotice(null);
    setLoading(true);
    const tried = Date.now();
    try {
      await apiFetch("/auth/forgot-password", { method: "POST", body: { email: address } });
      setSentAt(tried);
      setLastTryAt(tried);
      setNow(tried);
      return true;
    } catch (err) {
      // The server counts this try even when it fails, so start our cooldown too.
      setLastTryAt(tried);
      setNow(tried);
      if (!(err instanceof ApiError)) {
        console.error("Forgot-password request failed", err);
        setNotice({ kind: "error", text: NETWORK_TEXT });
      } else if (err.code === "VALIDATION_ERROR") {
        setEmailError(err.fields?.email || "Enter a valid email address");
        setStep("email");
      } else if (err.code === "RATE_LIMITED") {
        setNotice({ kind: "error", text: "Too many requests. Please wait a minute before asking for another code." });
      } else {
        console.error("Forgot-password failed", err.code, err.message);
        setNotice({ kind: "error", text: err.message });
      }
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function onSendCode(e) {
    e.preventDefault();
    if (loading) return;
    const clean = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(clean)) {
      setEmailError("Enter a valid email address");
      return;
    }
    setEmail(clean);
    setEmailError("");
    if (await requestCode(clean)) {
      setCode("");
      setStep("code");
    }
  }

  async function onResend() {
    if (loading || cooldown > 0) return;
    if (await requestCode(email)) {
      setCode("");
      setNotice({ kind: "info", text: "If an account exists, a new code is on its way. Check your inbox and spam folder." });
    }
  }

  function changeCode(next) {
    setCode(next);
    if (notice) setNotice(null);
  }

  function onContinue(e) {
    e.preventDefault();
    if (expired) return;
    if (code.length !== 6) {
      setNotice({ kind: "error", text: "Enter all 6 digits of the code.", invalid: true });
      return;
    }
    // Task 6 goes to the new-password step here. The code is checked by POST /auth/reset-password
    // together with the new password, so this step does not call the server.
  }

  function backToEmail() {
    setStep("email");
    setCode("");
    setNotice(null);
  }

  if (step === "email") {
    return (
      <Card>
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

        {notice && <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>}

        <form onSubmit={onSendCode} noValidate className="flex flex-col gap-[22px]">
          <Input
            id="fp-email"
            label="University email"
            type="email"
            icon={MAIL_ICON}
            placeholder="yourname@uog.edu.pk"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setEmailError("");
              setNotice(null);
            }}
            error={emailError}
          />
          <Button type="submit" loading={loading} loadingText="Sending code…">Send Code</Button>
        </form>

        <Link href="/login" className="self-center text-sm font-medium text-slate-700 hover:text-navy">← Back to log in</Link>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-start justify-end">
        <span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-strong">Step 2 of 3</span>
      </div>
      <div>
        <h1 className="font-display text-[28px] font-extrabold text-navy">Enter the reset code</h1>
        <p className="mt-2 text-[15px] leading-normal text-slate-500">
          If an account exists for <strong className="break-all text-ink">{email}</strong>, we sent a 6-digit code to it. Check your inbox and spam folder.
        </p>
        <button type="button" onClick={backToEmail} className="mt-1.5 text-sm font-semibold text-blue hover:text-navy">Use a different email</button>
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
          <OtpInput value={code} onChange={changeCode} invalid={Boolean(notice?.invalid)} disabled={expired || loading} autoFocus />
          {!expired && !notice && (
            <p className="mt-2 text-[13px] text-slate-500">5 attempts. After 5 wrong codes you must request a new one.</p>
          )}
        </div>

        {expired && (
          <Notice kind="warning" title="This code has expired.">
            Codes are valid for 10 minutes. Request a new one to continue.
          </Notice>
        )}
        {notice && <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>}

        {expired ? (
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
    </Card>
  );
}
