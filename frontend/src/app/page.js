// Temporary placeholder so we can see the design tokens working.
// UC-01 replaces it with the real landing and register screens.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[520px] flex-col justify-center gap-4 px-6">
      <p className="text-[11px] font-bold uppercase tracking-[.08em] text-blue">Campus network</p>
      <h1 className="font-display text-[30px] font-extrabold text-navy">UniSpace</h1>
      <p className="text-[15px] text-slate-500">Setup is working. Screens come with UC-01.</p>
      <div className="rounded-control border border-line bg-surface px-4 py-3 text-sm text-slate-700">
        Theme check: navy, blue, line and surface all come from the design tokens.
      </div>
    </main>
  );
}
