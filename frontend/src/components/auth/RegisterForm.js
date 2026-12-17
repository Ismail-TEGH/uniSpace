"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

// Client checks copy backend/src/validators/auth.validator.js exactly, so the form allows
// what the server allows and rejects what it rejects. The server still decides (validation
// at the boundary); these only give quick feedback.
//   fullName: trimmed, 2 to 100 characters
//   email:    trimmed, lower-cased, zod's default email pattern (zod 4.6)
//   password: 8 to 72 characters, one letter A-Z/a-z, one digit (not trimmed)
const EMAIL_PATTERN = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

function checkForm({ fullName, email, password, confirm, agreed }) {
  const errors = {};

  const name = fullName.trim();
  if (name.length < 2) errors.fullName = "Enter your full name";
  else if (name.length > 100) errors.fullName = "Name is too long";

  if (!EMAIL_PATTERN.test(email.trim().toLowerCase())) errors.email = "Enter a valid email address";

  if (password.length < 8) errors.password = "Password must be at least 8 characters";
  else if (password.length > 72) errors.password = "Password must be at most 72 characters";
  else if (!/[A-Za-z]/.test(password)) errors.password = "Password must contain a letter";
  else if (!/[0-9]/.test(password)) errors.password = "Password must contain a digit";

  // Only the client knows these two; the API never sees them.
  if (!errors.password && confirm !== password) errors.confirm = "Passwords do not match";
  if (!agreed) errors.agreed = "Accept the Terms of Service and Privacy Policy to continue";

  return errors;
}

const MAIL_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-slate-400">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const ALERT_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 flex-none">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </svg>
);

export default function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState({ fullName: "", email: "", password: "", confirm: "" });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({}); // per-field messages
  const [alert, setAlert] = useState(null); // { kind: "exists" | "error", text }
  const [loading, setLoading] = useState(false);

  function change(field) {
    return (e) => {
      setValues((v) => ({ ...v, [field]: e.target.value }));
      setErrors((er) => ({ ...er, [field]: undefined }));
      setAlert(null);
    };
  }

  function goToVerify(email, emailSent, alreadyPending = false) {
    const params = new URLSearchParams({ email });
    // The email already had an unverified account: the verify page explains the password did not change.
    if (alreadyPending) params.set("pending", "1");
    // The verify page needs to know when the code was sent to run its 10-minute timer
    // (the API does not return an expiry). Same key as VerifyForm's startKey().
    if (emailSent) sessionStorage.setItem(`otpStart:${email}`, String(Date.now()));
    else sessionStorage.removeItem(`otpStart:${email}`);
    if (!emailSent) params.set("sent", "0"); // verify page tells the student to use "Resend code"
    router.push(`/verify-email?${params}`);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;

    const found = checkForm({ ...values, agreed });
    setErrors(found);
    setAlert(null);
    if (Object.keys(found).length > 0) return;

    const email = values.email.trim().toLowerCase();
    setLoading(true);
    try {
      const data = await apiFetch("/auth/register", {
        method: "POST",
        body: { fullName: values.fullName.trim(), email, password: values.password },
      });
      goToVerify(data.user.email, true, data.alreadyPending);
      return; // keep the button disabled while the page changes
    } catch (err) {
      if (!(err instanceof ApiError)) {
        // Network down or the proxy failed: not an API answer, so say so and log it.
        console.error("Register request failed", err);
        setAlert({ kind: "error", text: "Could not reach the server. Check your connection and try again." });
      } else {
        switch (err.code) {
          case "VALIDATION_ERROR":
            setErrors(err.fields || {});
            if (!err.fields) setAlert({ kind: "error", text: err.message });
            break;
          case "PERSONAL_EMAIL":
            setErrors({ email: "Use your university email. Personal emails like Gmail are not accepted." });
            break;
          case "DOMAIN_NOT_APPROVED":
          case "UNIVERSITY_INACTIVE":
            setErrors({ email: "This university is not on UniSpace yet. Use an email from an approved university." });
            break;
          case "EMAIL_EXISTS":
            setAlert({ kind: "exists" });
            break;
          case "RATE_LIMITED":
            setAlert({ kind: "error", text: "Too many attempts. Please wait a few minutes and try again." });
            break;
          case "EMAIL_SEND_FAILED":
            // The account is saved; the verify page offers "Resend code".
            goToVerify(email, false);
            return;
          default:
            console.error("Register failed", err.code, err.message);
            setAlert({ kind: "error", text: err.message });
        }
      }
      setLoading(false);
    }
  }

  return (
    <section className="flex w-full min-w-0 max-w-[480px] flex-none basis-[480px] flex-col gap-5 rounded-auth border border-line bg-surface p-6 shadow-raised sm:p-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[28px] font-extrabold text-navy">Create your account</h2>
          <p className="mt-1.5 text-[15px] text-slate-500">Join your university community on UniSpace.</p>
        </div>
        <span className="flex-none rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-strong">Step 1 of 3</span>
      </div>

      {alert?.kind === "exists" && (
        <div role="alert" className="flex gap-3 rounded-xl border border-warning-icon/30 bg-warning-soft px-4 py-3.5 text-warning">
          {ALERT_ICON}
          <div className="text-sm leading-normal text-ink">
            <strong className="text-warning">An account with this email already exists.</strong>
            <br />
            Log in instead, or reset your password if you forgot it.
            <br />
            <Link href="/login" className="font-semibold text-blue hover:text-navy">Log In</Link>
            {" · "}
            <Link href="/forgot-password" className="font-semibold text-blue hover:text-navy">Forgot password?</Link>
          </div>
        </div>
      )}
      {alert?.kind === "error" && (
        <div role="alert" className="flex gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3.5 text-danger">
          {ALERT_ICON}
          <div className="text-sm leading-normal">{alert.text}</div>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Input
          id="r-name"
          label="Full name"
          placeholder="Enter your full name"
          autoComplete="name"
          value={values.fullName}
          onChange={change("fullName")}
          error={errors.fullName}
        />
        <Input
          id="r-email"
          label="University email"
          type="email"
          icon={MAIL_ICON}
          placeholder="yourname@uog.edu.pk"
          autoComplete="email"
          value={values.email}
          onChange={change("email")}
          hint="Use your approved university email address."
          error={errors.email}
        />
        <Input
          id="r-pw"
          label="Password"
          type="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={values.password}
          onChange={change("password")}
          hint="8 to 72 characters, with at least one letter and one digit."
          error={errors.password}
        />
        <Input
          id="r-pw2"
          label="Confirm password"
          type="password"
          placeholder="Re-enter your password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={change("confirm")}
          error={errors.confirm}
        />

        <div>
          <label className="flex items-start gap-2.5 text-sm leading-normal text-slate-700">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                setErrors((er) => ({ ...er, agreed: undefined }));
              }}
              className="mt-0.5 size-[18px] flex-none accent-blue"
            />
            <span>
              I agree to the <a href="#" className="font-semibold text-blue hover:text-navy">Terms of Service</a> and{" "}
              <a href="#" className="font-semibold text-blue hover:text-navy">Privacy Policy</a>.
            </span>
          </label>
          {errors.agreed && <p className="mt-1.5 text-[13px] text-danger">{errors.agreed}</p>}
        </div>

        <Button type="submit" loading={loading} loadingText="Creating account…">
          Create Account
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Button>
      </form>

      <p className="text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-blue hover:text-navy">Log In</Link>
      </p>
    </section>
  );
}
