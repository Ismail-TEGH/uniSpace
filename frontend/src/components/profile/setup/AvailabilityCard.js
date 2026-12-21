import AvailabilityEditor from "@/components/profile/AvailabilityEditor";
import SectionCard from "./SectionCard";

// Card 4.
export default function AvailabilityCard({ value, onChange, error, number = 4, title = "Weekly availability" }) {
  return (
    <SectionCard number={number} title={title}>
      <div className="flex items-start gap-2.5 rounded-control bg-blue-tint px-3.5 py-3 text-sm leading-normal">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px flex-none text-blue-strong">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
        <span>Required for booking-based services. Students can only book times inside these slots. Time zone: PKT.</span>
      </div>
      <AvailabilityEditor value={value} onChange={onChange} error={error} />
    </SectionCard>
  );
}
