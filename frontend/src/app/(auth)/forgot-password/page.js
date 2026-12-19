import AuthShell from "@/components/auth/AuthShell";
import ForgotForm from "@/components/auth/ForgotForm";

export const metadata = { title: "Forgot password · UniSpace" };

// The page only composes components (frontend/CLAUDE.md).
export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-10">
        <ForgotForm />
      </main>
    </AuthShell>
  );
}
