import Link from "next/link";
import ChangePasswordForm from "@/components/settings/ChangePasswordForm";

export const metadata = { title: "Change password · UniSpace" };

// TEMPORARY minimal page (UC-24). UC-03 replaces it with the full Settings page, which reuses the form.
export default function PasswordSettingsPage() {
  return (
    <main className="min-h-screen bg-page p-6">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <Link href="/dashboard" className="text-sm font-semibold text-blue hover:underline">← Back to dashboard</Link>
        <div>
          <h1 className="font-display text-[30px] font-extrabold text-navy">Settings</h1>
          <p className="mt-1.5 text-[15px] text-slate-500">Your password.</p>
        </div>
        <ChangePasswordForm />
      </div>
    </main>
  );
}
