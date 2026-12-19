"use client";

import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import EmailStep from "@/components/auth/forgot/EmailStep";
import CodeStep from "@/components/auth/forgot/CodeStep";
import NewPasswordStep from "@/components/auth/forgot/NewPasswordStep";
import SuccessStep from "@/components/auth/forgot/SuccessStep";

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

// Same rules as the register form (8 to 72 characters, a letter, a digit, not trimmed).
function checkPassword(password, confirm) {
  const errors = {};
  if (password.length < 8) errors.password = "Password must be at least 8 characters";
  else if (password.length > 72) errors.password = "Password must be at most 72 characters";
  else if (!/[A-Za-z]/.test(password)) errors.password = "Password must contain a letter";
  else if (!/[0-9]/.test(password)) errors.password = "Password must contain a digit";
  if (!errors.password && confirm !== password) errors.confirm = "Passwords do not match";
  return errors;
}

// The four steps (email, code, new password, success) live in components/auth/forgot/. This parent
// owns ALL the state, so the typed password survives a trip back to the code step.
export default function ForgotForm() {
  const [step, setStep] = useState("email"); // email | code | password | done
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordErrors, setPasswordErrors] = useState({});
  const [notice, setNotice] = useState(null); // { kind, title?, text, invalid? }
  const [blockedBy, setBlockedBy] = useState(null); // null | "expired" | "locked" (the server refused the code)
  const [loading, setLoading] = useState(false);
  const [sentAt, setSentAt] = useState(null); // ms when the last code request succeeded
  const [lastTryAt, setLastTryAt] = useState(null); // ms of the last request, for the 60 s cooldown
  const [now, setNow] = useState(() => Date.now());

  // One clock for both countdowns, only while a step that uses them is shown; cleared when it is left.
  useEffect(() => {
    if (step !== "code" && step !== "password") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  const timerExpired = sentAt !== null && now - sentAt >= CODE_LIFETIME_S * 1000;
  const expired = blockedBy === "expired" || timerExpired;
  const locked = blockedBy === "locked";
  const expiresIn = expired ? 0 : sentAt ? Math.max(0, CODE_LIFETIME_S - Math.floor((now - sentAt) / 1000)) : null;
  const lastRequest = Math.max(sentAt || 0, lastTryAt || 0);
  const cooldown = lastRequest ? Math.max(0, RESEND_COOLDOWN_S - Math.floor((now - lastRequest) / 1000)) : 0;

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
      setBlockedBy(null); // a new code replaces the expired or locked one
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

  function changeEmail(value) {
    setEmail(value);
    setEmailError("");
    setNotice(null);
  }

  function changeCode(next) {
    setCode(next);
    if (notice) setNotice(null);
  }

  function onContinue(e) {
    e.preventDefault();
    if (expired || locked) return;
    if (code.length !== 6) {
      setNotice({ kind: "error", text: "Enter all 6 digits of the code.", invalid: true });
      return;
    }
    // The code is checked by POST /auth/reset-password together with the new password,
    // so this step does not call the server.
    setNotice(null);
    setStep("password");
  }

  function backToEmail() {
    setStep("email");
    setCode("");
    setNotice(null);
    setBlockedBy(null);
    setSentAt(null);
  }

  function changePassword(value) {
    setPassword(value);
    setPasswordErrors((errs) => ({ ...errs, password: undefined }));
    setNotice(null);
  }

  function changeConfirm(value) {
    setConfirm(value);
    setPasswordErrors((errs) => ({ ...errs, confirm: undefined }));
    setNotice(null);
  }

  // Sends email + code + new password in one call (spec decision). A wrong, expired or locked code
  // sends the student back to the code step; the typed password stays in state.
  async function onResetPassword(e) {
    e.preventDefault();
    if (loading) return;
    const found = checkPassword(password, confirm);
    if (Object.keys(found).length > 0) {
      setPasswordErrors(found);
      return;
    }
    setPasswordErrors({});
    setNotice(null);
    setLoading(true);
    try {
      await apiFetch("/auth/reset-password", { method: "POST", body: { email, code, newPassword: password } });
      setPassword("");
      setConfirm("");
      setCode("");
      setStep("done");
    } catch (err) {
      if (!(err instanceof ApiError)) {
        console.error("Reset-password request failed", err);
        setNotice({ kind: "error", text: NETWORK_TEXT });
      } else if (err.code === "OTP_INVALID") {
        setCode("");
        setNotice({ kind: "error", title: "That code is not correct.", text: "Enter the code again. Your new password is kept.", invalid: true });
        setStep("code");
      } else if (err.code === "OTP_EXPIRED") {
        setCode("");
        setBlockedBy("expired");
        setStep("code");
      } else if (err.code === "OTP_LOCKED") {
        setCode("");
        setBlockedBy("locked");
        setStep("code");
      } else if (err.code === "VALIDATION_ERROR") {
        if (err.fields?.email) {
          setEmailError(err.fields.email);
          setStep("email");
        } else if (err.fields?.code) {
          setCode("");
          setNotice({ kind: "error", text: "Enter all 6 digits of the code.", invalid: true });
          setStep("code");
        } else {
          setPasswordErrors({ password: err.fields?.newPassword || err.message });
        }
      } else if (err.code === "RATE_LIMITED") {
        setNotice({ kind: "error", text: "Too many attempts. Please wait a few minutes and try again." });
      } else {
        console.error("Reset-password failed", err.code, err.message);
        setNotice({ kind: "error", text: err.message });
      }
    } finally {
      setLoading(false);
    }
  }

  const noticeEl = notice ? <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice> : null;

  let blockedNotice = null;
  if (locked) {
    blockedNotice = (
      <Notice kind="warning" title="This code is locked.">
        There were 5 wrong tries. Request a new code to continue. Your new password is kept.
      </Notice>
    );
  } else if (expired) {
    blockedNotice = (
      <Notice kind="warning" title="This code has expired.">
        Codes are valid for 10 minutes. Request a new one to continue.
      </Notice>
    );
  }

  return (
    <Card>
      {step === "email" && (
        <EmailStep
          email={email}
          emailError={emailError}
          onEmailChange={changeEmail}
          onSubmit={onSendCode}
          loading={loading}
          notice={noticeEl}
        />
      )}
      {step === "code" && (
        <CodeStep
          email={email}
          code={code}
          onCodeChange={changeCode}
          onContinue={onContinue}
          onResend={onResend}
          onBackToEmail={backToEmail}
          expiresIn={expiresIn}
          cooldown={cooldown}
          blocked={expired || locked}
          blockedNotice={blockedNotice}
          notice={noticeEl}
          invalid={Boolean(notice?.invalid)}
          loading={loading}
        />
      )}
      {step === "password" && (
        <NewPasswordStep
          password={password}
          confirm={confirm}
          errors={passwordErrors}
          onPasswordChange={changePassword}
          onConfirmChange={changeConfirm}
          onSubmit={onResetPassword}
          loading={loading}
          notice={noticeEl}
        />
      )}
      {step === "done" && <SuccessStep />}
    </Card>
  );
}
