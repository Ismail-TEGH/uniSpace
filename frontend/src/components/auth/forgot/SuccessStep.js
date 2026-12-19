import Link from "next/link";

// Step 4: the reset worked. No auto sign-in (spec decision): the student logs in with the new password.
export default function SuccessStep() {
  return (
    <>
      <span className="flex size-14 items-center justify-center rounded-[14px] bg-success-soft">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-success">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </span>
      <div>
        <h1 className="font-display text-[28px] font-extrabold text-navy">Password updated</h1>
        <p className="mt-2 text-[15px] leading-normal text-slate-500">
          Your password was changed and all other sessions were logged out. Log in with your new password.
        </p>
      </div>
      <Link href="/login" className="flex h-[52px] w-full items-center justify-center rounded-control bg-navy text-base font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
        Go to Log In
      </Link>
    </>
  );
}
