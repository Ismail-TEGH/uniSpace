// Left column of the register page: headline and three selling points. Static, so a Server Component.
const points = [
  {
    title: "Approved university email",
    text: "Sign up with your approved university email. Your university is detected automatically.",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </>
    ),
  },
  {
    title: "Protected payments",
    text: "Money stays in escrow until you confirm the work or session.",
    icon: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
  },
];

const topics = ["Peer Tutoring", "Freelance Services", "Barter Pacts"];

export default function RegisterHero() {
  return (
    <section className="hidden min-w-0 flex-1 basis-[420px] flex-col gap-6 lg:flex">
      <span className="inline-flex items-center gap-2 self-start rounded-full bg-blue-soft px-3.5 py-1.5 text-[13px] font-bold text-blue-strong">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
        Verified university students only
      </span>
      <h1 className="font-display text-[54px] font-extrabold leading-[1.05] text-navy">
        Learn together.
        <br />
        <span className="text-blue">Grow together.</span>
      </h1>
      <p className="max-w-[520px] text-lg leading-[1.6] text-slate-700">
        Find fellow students for tutoring, freelance work and 1-for-1 skill swaps, all inside your university community.
      </p>
      <div className="flex max-w-[520px] flex-col gap-3.5">
        {points.map((p) => (
          <div key={p.title} className="flex items-start gap-3.5 rounded-[14px] border border-line bg-surface p-4">
            <span className="flex size-10 flex-none items-center justify-center rounded-control bg-blue-soft">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="text-blue">
                {p.icon}
              </svg>
            </span>
            <div>
              <div className="text-[15px] font-bold">{p.title}</div>
              <div className="mt-0.5 text-sm text-slate-500">{p.text}</div>
            </div>
          </div>
        ))}
        <div className="mt-1 flex flex-wrap gap-2.5">
          {topics.map((t) => (
            <span key={t} className="rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-navy">
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
