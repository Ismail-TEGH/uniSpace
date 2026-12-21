import Link from "next/link";
import ProfileForm from "@/components/profile/ProfileForm";

export const metadata = { title: "My Profile · UniSpace" };

// My Profile (UC-03): the saved profile, editable with the same form as the setup page.
// TEMPORARY shell: the signed-in sidebar and top bar do not exist yet (see PROGRESS.md), so this page
// has a plain header like /profile/setup.
export default function ProfilePage() {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="flex items-center justify-between gap-4 border-b border-line bg-surface px-6 py-4 lg:px-10">
        <span className="font-display text-[19px] font-extrabold text-navy">UniSpace</span>
        <Link href="/dashboard" className="text-sm font-medium text-slate-700 hover:text-navy">Back to dashboard</Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-6 px-6 pb-12 pt-7 lg:px-10">
        <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-[13px]">
          <Link href="/dashboard" className="font-medium text-slate-500 hover:text-navy">Overview</Link>
          <span className="text-slate-400">/</span>
          <span className="font-semibold text-ink">My Profile</span>
        </nav>
        <div>
          <h1 className="font-display text-[30px] font-extrabold text-navy">My Profile</h1>
          <p className="mt-1.5 text-[15px] leading-normal text-slate-500">
            Your academic identity, skills and availability. Other students at your university see this on your gigs.
          </p>
        </div>
        <ProfileForm variant="edit" redirectTo="/profile" saveLabel="Save Changes" skipLabel="Cancel" skipHref="/dashboard" />
      </main>
    </div>
  );
}
