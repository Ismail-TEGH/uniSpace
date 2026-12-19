import AuthShell from "@/components/auth/AuthShell";
import LoginHero from "@/components/auth/LoginHero";
import LoginForm from "@/components/auth/LoginForm";

export const metadata = { title: "Log in · UniSpace" };

// The page only composes components (frontend/CLAUDE.md).
export default function LoginPage() {
  return (
    <AuthShell headerLink="register">
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-wrap items-center justify-center gap-14 px-5 py-10 sm:px-10 sm:py-14">
        <LoginHero />
        <LoginForm />
      </main>
    </AuthShell>
  );
}
