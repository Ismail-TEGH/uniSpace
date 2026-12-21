"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import Button from "@/components/ui/Button";

// The "Log out" card of the settings design.
export default function LogoutCard() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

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
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-6">
      <h2 className="text-lg font-bold text-navy">Log out</h2>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[240px] flex-1">
          <div className="text-[15px] font-semibold text-ink">Log out of UniSpace</div>
          <div className="mt-0.5 text-[13px] text-slate-500">End your session on this browser.</div>
        </div>
        <Button
          type="button"
          onClick={onLogout}
          loading={loggingOut}
          loadingText="Logging out…"
          className="sm:h-11 sm:w-auto sm:px-4 sm:text-[15px]"
        >
          Log Out
        </Button>
      </div>
    </section>
  );
}
