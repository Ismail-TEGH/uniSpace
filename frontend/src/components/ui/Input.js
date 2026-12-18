"use client";

import { useState } from "react";

// Labelled text field with an optional leading icon, a show/hide eye for passwords,
// a hint line and an error line (red border + message, as in the register error designs).
// `invalid` turns the field red without any message (used by login: we never say which field was wrong).
export default function Input({ id, label, type = "text", icon, hint, error, invalid = false, className = "", ...rest }) {
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const red = Boolean(error) || invalid;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold">
        {label}
      </label>
      <div
        className={`flex h-12 items-center gap-2.5 rounded-control border px-3.5 focus-within:ring-2 ${
          red
            ? "border-danger-strong bg-danger-soft/30 focus-within:ring-danger-strong/20"
            : "border-line-strong bg-surface focus-within:border-blue focus-within:ring-blue/20"
        }`}
      >
        {icon}
        <input
          id={id}
          type={isPassword && shown ? "text" : type}
          aria-invalid={red ? "true" : undefined}
          aria-describedby={describedBy}
          className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-slate-400"
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Hide password" : "Show password"}
            className="cursor-pointer p-1 text-slate-400 hover:text-navy"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {shown ? (
                <>
                  <path d="M17.94 17.94A10.4 10.4 0 0 1 12 19c-6 0-10-7-10-7a18 18 0 0 1 5.06-5.94M9.9 4.24A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-2.16 3.19M1 1l22 22" />
                  <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                </>
              ) : (
                <>
                  <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        )}
      </div>
      {error ? (
        <div id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-[1.45] text-danger">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px flex-none">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16h.01" />
          </svg>
          <span>{error}</span>
        </div>
      ) : hint ? (
        <div id={`${id}-hint`} className="mt-1.5 text-[13px] text-slate-500">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
