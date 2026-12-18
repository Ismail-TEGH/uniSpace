"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

// Same email pattern as RegisterForm (zod 4.6 default). The server still decides; this is quick feedback.
// The register password rules are NOT applied here: login only needs a non-empty password.
const EMAIL_PATTERN = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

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

const LOCK_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-slate-400">
    <rect x="4" y="10" width="16" height="11" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
  </svg>
);

function Notice({ kind, title, children, icon }) {
  return (
    <div role="alert" className={`flex gap-3 rounded-xl border px-4 py-3.5 ${TONES[kind]}`}>
      {icon || (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 flex-none">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16h.01" />
        </svg>
      )}
      <div className="text-sm leading-normal text-ink">
        {title && <strong className="block">{title}</strong>}
        {children}
      </div>
    </div>
  );
}

const Card = ({ children }) => (
  <section className="flex w-full min-w-0 max-w-[480px] flex-none basis-[480px] flex-col gap-5 rounded-auth border border-line bg-surface p-6 shadow-raised sm:p-10">
    {children}
  </section>
);

// Full-card states for suspended and inactive university (log-in--suspended-account, log-in--university-inactive).
function BlockedCard({ tone, badge, title, subtitle, noticeTitle, noticeText, onBack }) {
  const red = tone === "error";
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <span className={`flex size-14 items-center justify-center rounded-[14px] ${red ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"}`}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {red ? (
              <>
                <circle cx="12" cy="12" r="9" />
                <path d="m5.6 5.6 12.8 12.8" />
              </>
            ) : (
              <>
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </>
            )}
          </svg>
        </span>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${red ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"}`}>{badge}</span>
      </div>
      <div>
        <h1 className="font-display text-2xl font-extrabold text-navy">{title}</h1>
        <p className="mt-1.5 text-[15px] leading-normal text-slate-500">{subtitle}</p>
      </div>
      <Notice kind={tone} title={noticeTitle}>{noticeText}</Notice>
      {/* Help page does not exist yet. */}
      <a href="#" className="flex h-[50px] items-center justify-center rounded-control border border-line-strong bg-surface text-base font-semibold text-navy hover:border-navy">
        Contact Help Center
      </a>
      <button type="button" onClick={onBack} className="text-center text-sm font-medium text-slate-700 hover:text-navy">
        ← Back to log in
      </button>
    </Card>
  );
}

export default function LoginForm() {
  const router = useRouter();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({}); // per-field messages
  const [badLogin, setBadLogin] = useState(false); // INVALID_CREDENTIALS: both fields red, no text per field
  const [notice, setNotice] = useState(null); // { kind, title?, text }
  const [view, setView] = useState("form"); // form | unverified | suspended | inactive
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(null); // "verify" | "resend" | null (which unverified button is busy)

  function change(field) {
    return (e) => {
      setValues((v) => ({ ...v, [field]: e.target.value }));
      setErrors((er) => ({ ...er, [field]: undefined }));
      setBadLogin(false);
      setNotice(null);
    };
  }

  function backToForm() {
    setView("form");
    setNotice(null);
    setBadLogin(false);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;

    const found = {};
    if (!EMAIL_PATTERN.test(values.email.trim().toLowerCase())) found.email = "Enter a valid email address";
    if (values.password.length === 0) found.password = "Enter your password";
    setErrors(found);
    setNotice(null);
    setBadLogin(false);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      await apiFetch("/auth/login", {
        method: "POST",
        body: { email: values.email.trim().toLowerCase(), password: values.password },
      });
      router.push("/dashboard");
      return; // keep the button disabled while the page changes
    } catch (err) {
      if (!(err instanceof ApiError)) {
        console.error("Login request failed", err);
        setNotice({ kind: "error", text: NETWORK_TEXT });
      } else {
        switch (err.code) {
          case "VALIDATION_ERROR":
            setErrors(err.fields || {});
            if (!err.fields) setNotice({ kind: "error", text: err.message });
            break;
          case "INVALID_CREDENTIALS":
            // Never say which field was wrong: one notice, both fields red.
            setBadLogin(true);
            setNotice({ kind: "error", title: "Email or password is incorrect.", text: "Check your details and try again." });
            break;
          case "ACCOUNT_NOT_VERIFIED":
            setView("unverified");
            break;
          case "ACCOUNT_SUSPENDED":
            setView("suspended");
            break;
          case "UNIVERSITY_INACTIVE":
            setView("inactive");
            break;
          case "RATE_LIMITED":
            setNotice({ kind: "error", text: "Too many attempts. Please wait a few minutes and try again." });
            break;
          default:
            console.error("Login failed", err.code, err.message);
            setNotice({ kind: "error", text: err.message });
        }
      }
      setLoading(false);
    }
  }

  // Asks the server for a new code. Returns "sent" | "rate" | "failed" | "network" | "other".
  async function requestCode(email) {
    try {
      await apiFetch("/auth/resend-otp", { method: "POST", body: { email } });
      return "sent";
    } catch (err) {
      if (!(err instanceof ApiError)) {
        console.error("Resend request failed", err);
        return "network";
      }
      if (err.code === "RATE_LIMITED") return "rate";
      if (err.code === "EMAIL_SEND_FAILED") return "failed";
      console.error("Resend failed", err.code, err.message);
      return "other";
    }
  }

  // Same key as RegisterForm and VerifyForm: the verify page timer reads it.
  const startKey = (email) => `otpStart:${email}`;

  async function onVerifyNow() {
    if (sending) return;
    const email = values.email.trim().toLowerCase();
    setSending("verify");
    setNotice(null);
    const result = await requestCode(email);
    if (result === "network" || result === "other") {
      setNotice({ kind: "error", text: result === "network" ? NETWORK_TEXT : "Something went wrong. Please try again." });
      setSending(null);
      return;
    }
    const params = new URLSearchParams({ email });
    if (result === "sent") sessionStorage.setItem(startKey(email), String(Date.now()));
    // "rate": a code was just sent, the earlier one is still valid, so keep its saved time.
    if (result === "failed") {
      sessionStorage.removeItem(startKey(email));
      params.set("sent", "0");
    }
    router.push(`/verify-email?${params}`);
  }

  async function onResend() {
    if (sending) return;
    const email = values.email.trim().toLowerCase();
    setSending("resend");
    setNotice(null);
    const result = await requestCode(email);
    if (result === "sent") {
      sessionStorage.setItem(startKey(email), String(Date.now()));
      setNotice({ kind: "info", text: "We sent a new code. Check your inbox and spam folder." });
    } else if (result === "rate") {
      setNotice({ kind: "error", text: "A code was just sent. Please wait a minute before asking for another." });
    } else if (result === "failed") {
      setNotice({ kind: "error", text: "We could not send the email. Try again in a minute." });
    } else if (result === "network") {
      setNotice({ kind: "error", text: NETWORK_TEXT });
    } else {
      setNotice({ kind: "error", text: "Something went wrong. Please try again." });
    }
    setSending(null);
  }

  if (view === "suspended") {
    return (
      <BlockedCard
        tone="error"
        badge="Suspended"
        title="Your account is suspended"
        subtitle="You cannot log in or use UniSpace right now."
        noticeTitle="Suspended by the UniSpace admin."
        noticeText="Your bookings and escrow are on hold until the admin reviews your account."
        onBack={backToForm}
      />
    );
  }

  if (view === "inactive") {
    return (
      <BlockedCard
        tone="warning"
        badge="Unavailable"
        title="Your university is not active on UniSpace"
        subtitle="Log-in is paused for all students of this university."
        noticeTitle="Your university is currently inactive."
        noticeText="Your account, bookings and wallet are kept. You can log in again when the UniSpace Admin reactivates the university."
        onBack={backToForm}
      />
    );
  }

  if (view === "unverified") {
    return (
      <Card>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy">Welcome back</h1>
          <p className="mt-1.5 text-[15px] leading-normal text-slate-500">Log in with your university email.</p>
        </div>
        <Notice
          kind="warning"
          title="Your email is not verified yet."
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 flex-none">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          }
        >
          Enter the 6-digit code we sent to your university email to activate your account.
        </Notice>
        {notice && <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>}
        <Input
          id="l-email"
          label="University email"
          type="email"
          icon={MAIL_ICON}
          autoComplete="email"
          value={values.email}
          onChange={change("email")}
        />
        <Button type="button" onClick={onVerifyNow} loading={sending === "verify"} loadingText="Sending code…" disabled={sending !== null}>
          Verify Email Now
        </Button>
        <button
          type="button"
          onClick={onResend}
          disabled={sending !== null}
          className="flex h-[52px] w-full items-center justify-center rounded-control border border-line-strong bg-surface text-base font-semibold text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:text-slate-400"
        >
          {sending === "resend" ? "Sending…" : "Resend Code"}
        </button>
        <button type="button" onClick={backToForm} className="text-center text-sm font-medium text-slate-700 hover:text-navy">
          ← Back to log in
        </button>
      </Card>
    );
  }

  return (
    <Card>
      <div>
        <h2 className="font-display text-[28px] font-extrabold text-navy">Log in to UniSpace</h2>
        <p className="mt-1.5 text-[15px] text-slate-500">Use your university email and password.</p>
      </div>

      {notice && <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Input
          id="l-email"
          label="University email"
          type="email"
          icon={MAIL_ICON}
          placeholder="yourname@uog.edu.pk"
          autoComplete="email"
          value={values.email}
          onChange={change("email")}
          error={errors.email}
          invalid={badLogin}
        />
        <Input
          id="l-pw"
          label="Password"
          type="password"
          icon={LOCK_ICON}
          placeholder="Enter your password"
          autoComplete="current-password"
          value={values.password}
          onChange={change("password")}
          error={errors.password}
          invalid={badLogin}
        />
        <div className="-mt-2 text-right">
          {/* /forgot-password is a placeholder until UC-24. */}
          <Link href="/forgot-password" className="text-sm font-semibold text-blue hover:text-navy">Forgot password?</Link>
        </div>
        <Button type="submit" loading={loading} loadingText="Logging in…">
          Log In
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Button>
      </form>

      <p className="text-center text-sm text-slate-500">
        New to UniSpace?{" "}
        <Link href="/register" className="font-semibold text-blue hover:text-navy">Create Account</Link>
      </p>
    </Card>
  );
}
