import Field, { controlClass } from "./Field";
import SectionCard from "./SectionCard";

const SEMESTERS = Array.from({ length: 12 }, (_, i) => i + 1);

// Card 2. Department and degree program are free text in this use case (spec, open decision 3).
// `number` and `title` default to the setup page's; My Profile passes number={null} to hide the step circle.
export default function AcademicCard({ department, degreeProgram, semester, onChange, errors, number = 2, title = "Academic information" }) {
  return (
    <SectionCard number={number} title={title}>
      <div className="grid gap-4 md:grid-cols-3">
        <Field id="p-department" label="Department" required error={errors.department}>
          <input
            id="p-department"
            value={department}
            onChange={(e) => onChange("department", e.target.value)}
            placeholder="e.g. Computer Science & IT"
            maxLength={100}
            aria-invalid={errors.department ? "true" : undefined}
            aria-describedby={errors.department ? "p-department-error" : undefined}
            className={`h-[46px] ${controlClass(errors.department)}`}
          />
        </Field>
        <Field id="p-degree" label="Degree program" required error={errors.degreeProgram}>
          <input
            id="p-degree"
            value={degreeProgram}
            onChange={(e) => onChange("degreeProgram", e.target.value)}
            placeholder="e.g. BS Computer Science"
            maxLength={100}
            aria-invalid={errors.degreeProgram ? "true" : undefined}
            aria-describedby={errors.degreeProgram ? "p-degree-error" : undefined}
            className={`h-[46px] ${controlClass(errors.degreeProgram)}`}
          />
        </Field>
        <Field id="p-semester" label="Current semester" required error={errors.semester}>
          <select
            id="p-semester"
            value={semester}
            onChange={(e) => onChange("semester", e.target.value)}
            aria-invalid={errors.semester ? "true" : undefined}
            aria-describedby={errors.semester ? "p-semester-error" : undefined}
            className={`h-[46px] ${controlClass(errors.semester)}`}
          >
            <option value="">Select semester</option>
            {SEMESTERS.map((n) => (
              <option key={n} value={n}>
                Semester {n}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </SectionCard>
  );
}
