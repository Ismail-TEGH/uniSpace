import Input from "@/components/ui/Input";
import PictureUploader from "@/components/profile/PictureUploader";
import SectionCard from "./SectionCard";

// Card 1. The name and university are read-only: no endpoint changes them (the name comes from registration,
// the university from the email domain).
export default function BasicInfoCard({ fullName, universityName, pictureUrl, onPictureChange, pictureError }) {
  return (
    <SectionCard number={1} title="Personal information">
      <div className="flex flex-wrap items-start gap-6">
        <PictureUploader name={fullName} currentUrl={pictureUrl} onChange={onPictureChange} error={pictureError} />
        <div className="flex min-w-[260px] flex-1 flex-col gap-3.5">
          <Input id="p-name" label="Full name" value={fullName} readOnly hint="Filled in from registration." />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-page p-3.5">
            <div>
              <div className="text-xs font-bold tracking-[.04em] text-slate-500">UNIVERSITY</div>
              <div className="mt-0.5 text-base font-bold">{universityName}</div>
            </div>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              Detected from your email
            </span>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
