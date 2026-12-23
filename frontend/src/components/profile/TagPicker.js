"use client";

import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

const SEARCH_DELAY_MS = 300;
const NETWORK_TEXT = "Could not reach the server. Check your connection and try again.";

// The "Courses I can teach" / "Skills I can offer" / "Skills I want to learn" box (UC-03).
// Chips with a remove button, a text box that searches the catalogue as you type, and an "Add" row
// when nothing matches exactly. The parent owns the list: `value` is [{ id, name, code? }] and
// `onChange` gets the new list. The page sends only the ids to PUT /api/profile/me.
//   kind: "skills" (global catalogue) or "courses" (your university only, needs a code and a name)
export default function TagPicker({ id, kind, label, required, hint, placeholder, value, onChange, max = 15, error }) {
  const isCourse = kind === "courses";
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [adding, setAdding] = useState(false); // courses only: the small code + name form is open
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [addErrors, setAddErrors] = useState({}); // { code, name, form }
  const [saving, setSaving] = useState(false);

  const full = value.length >= max;
  const trimmed = query.trim();

  // Search after a short pause in typing. The cleanup flag means a slow old answer can never
  // overwrite a newer one (it is simply ignored).
  useEffect(() => {
    if (!open || full) return undefined;
    let ignore = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const path = `/catalog/${kind}${trimmed ? `?q=${encodeURIComponent(trimmed)}` : ""}`;
        const data = await apiFetch(path);
        if (!ignore) setResults(data[kind]);
      } catch (err) {
        if (ignore) return;
        if (!(err instanceof ApiError)) console.error("Catalogue search failed", err);
        setResults([]);
        setSearchError(err instanceof ApiError ? err.message : NETWORK_TEXT);
      } finally {
        if (!ignore) setSearching(false);
      }
    }, SEARCH_DELAY_MS);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [kind, trimmed, open, full]);

  const chosen = new Set(value.map((v) => v.id));
  const visible = results.filter((r) => !chosen.has(r.id));
  const lower = trimmed.toLowerCase();
  const exactMatch = results.some((r) => r.name.toLowerCase() === lower || (isCourse && r.code.toLowerCase() === lower));
  const canAdd = trimmed.length > 0 && !exactMatch && !adding;

  function text(item) {
    return isCourse ? `${item.name} (${item.code})` : item.name;
  }

  function pick(item) {
    if (value.length >= max || chosen.has(item.id)) return;
    onChange([...value, item]);
    setQuery("");
    setOpen(false);
  }

  function remove(itemId) {
    onChange(value.filter((v) => v.id !== itemId));
  }

  function closeAddForm() {
    setAdding(false);
    setNewCode("");
    setNewName("");
    setAddErrors({});
  }

  // POST creates the entry, or returns the existing one when the name was already there. Either way we pick it.
  async function create(body) {
    setSaving(true);
    setAddErrors({});
    try {
      const data = await apiFetch(`/catalog/${kind}`, { method: "POST", body });
      pick(data[isCourse ? "course" : "skill"]);
      closeAddForm();
    } catch (err) {
      if (!(err instanceof ApiError)) {
        console.error("Catalogue add failed", err);
        setAddErrors({ form: NETWORK_TEXT });
      } else if (err.code === "VALIDATION_ERROR") {
        setAddErrors({ code: err.fields?.code, name: err.fields?.name, form: err.fields ? undefined : err.message });
      } else if (err.code === "RATE_LIMITED") {
        setAddErrors({ form: "You added a lot of entries just now. Please wait a while and try again." });
      } else {
        console.error("Catalogue add failed", err.code, err.message);
        setAddErrors({ form: err.message });
      }
    } finally {
      setSaving(false);
    }
  }

  function onAddClick() {
    if (isCourse) {
      setNewName(trimmed);
      setAdding(true);
    } else {
      create({ name: trimmed });
    }
  }

  function onKeyDown(e) {
    if (e.key === "Escape") setOpen(false);
    // Enter picks the first match, so it never submits the page's form by accident.
    if (e.key === "Enter") {
      e.preventDefault();
      if (visible.length > 0) pick(visible[0]);
    }
  }

  const border = error ? "border-danger-strong bg-danger-soft/30" : "border-line-strong bg-surface focus-within:border-blue focus-within:ring-2 focus-within:ring-blue/20";

  return (
    <div
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="mb-2 flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {required !== undefined && (
          <span className={`text-xs font-semibold ${required ? "text-danger" : "text-slate-500"}`}>{required ? "Required" : "Optional"}</span>
        )}
      </div>

      <div className="relative">
        <div className={`flex min-h-[46px] flex-wrap items-center gap-2 rounded-control border p-2.5 ${border}`}>
          {value.map((item) => (
            <span key={item.id} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-soft px-2.5 py-1.5 text-[13px] font-semibold text-navy">
              {text(item)}
              <button type="button" onClick={() => remove(item.id)} aria-label={`Remove ${text(item)}`} className="-m-[9px] flex cursor-pointer p-[9px] text-blue-strong hover:text-navy">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
          {full ? (
            <span className="text-[13px] text-slate-500">Limit of {max} reached</span>
          ) : (
            <input
              id={id}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              placeholder={placeholder || (isCourse ? "Add a course" : "Add a skill")}
              autoComplete="off"
              role="combobox"
              aria-expanded={open}
              aria-controls={`${id}-list`}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
              maxLength={50}
              className="min-w-[120px] flex-[1_1_160px] bg-transparent text-base text-ink outline-none placeholder:text-slate-400 sm:text-sm"
            />
          )}
        </div>

        {open && !full && (
          <div id={`${id}-list`} role="listbox" className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-control border border-line-strong bg-surface py-1 shadow-raised">
            {searching && <div className="px-3.5 py-2 text-[13px] text-slate-500">Searching…</div>}
            {!searching && searchError && <div className="px-3.5 py-2 text-[13px] text-danger">{searchError}</div>}
            {!searching && !searchError && visible.length === 0 && !canAdd && !adding && (
              <div className="px-3.5 py-2 text-[13px] text-slate-500">{trimmed ? "No more matches." : "Start typing to search."}</div>
            )}
            {visible.map((item) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
                className="block w-full cursor-pointer px-3.5 py-2 text-left text-sm hover:bg-blue-tint"
              >
                {text(item)}
              </button>
            ))}
            {canAdd && !searching && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onAddClick}
                disabled={saving}
                className="block w-full cursor-pointer border-t border-line px-3.5 py-2 text-left text-sm font-semibold text-blue hover:bg-blue-tint disabled:cursor-not-allowed disabled:text-slate-400"
              >
                {saving ? "Adding…" : `Add “${trimmed}” as a new ${isCourse ? "course" : "skill"}`}
              </button>
            )}
            {addErrors.form && <div className="px-3.5 py-2 text-[13px] text-danger">{addErrors.form}</div>}
          </div>
        )}
      </div>

      {adding && (
        <div className="mt-2 flex flex-col gap-3 rounded-control border border-line bg-surface-soft p-3.5">
          <div className="text-[13px] font-semibold text-navy">Add a new course to your university</div>
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <div>
              <input
                aria-label="Course code"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Code, e.g. CS-301"
                maxLength={20}
                className="h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-base outline-none focus:border-blue focus:ring-2 focus:ring-blue/20 sm:text-sm"
              />
              {addErrors.code && <div className="mt-1 text-[13px] text-danger">{addErrors.code}</div>}
            </div>
            <div>
              <input
                aria-label="Course name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Course name"
                maxLength={100}
                className="h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-base outline-none focus:border-blue focus:ring-2 focus:ring-blue/20 sm:text-sm"
              />
              {addErrors.name && <div className="mt-1 text-[13px] text-danger">{addErrors.name}</div>}
            </div>
          </div>
          {addErrors.form && <div className="text-[13px] text-danger">{addErrors.form}</div>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => create({ code: newCode, name: newName })}
              disabled={saving}
              className="h-9 cursor-pointer rounded-control bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:bg-line disabled:text-slate-400"
            >
              {saving ? "Adding…" : "Add course"}
            </button>
            <button type="button" onClick={closeAddForm} disabled={saving} className="h-9 cursor-pointer rounded-control border border-line-strong bg-surface px-4 text-sm font-semibold text-navy">
              Cancel
            </button>
          </div>
        </div>
      )}

      {error ? (
        <div id={`${id}-error`} className="mt-1.5 text-[13px] leading-[1.45] text-danger">
          {error}
        </div>
      ) : hint ? (
        <div id={`${id}-hint`} className="mt-1.5 text-[13px] text-slate-500">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
