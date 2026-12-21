"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";

const ROLE_LABEL = { STUDENT: "Student", ADMIN: "Central Admin" };

function Item({ label, children }) {
  return (
    <div className="min-w-0 rounded-xl bg-page p-3.5">
      <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 break-words text-[15px] font-semibold text-ink">{children}</div>
    </div>
  );
}

// The "Account information" card of the settings design. Read-only: the data comes from GET /api/auth/me.
// Only active, verified accounts can sign in, so "Active" and "Verified" are fixed labels (no status field in /auth/me).
export default function AccountCard() {
  const [user, setUser] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | error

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

  const isStudent = user?.role === "STUDENT";

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-navy">Account information</h2>
        {isStudent && <Link href="/profile" className="text-sm font-semibold text-blue hover:underline">Edit in My Profile →</Link>}
      </div>

      {state === "loading" && <p role="status" className="text-[15px] text-slate-500">Loading your account…</p>}

      {state === "error" && (
        <>
          <Notice kind="error" title="We could not load your account.">Check your connection and try again.</Notice>
          <Button type="button" onClick={onRetry} className="sm:h-11 sm:w-auto sm:self-start sm:px-4 sm:text-[15px]">Try again</Button>
        </>
      )}

      {state === "ready" && user && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Item label="Full name">{user.fullName}</Item>
            <Item label="University">{user.universityName || "None (admin)"}</Item>
            <Item label="University email">{user.email}</Item>
            <Item label="Role">{ROLE_LABEL[user.role] || user.role}</Item>
            <Item label="Account status">
              Active{" "}
              <span className="ml-1 inline-flex items-center rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success">Verified</span>
            </Item>
          </div>
          <Notice kind="info">
            Your university and verified email cannot be changed.
            {isStudent && " Edit your academic details in My Profile."}
          </Notice>
        </>
      )}
    </section>
  );
}
