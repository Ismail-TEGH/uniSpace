import Field, { controlClass } from "./Field";
import SectionCard from "./SectionCard";

const BIO_MAX = 500; // mirrors the server limit in api-contract.md

// Card 5, all optional. Interests and strengths are one comma-separated text box each; the form turns them into lists.
export default function AboutCard({ bio, interests, strengths, teachingApproach, onChange, errors, number = 5, title = "About you" }) {
  return (
    <SectionCard number={number} title={title} badge="Optional">
      <Field id="p-bio" label="Short bio" required={false} error={errors.bio} hint={`${bio.length} / ${BIO_MAX}`}>
        <textarea
          id="p-bio"
          rows={3}
          value={bio}
          onChange={(e) => onChange("bio", e.target.value)}
          maxLength={BIO_MAX}
          aria-invalid={errors.bio ? "true" : undefined}
          className={`${controlClass(errors.bio)} resize-y py-3 leading-normal`}
        />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="p-interests" label="Interests" required={false} error={errors.interests} hint="Separate with commas, up to 10.">
          <input
            id="p-interests"
            value={interests}
            onChange={(e) => onChange("interests", e.target.value)}
            placeholder="Chess, open source"
            aria-invalid={errors.interests ? "true" : undefined}
            className={`h-[46px] ${controlClass(errors.interests)}`}
          />
        </Field>
        <Field id="p-strengths" label="Strengths" required={false} error={errors.strengths} hint="Separate with commas, up to 10.">
          <input
            id="p-strengths"
            value={strengths}
            onChange={(e) => onChange("strengths", e.target.value)}
            placeholder="Data structures, SQL"
            aria-invalid={errors.strengths ? "true" : undefined}
            className={`h-[46px] ${controlClass(errors.strengths)}`}
          />
        </Field>
      </div>
      <Field id="p-approach" label="Teaching approach" required={false} error={errors.teachingApproach} hint={`${teachingApproach.length} / ${BIO_MAX}`}>
        <input
          id="p-approach"
          value={teachingApproach}
          onChange={(e) => onChange("teachingApproach", e.target.value)}
          maxLength={BIO_MAX}
          aria-invalid={errors.teachingApproach ? "true" : undefined}
          className={`h-[46px] ${controlClass(errors.teachingApproach)}`}
        />
      </Field>
    </SectionCard>
  );
}
