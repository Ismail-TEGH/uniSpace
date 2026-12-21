import Link from "next/link";
import ProfileForm from "@/components/profile/ProfileForm";

export const metadata = { title: "Complete your profile · UniSpace" };

// Step 3 of 3 after registration (UC-03). "Skip for now" keeps the account fully usable.
export default function ProfileSetupPage() {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-surface px-6 py-4 lg:px-10">
        <div className="flex items-center gap-2.5">
          <div className="flex size-[38px] items-center justify-center rounded-[10px] bg-navy">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 10 12 5 2 10l10 5 10-5Z" />
              <path d="M6 12v5c3 2 9 2 12 0v-5" />
            </svg>
          </div>
          <div>
            <span className="block font-display text-[19px] font-extrabold leading-[1.1] text-navy">UniSpace</span>
            <span className="block text-[10px] font-bold tracking-[.08em] text-blue">CAMPUS NETWORK</span>
          </div>
        </div>
        <div className="flex min-w-[200px] flex-[0_1_360px] items-center gap-3">
          <span className="whitespace-nowrap text-[13px] font-bold text-navy">Step 3 of 3</span>
          <div className="h-1.5 flex-1 rounded-sm bg-line">
            <div className="h-1.5 w-full rounded-sm bg-blue" />
          </div>
        </div>
        <Link href="/dashboard" className="text-sm font-medium text-slate-700 hover:text-navy">Skip for now</Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-6 px-6 pb-12 pt-8 lg:px-10">
        <div>
          <h1 className="font-display text-[30px] font-extrabold text-navy">Complete your profile</h1>
          <p className="mt-1.5 text-[15px] leading-normal text-slate-500">
            Tell other students what you study, teach and want to learn. You can change everything later in My Profile.
          </p>
        </div>
        <ProfileForm redirectTo="/dashboard" />
      </main>

      <footer className="border-t border-line bg-surface px-6 py-5 text-[13px] text-slate-500 lg:px-10">
        © 2026 UniSpace. Campus network for verified university students.
      </footer>
    </div>
  );
}
