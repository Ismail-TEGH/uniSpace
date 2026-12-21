"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import ProfileSummaryCard from "./ProfileSummaryCard";
import BasicInfoCard from "./setup/BasicInfoCard";
import AcademicCard from "./setup/AcademicCard";
import SkillsCard from "./setup/SkillsCard";
import AvailabilityCard from "./setup/AvailabilityCard";
import AboutCard from "./setup/AboutCard";
import CompletionCard from "./setup/CompletionCard";
import FeaturesCard from "./setup/FeaturesCard";

const NETWORK_TEXT = "Could not reach the server. Check your connection and try again.";

// The server names its field errors with the API names; the form state uses shorter names for three of them.
const ERROR_KEY = { courses: "courseIds", offered: "offeredSkillIds", wanted: "wantedSkillIds" };
const KNOWN_ERROR_KEYS = new Set([
  "department", "degreeProgram", "semester", "bio", "teachingApproach", "interests", "strengths",
  "offeredSkillIds", "wantedSkillIds", "courseIds", "availability", "pictureKey",
]);

// "chess, open source" -> ["chess", "open source"]. Blank pieces are dropped; the server checks the limits.
const toList = (text) => text.split(",").map((s) => s.trim()).filter(Boolean);

function fromProfile(p) {
  return {
    department: p.department ?? "",
    degreeProgram: p.degreeProgram ?? "",
    semester: p.semester ? String(p.semester) : "",
    courses: p.courses,
    offered: p.offeredSkills,
    wanted: p.wantedSkills,
    availability: p.availability,
    bio: p.bio ?? "",
    interests: p.interests.join(", "),
    strengths: p.strengths.join(", "),
    teachingApproach: p.teachingApproach ?? "",
    pictureKey: p.pictureKey, // unchanged keys are accepted without a new check on the server
  };
}

// The body of PUT /api/profile/me. The save REPLACES the whole profile, so every field is always sent.
function toBody(f) {
  return {
    department: f.department,
    degreeProgram: f.degreeProgram,
    semester: f.semester ? Number(f.semester) : null,
    bio: f.bio,
    teachingApproach: f.teachingApproach,
    interests: toList(f.interests),
    strengths: toList(f.strengths),
    offeredSkillIds: f.offered.map((s) => s.id),
    wantedSkillIds: f.wanted.map((s) => s.id),
    courseIds: f.courses.map((c) => c.id),
    availability: f.availability,
    pictureKey: f.pictureKey,
  };
}

// Live estimate for the completion card. The server computes the real number from the same 12 items
// (api-contract.md, GET /api/profile/me); this copy only exists so the bar moves while typing.
function completion(f) {
  const required = [
    ["Department", f.department.trim() !== ""],
    ["Degree program", f.degreeProgram.trim() !== ""],
    ["Semester", f.semester !== ""],
    ["At least one course", f.courses.length > 0],
    ["At least one offered skill", f.offered.length > 0],
  ];
  const optional = [
    f.pictureKey !== null,
    f.wanted.length > 0,
    f.availability.length > 0,
    f.bio.trim() !== "",
    toList(f.interests).length > 0,
    toList(f.strengths).length > 0,
    f.teachingApproach.trim() !== "",
  ];
  const filled = required.filter(([, ok]) => ok).length + optional.filter(Boolean).length;
  return {
    percent: Math.round((filled / (required.length + optional.length)) * 100),
    missing: required.filter(([, ok]) => !ok).map(([name]) => name),
  };
}

// The whole profile form (UC-03 setup page and My Profile page). It owns all the state:
// the cards in ./setup only get values and callbacks.
//   variant "setup": numbered cards, features card; after a good save it goes to `redirectTo`.
//   variant "edit":  the My Profile layout (summary card, design titles, no step numbers); after a good save it
//                    stays on the page, reloads the saved values and shows "Profile saved".
export default function ProfileForm({ variant = "setup", redirectTo, skipHref = "/dashboard", saveLabel = "Save & Continue", skipLabel = "Skip for Now" }) {
  const edit = variant === "edit";
  const router = useRouter();
  const [state, setState] = useState("loading"); // loading | ready | error
  const [user, setUser] = useState(null);
  const [pictureUrl, setPictureUrl] = useState(null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({}); // by API field name
  const [notice, setNotice] = useState(null); // { kind, title?, text }
  const [saving, setSaving] = useState(false);
  const noticeRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const [me, profile] = await Promise.all([apiFetch("/auth/me"), apiFetch("/profile/me")]);
      setUser(me.user);
      setPictureUrl(profile.profile.pictureUrl);
      setForm(fromProfile(profile.profile));
      setState("ready");
    } catch (err) {
      console.error("Could not load the profile", err);
      setState("error");
    }
  }, []);

  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect -- sets state only after the await
  }, [load]);

  // A new notice scrolls into view, so an error at the top is not missed after pressing Save at the bottom.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [notice]);

  function onRetry() {
    setState("loading");
    load();
  }

  // Changing a field clears that field's error and the top notice.
  function change(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((errs) => ({ ...errs, [ERROR_KEY[field] || field]: undefined }));
    setNotice(null);
  }

  function showSaveError(err) {
    if (!(err instanceof ApiError)) {
      console.error("Profile save failed", err);
      setNotice({ kind: "error", text: NETWORK_TEXT });
      return;
    }
    if (err.code === "VALIDATION_ERROR") {
      const fields = err.fields || {};
      setErrors(fields);
      const other = Object.entries(fields).filter(([key]) => !KNOWN_ERROR_KEYS.has(key));
      setNotice({
        kind: "error",
        title: "Please fix the highlighted fields.",
        text: other.length > 0 ? other.map(([, message]) => message).join(" ") : undefined,
      });
    } else if (err.code === "NOT_FOUND") {
      setNotice({ kind: "error", title: "A course or skill is no longer available.", text: "Remove it from the list and pick it again, then save." });
    } else if (err.code === "STORAGE_UNAVAILABLE") {
      setNotice({ kind: "error", title: "We could not check your picture.", text: "Try again in a minute, or remove the picture and save without it." });
    } else {
      console.error("Profile save failed", err.code, err.message);
      setNotice({ kind: "error", text: err.message });
    }
  }

  async function onSave(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setErrors({});
    setNotice(null);
    try {
      await apiFetch("/profile/me", { method: "PUT", body: toBody(form) });
      if (!edit) {
        router.push(redirectTo);
        return; // the page changes; the button stays disabled until it does
      }
      // Reload so the form shows exactly what the server stored (sorted lists, a fresh picture URL).
      await load();
      setNotice({ kind: "success", text: "Profile saved." });
    } catch (err) {
      showSaveError(err);
    }
    setSaving(false);
  }

  if (state === "loading") {
    return <p role="status" className="text-[15px] text-slate-500">Loading your profile…</p>;
  }

  if (state === "error") {
    return (
      <div className="flex max-w-[480px] flex-col gap-4">
        <Notice kind="error" title="We could not load your profile.">
          Check your connection and try again.
        </Notice>
        <Button type="button" onClick={onRetry}>Try again</Button>
      </div>
    );
  }

  const { percent, missing } = completion(form);

  // Edit mode: no step numbers and the My Profile titles. null hides the circle (SectionCard); undefined keeps the default.
  const num = edit ? { number: null } : {};
  const titles = edit
    ? { academic: "Academic information", skills: "Courses and skills", availability: "Weekly availability", about: "About me" }
    : {};

  const noticeBox = notice && (
    <div ref={noticeRef}>
      <Notice kind={notice.kind} title={notice.title}>{notice.text}</Notice>
    </div>
  );
  const cards = (
    <>
      <AcademicCard {...num} title={titles.academic} department={form.department} degreeProgram={form.degreeProgram} semester={form.semester} onChange={change} errors={errors} />
      <SkillsCard {...num} title={titles.skills} courses={form.courses} offered={form.offered} wanted={form.wanted} onChange={change} errors={errors} />
      <AvailabilityCard {...num} title={titles.availability} value={form.availability} onChange={(list) => change("availability", list)} error={errors.availability} />
      <AboutCard
        {...num}
        title={titles.about}
        bio={form.bio}
        interests={form.interests}
        strengths={form.strengths}
        teachingApproach={form.teachingApproach}
        onChange={change}
        errors={errors}
      />
    </>
  );

  return (
    <form onSubmit={onSave} noValidate className="flex flex-col gap-6">
      {edit ? (
        <>
          {noticeBox}
          <div className="flex flex-wrap items-stretch gap-6">
            <div className="flex min-w-0 flex-[999_1_520px] flex-col">
              <ProfileSummaryCard
                fullName={user.fullName}
                universityName={user.universityName}
                department={form.department}
                degreeProgram={form.degreeProgram}
                semester={form.semester}
                bio={form.bio}
                pictureUrl={pictureUrl}
                onPictureChange={(key) => change("pictureKey", key)}
                pictureError={errors.pictureKey}
              />
            </div>
            <div className="flex min-w-0 flex-[1_1_260px] flex-col">
              <CompletionCard percent={percent} missing={missing} />
            </div>
          </div>
          {cards}
        </>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
            {noticeBox}
            <BasicInfoCard
              fullName={user.fullName}
              universityName={user.universityName}
              pictureUrl={pictureUrl}
              onPictureChange={(key) => change("pictureKey", key)}
              pictureError={errors.pictureKey}
            />
            {cards}
          </div>
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-5">
            <CompletionCard percent={percent} missing={missing} />
            <FeaturesCard />
          </div>
        </div>
      )}

      <section className={`flex flex-wrap items-center gap-3 ${edit ? "justify-end" : "justify-between rounded-card border border-line bg-surface p-[18px]"}`}>
        {!edit && <p className="min-w-60 flex-1 text-sm text-slate-500">You can update this anytime from My Profile.</p>}
        <Link
          href={skipHref}
          className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-control border border-line-strong bg-surface px-4 text-[15px] font-semibold text-navy"
        >
          {skipLabel}
        </Link>
        <Button type="submit" loading={saving} loadingText="Saving…" className="h-11 w-auto px-4 text-[15px]">
          {saveLabel}
        </Button>
      </section>
    </form>
  );
}
