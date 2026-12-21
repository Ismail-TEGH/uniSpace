"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";

// Words for the keys in `missing.PROFILE` (see GET /api/profile/me in api-contract.md).
const LABEL = {
  department: "Department",
  degreeProgram: "Degree program",
  semester: "Semester",
  courses: "At least one course",
  skillsOffered: "At least one skill you offer",
};

// Reminder for a student whose profile is not complete. Shows nothing when it is complete.
// Students only: the admin gets 403 from this endpoint, so the page must not render it for them.
export default function ProfileReminder() {
  const [state, setState] = useState("loading"); // loading | ready | error
  const [missing, setMissing] = useState([]);

  // The state starts as "loading", so load() does not set it; the retry button does.
  const load = useCallback(async () => {
    try {
      const data = await apiFetch("/profile/me");
      setMissing(data.missing.PROFILE);
      setState("ready");
    } catch (err) {
      console.error("Could not load /profile/me", err);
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

  if (state === "loading") {
    return <p role="status" className="text-sm text-slate-500">Checking your profile…</p>;
  }

  if (state === "error") {
    return (
      <div className="flex flex-col gap-3">
        <Notice kind="error" title="We could not check your profile.">
          Check your connection and try again.
        </Notice>
        <Button type="button" onClick={onRetry}>Try again</Button>
      </div>
    );
  }

  if (missing.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <Notice kind="warning" title="Your profile is not complete yet.">
        <p>Add these to use tutoring, gigs and pacts:</p>
        <ul className="mt-1.5 list-disc pl-5">
          {missing.map((key) => (
            <li key={key}>{LABEL[key] || key}</li>
          ))}
        </ul>
      </Notice>
      <Link
        href="/profile"
        className="flex h-[52px] w-full items-center justify-center rounded-control bg-navy text-base font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        Complete your profile
      </Link>
    </div>
  );
}
