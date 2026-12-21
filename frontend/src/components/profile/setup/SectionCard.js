// A numbered white card of the profile form ("1  Personal information"). `badge` is the optional pill on the right.
export default function SectionCard({ number, title, badge, children }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-surface p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-[30px] flex-none items-center justify-center rounded-full bg-blue-soft font-extrabold text-navy">{number}</span>
        <h2 className="flex-1 text-lg font-bold text-navy">{title}</h2>
        {badge && <span className="rounded-full bg-chip px-2.5 py-1 text-xs font-bold text-slate-700">{badge}</span>}
      </div>
      {children}
    </section>
  );
}
