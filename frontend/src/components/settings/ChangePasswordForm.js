"use client";

import { useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";

const NETWORK_TEXT = "Could not reach the server. Check your connection and try again.";

// Quick feedback only, same rules as the register form; the server decides (8 to 72, a letter, a digit).
function checkNewPassword(current, password, confirm) {
  const errors = {};
  if (!current) errors.current = "Enter your current password";
  if (password.length < 8) errors.password = "Password must be at least 8 characters";
  else if (password.length > 72) errors.password = "Password must be at most 72 characters";
  else if (!/[A-Za-z]/.test(password)) errors.password = "Password must contain a letter";
  else if (!/[0-9]/.test(password)) errors.password = "Password must contain a digit";
  if (!errors.password && confirm !== password) errors.confirm = "Passwords do not match";
  return errors;
}

// The "Change password" card of the settings design (UC-24). The full Settings page (UC-03) can reuse it.
export default function ChangePasswordForm() {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({}); // { current, password, confirm }
  const [notice, setNotice] = useState(null); // { kind, title?, text }
  const [loading, setLoading] = useState(false);

  // Typing in a field clears that field's error and the notice.
  function edit(setter, key) {
    return (e) => {
      setter(e.target.value);
      setErrors((errs) => ({ ...errs, [key]: undefined }));
      setNotice(null);
    };
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;
    const found = checkNewPassword(current, password, confirm);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setErrors({});
    setNotice(null);
    setLoading(true);
    try {
      // On success the server re-issues both cookies, so this device stays signed in.
      await apiFetch("/auth/change-password", { method: "POST", body: { currentPassword: current, newPassword: password } });
      setCurrent("");
      setPassword("");
      setConfirm("");
      setNotice({ kind: "success", title: "Password updated.", text: "You stay signed in here. Other devices were signed out." });
    } catch (err) {
      if (!(err instanceof ApiError)) {
        console.error("Change-password request failed", err);
        setNotice({ kind: "error", text: NETWORK_TEXT });
      } else if (err.code === "CURRENT_PASSWORD_WRONG") {
        setErrors({ current: "Current password is not correct" });
      } else if (err.code === "SAME_PASSWORD") {
        setErrors({ password: "New password must be different from the current one" });
      } else if (err.code === "VALIDATION_ERROR") {
        setErrors({
          current: err.fields?.currentPassword,
          password: err.fields?.newPassword || (err.fields?.currentPassword ? undefined : err.message),
        });
      } else if (err.code === "RATE_LIMITED") {
        setNotice({ kind: "error", text: "Too many attempts. Please wait a few minutes and try again." });
      } else {
        console.error("Change-password failed", err.code, err.message);
        setNotice({ kind: "error", text: err.message });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-6">
      <h2 className="text-lg font-bold text-navy">Change password</h2>

      {notice && <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Input
            id="cp-current"
            label="Current password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter current password"
            value={current}
            onChange={edit(setCurrent, "current")}
            error={errors.current}
          />
          <Input
            id="cp-new"
            label="New password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={edit(setPassword, "password")}
            error={errors.password}
          />
          <Input
            id="cp-confirm"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter new password"
            value={confirm}
            onChange={edit(setConfirm, "confirm")}
            error={errors.confirm}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3.5">
          <Button type="submit" loading={loading} loadingText="Updating…" className="sm:h-11 sm:w-auto sm:px-4 sm:text-[15px]">
            Update Password
          </Button>
          <span className="text-[13px] text-slate-500">Changing your password logs you out of all other sessions.</span>
        </div>
      </form>
    </section>
  );
}
