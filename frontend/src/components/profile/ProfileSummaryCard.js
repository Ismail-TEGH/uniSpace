import PictureUploader from "@/components/profile/PictureUploader";

// Top card of My Profile: picture, name, "Verified student" badge and a one-line summary.
// It shows the values being edited, so the summary changes as you type. Only verified students can sign in,
// so the badge is always true here.
export default function ProfileSummaryCard({ fullName, universityName, department, degreeProgram, semester, bio, pictureUrl, onPictureChange, pictureError }) {
  const line = [universityName, department.trim(), degreeProgram.trim(), semester ? `Semester ${semester}` : ""].filter(Boolean).join(" · ");
  return (
    <section className="flex min-w-0 flex-wrap items-center gap-6 rounded-card border border-line bg-surface p-6">
      <PictureUploader name={fullName} currentUrl={pictureUrl} onChange={onPictureChange} error={pictureError} />
      <div className="min-w-[220px] flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-2xl font-extrabold text-navy">{fullName}</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Verified student
          </span>
        </div>
        <p className="mt-1.5 text-sm text-slate-700">{line}</p>
        {bio.trim() !== "" && <p className="mt-2 line-clamp-3 text-sm leading-normal text-slate-500">{bio}</p>}
      </div>
    </section>
  );
}
