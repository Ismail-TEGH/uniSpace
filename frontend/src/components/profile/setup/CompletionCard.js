// "PROFILE COMPLETION" side card. `percent` and `missing` (the names of the required items still empty)
// are worked out by ProfileForm from what is typed, so the bar moves while you fill the form.
export default function CompletionCard({ percent, missing }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-surface p-5">
      <div className="text-[13px] font-bold tracking-[.04em] text-slate-500">PROFILE COMPLETION</div>
      <div className="text-[30px] font-extrabold text-navy">{percent}%</div>
      <div
        role="progressbar"
        aria-label="Profile completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 rounded bg-line"
      >
        <div className="h-2 rounded bg-blue transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      {missing.length === 0 ? (
        <p className="text-[13px] leading-normal text-slate-500">Required fields are done. Add the optional fields to reach 100%.</p>
      ) : (
        <div className="text-[13px] leading-normal text-slate-500">
          Still needed:
          <ul className="mt-1 list-disc pl-5">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
