import TagPicker from "@/components/profile/TagPicker";
import SectionCard from "./SectionCard";

// Card 3. `onChange(field, list)` gets "courses", "offered" or "wanted" with the new list.
export default function SkillsCard({ courses, offered, wanted, onChange, errors, number = 3, title = "Courses and skills" }) {
  return (
    <SectionCard number={number} title={title}>
      <TagPicker
        id="p-courses"
        kind="courses"
        label="Courses I can teach"
        required
        hint="Needed to publish tutoring gigs."
        value={courses}
        onChange={(list) => onChange("courses", list)}
        error={errors.courseIds}
      />
      <TagPicker
        id="p-offered"
        kind="skills"
        label="Skills I can offer"
        required
        hint="Needed to publish freelance gigs and to offer barter."
        value={offered}
        onChange={(list) => onChange("offered", list)}
        error={errors.offeredSkillIds}
      />
      <TagPicker
        id="p-wanted"
        kind="skills"
        label="Skills I want to learn"
        required={false}
        hint="Helps students find you for barter."
        value={wanted}
        onChange={(list) => onChange("wanted", list)}
        error={errors.wantedSkillIds}
      />
    </SectionCard>
  );
}
