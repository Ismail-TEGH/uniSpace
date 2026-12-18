// Left column of the login page: headline and one note. Static, so a Server Component.
export default function LoginHero() {
  return (
    <section className="hidden min-w-0 flex-1 basis-[420px] flex-col gap-[22px] lg:flex">
      <h1 className="font-display text-[50px] font-extrabold leading-[1.08] text-navy">
        Welcome back.
        <br />
        <span className="text-blue">Continue your journey.</span>
      </h1>
      <p className="max-w-[500px] text-lg leading-[1.6] text-slate-700">
        Your tutoring sessions, freelance orders and barter pacts are waiting for you.
      </p>
      <div className="flex max-w-[500px] items-start gap-3.5 rounded-[14px] border border-line bg-surface p-4">
        <span className="flex size-10 flex-none items-center justify-center rounded-control bg-blue-soft">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="text-blue">
            <path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6" />
          </svg>
        </span>
        <div>
          <div className="text-[15px] font-bold">Your university, detected for you</div>
          <div className="mt-0.5 text-sm text-slate-500">
            UniSpace detects your university from your university email, so you only see students from your own campus.
          </div>
        </div>
      </div>
    </section>
  );
}
