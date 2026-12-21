"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import ProfileReminder from "@/components/profile/ProfileReminder";

// TEMPORARY page (UC-02): lets us try login, refresh and logout end to end.
// Later use cases replace it with the real dashboard and the signed-in shell.

const ROLE_LABEL = { STUDENT: "Student", ADMIN: "Central Admin" };

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [loggingOut, setLoggingOut] = useState(false);

  // apiFetch refreshes the session once on a 401 and sends the student to /login if that fails,
  // so any error that reaches this catch is a network or server problem, not an expired session.
  // The state starts as "loading", so load() does not set it; the retry button does.
  const load = useCallback(async () => {
    try {
      const data = await apiFetch("/auth/me");
      setUser(data.user);
      setState("ready");
    } catch (err) {
      console.error("Could not load /auth/me", err);
      setState("error");
    }
  }, []);

  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect -- sets state only after the await
  }, [load]);

  function onRetry() {
    setState("loading");
    load();
  }

  async function onLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch (err) {
      // The cookies expire on their own, so we still leave; but we do not hide the failure.
      console.error("Logout request failed", err);
    }
    router.replace("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-soft p-6">
      <section className="flex w-full max-w-[480px] flex-col gap-5 rounded-auth border border-line bg-surface p-6 shadow-raised sm:p-10">
        <span className="self-start rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-strong">Temporary page</span>

        {state === "loading" && (
          <p role="status" className="text-[15px] text-slate-500">Loading your account…</p>
        )}

        {state === "error" && (
          <>
            <Notice kind="error" title="We could not load your account.">
              Check your connection and try again.
            </Notice>
            <Button type="button" onClick={onRetry}>Try again</Button>
          </>
        )}

        {state === "ready" && user && (
          <>
            <div>
              <h1 className="font-display text-[28px] font-extrabold text-navy">Hi, {user.fullName}</h1>
              <p className="mt-1.5 text-[15px] text-slate-500">You are signed in to UniSpace.</p>
            </div>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="break-all text-right font-semibold text-ink">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">University</dt>
                <dd className="text-right font-semibold text-ink">{user.universityName || "None (admin)"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Role</dt>
                <dd className="text-right font-semibold text-ink">{ROLE_LABEL[user.role] || user.role}</dd>
              </div>
            </dl>
            {user.role === "STUDENT" && <ProfileReminder />}
            <Link href="/settings/password" className="text-center text-sm font-semibold text-blue hover:underline">Change password</Link>
            <Button type="button" onClick={onLogout} loading={loggingOut} loadingText="Logging out…">Log Out</Button>
          </>
        )}
      </section>
    </main>
  );
}
