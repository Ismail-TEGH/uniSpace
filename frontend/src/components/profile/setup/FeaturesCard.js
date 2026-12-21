const FEATURES = [
  ["Browse and book", "Available now, even with an incomplete profile."],
  ["Tutoring gigs", "Courses you can teach + weekly availability."],
  ["Freelance gigs", "Skills you can offer."],
  ["Barter pacts", "Skills you can offer. Skills you want to learn help others find you."],
];

// "What you need for each feature" side card (static text from the design; the rules are in `missingFor` on the server).
export default function FeaturesCard() {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-surface p-5">
      <h2 className="text-[15px] font-bold text-navy">What you need for each feature</h2>
      {FEATURES.map(([title, text]) => (
        <div key={title} className="text-sm leading-normal">
          <strong>{title}</strong>
          <br />
          <span className="text-slate-500">{text}</span>
        </div>
      ))}
    </section>
  );
}
