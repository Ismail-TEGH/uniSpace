import { Suspense } from "react";
import AuthShell from "@/components/auth/AuthShell";
import VerifyForm from "@/components/auth/VerifyForm";

export const metadata = { title: "Verify your email · UniSpace" };

// The page only composes components (frontend/CLAUDE.md).
// VerifyForm reads the URL query (?email=, ?sent=0), so Next.js needs it inside <Suspense>.
export default function VerifyEmailPage() {
  return (
    <AuthShell>
      <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-10">
        <Suspense fallback={null}>
          <VerifyForm />
        </Suspense>
      </main>
    </AuthShell>
  );
}
