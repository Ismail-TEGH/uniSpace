import AuthShell from "@/components/auth/AuthShell";
import RegisterHero from "@/components/auth/RegisterHero";
import RegisterForm from "@/components/auth/RegisterForm";

export const metadata = { title: "Create your account · UniSpace" };

// The page only composes components (frontend/CLAUDE.md).
export default function RegisterPage() {
  return (
    <AuthShell>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-wrap items-center justify-center gap-14 px-5 py-10 sm:px-10 sm:py-14">
        <RegisterHero />
        <RegisterForm />
      </main>
    </AuthShell>
  );
}
