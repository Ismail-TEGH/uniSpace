"use client";

import { useRef } from "react";

const LENGTH = 6;

// Six boxes that behave like one code field.
// `value` is a string of 0 to 6 digits; the parent owns it (controlled component).
// Typing moves to the next box, Backspace on an empty box goes back, and pasting a full
// code (or a phone's one-time-code suggestion) fills all the boxes.
export default function OtpInput({ value, onChange, invalid = false, disabled = false, autoFocus = false }) {
  const refs = useRef([]);

  function focusBox(i) {
    refs.current[Math.max(0, Math.min(LENGTH - 1, i))]?.focus();
  }

  function handleChange(i, e) {
    const digits = e.target.value.replace(/\D/g, "");
    if (digits === "") {
      // The box was cleared: drop that digit.
      if (i < value.length) onChange(value.slice(0, i) + value.slice(i + 1));
      return;
    }
    // Never leave a gap: a digit typed in a far box lands in the first empty one.
    const at = Math.min(i, value.length);
    onChange((value.slice(0, at) + digits + value.slice(at + digits.length)).slice(0, LENGTH));
    focusBox(at + digits.length);
  }

  function handleKeyDown(i, e) {
    if (e.key === "Backspace" && !value[i] && i > 0) {
      e.preventDefault();
      onChange(value.slice(0, i - 1));
      focusBox(i - 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusBox(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusBox(i + 1);
    }
  }

  function handlePaste(e) {
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, LENGTH);
    if (!digits) return;
    e.preventDefault();
    onChange(digits);
    focusBox(digits.length);
  }

  return (
    <div className="grid grid-cols-6 gap-2.5">
      {Array.from({ length: LENGTH }, (_, i) => {
        const filled = Boolean(value[i]);
        const tone = invalid
          ? "border-danger-strong bg-danger-soft/40"
          : filled
            ? "border-blue bg-surface"
            : "border-line-strong bg-surface";
        return (
          <input
            key={i}
            id={`otp-${i + 1}`}
            ref={(el) => {
              refs.current[i] = el;
            }}
            aria-label={`Digit ${i + 1}`}
            aria-invalid={invalid || undefined}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoFocus={autoFocus && i === 0}
            disabled={disabled}
            value={value[i] || ""}
            onChange={(e) => handleChange(i, e)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            className={`h-[58px] min-w-0 rounded-control border text-center text-[22px] font-bold text-ink outline-none focus:border-2 focus:border-navy disabled:cursor-not-allowed disabled:bg-page ${tone}`}
          />
        );
      })}
    </div>
  );
}
