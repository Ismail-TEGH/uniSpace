"use client";

// The "Weekly availability" rows of the profile (UC-03): Day / Start time / End time plus a remove button.
// Controlled: `value` is [{ day: 1..7, start: "16:00", end: "18:00" }], the same shape the API uses, and
// `onChange` gets the new list. Times are Pakistan time (PKT) and move in 30-minute steps, so the
// dropdowns make a wrong step impossible. The warnings here are quick feedback only; the server decides.
// `error` is the server's message for the `availability` field.

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// "HH:MM" for every 30 minutes. Starts run 00:00 to 23:30, ends 00:30 to 24:00 (24:00 is only an end).
function slots(from, to) {
  const list = [];
  for (let m = from; m <= to; m += 30) {
    list.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return list;
}
const START_TIMES = slots(0, 23 * 60 + 30);
const END_TIMES = slots(30, 24 * 60);

function minutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function label(hhmm) {
  const total = minutes(hhmm);
  const h = Math.floor(total / 60) % 24;
  const m = String(total % 60).padStart(2, "0");
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

// One message per row (or undefined): end not after start, or overlapping another slot on the same day.
function rowProblems(value) {
  return value.map((slot, i) => {
    if (minutes(slot.end) <= minutes(slot.start)) return "End time must be after the start time";
    const clash = value.some(
      (other, j) => j !== i && other.day === slot.day && minutes(other.start) < minutes(slot.end) && minutes(slot.start) < minutes(other.end),
    );
    return clash ? "This slot overlaps another slot on the same day" : undefined;
  });
}

const SELECT = "h-11 min-w-0 rounded-control border border-line-strong bg-surface px-3 text-base outline-none focus:border-blue focus:ring-2 focus:ring-blue/20 sm:text-[15px]";

export default function AvailabilityEditor({ value, onChange, max = 28, error }) {
  const problems = rowProblems(value);

  function change(index, patch) {
    onChange(value.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));
  }

  function add() {
    if (value.length >= max) return;
    const last = value[value.length - 1];
    onChange([...value, { day: last ? last.day : 1, start: "16:00", end: "17:00" }]);
  }

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <div className="hidden grid-cols-[1.2fr_1fr_1fr_44px] gap-2.5 text-[13px] font-semibold text-slate-500 sm:grid">
          <span>Day</span>
          <span>Start time</span>
          <span>End time</span>
          <span />
        </div>
      )}

      {value.length === 0 && <p className="text-sm text-slate-500">No time slots yet. Tutoring gigs need at least one.</p>}

      {value.map((slot, i) => (
        <div key={i}>
          <div className="grid grid-cols-2 items-center gap-2.5 sm:grid-cols-[1.2fr_1fr_1fr_44px]">
            <select aria-label={`Day, slot ${i + 1}`} value={slot.day} onChange={(e) => change(i, { day: Number(e.target.value) })} className={`${SELECT} col-span-2 col-start-1 row-start-1 mr-[54px] sm:col-span-1 sm:col-start-auto sm:row-start-auto sm:mr-0`}>
              {DAYS.map((name, d) => (
                <option key={name} value={d + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label={`Start time, slot ${i + 1}`} value={slot.start} onChange={(e) => change(i, { start: e.target.value })} className={SELECT}>
              {START_TIMES.map((t) => (
                <option key={t} value={t}>
                  {label(t)}
                </option>
              ))}
            </select>
            <select aria-label={`End time, slot ${i + 1}`} value={slot.end} onChange={(e) => change(i, { end: e.target.value })} className={SELECT}>
              {END_TIMES.map((t) => (
                <option key={t} value={t}>
                  {t === "24:00" ? "Midnight" : label(t)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
              aria-label={`Remove slot ${i + 1}`}
              className="col-start-2 row-start-1 flex h-11 w-11 cursor-pointer justify-self-end sm:col-start-auto sm:row-start-auto items-center justify-center rounded-control border border-line bg-surface text-slate-500 hover:text-navy"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
              </svg>
            </button>
          </div>
          {problems[i] && <div className="mt-1.5 text-[13px] text-danger">{problems[i]}</div>}
        </div>
      ))}

      {error && <div className="text-[13px] leading-[1.45] text-danger">{error}</div>}

      <div>
        <button
          type="button"
          onClick={add}
          disabled={value.length >= max}
          className="inline-flex h-[38px] cursor-pointer items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-sm font-semibold text-navy disabled:cursor-not-allowed disabled:text-slate-400"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add Time Slot
        </button>
        {value.length >= max && <span className="ml-3 text-[13px] text-slate-500">Limit of {max} slots reached</span>}
      </div>
    </div>
  );
}
