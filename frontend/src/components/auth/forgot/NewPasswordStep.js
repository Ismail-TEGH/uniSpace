import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

// Quick visual feedback only; the server decides what a valid password is (8-72, a letter, a digit).
// One point each for: 8+ characters, letter and digit, 12+ characters, a symbol or mixed case.
const LEVELS = [
  { label: "Weak password", width: "w-1/4", bar: "bg-danger-strong", text: "text-danger" },
  { label: "Weak password", width: "w-1/4", bar: "bg-danger-strong", text: "text-danger" },
  { label: "Fair password", width: "w-1/2", bar: "bg-warning-icon", text: "text-warning" },
  { label: "Strong password", width: "w-3/4", bar: "bg-success", text: "text-success" },
  { label: "Very strong password", width: "w-full", bar: "bg-success", text: "text-success" },
];

function strength(password) {
  let points = 0;
  if (password.length >= 8) points++;
  if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) points++;
  if (password.length >= 12) points++;
  if (/[^A-Za-z0-9]/.test(password) || (/[a-z]/.test(password) && /[A-Z]/.test(password))) points++;
  return points;
}

// Step 3: the new password (twice). ForgotForm owns the values and the submit; `errors` is
// { password, confirm }. `notice` is an already-built alert element (or null).
export default function NewPasswordStep({ password, confirm, errors, onPasswordChange, onConfirmChange, onSubmit, loading, notice }) {
  const level = LEVELS[strength(password)];

  return (
    <>
      <div className="flex items-start justify-end">
        <span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue-strong">Step 3 of 3</span>
      </div>
      <div>
        <h1 className="font-display text-[28px] font-extrabold text-navy">Set a new password</h1>
        <p className="mt-2 text-[15px] leading-normal text-slate-500">Use at least 8 characters with a letter and a number.</p>
      </div>

      {notice}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-[22px]">
        <div>
          <Input
            id="fp-new-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            error={errors.password}
          />
          {password && (
            <div className="mt-3" aria-live="polite">
              <div className="h-1.5 rounded-sm bg-line">
                <div className={`h-1.5 rounded-sm ${level.width} ${level.bar}`} />
              </div>
              <div className={`mt-1.5 text-[13px] font-semibold ${level.text}`}>{level.label}</div>
            </div>
          )}
        </div>
        <Input
          id="fp-confirm-password"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => onConfirmChange(e.target.value)}
          error={errors.confirm}
        />
        <Button type="submit" loading={loading} loadingText="Updating…">Update Password</Button>
      </form>
    </>
  );
}
