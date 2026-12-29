import React, { useRef, useState } from "react";
import {
  Calculator as CalculatorIcon,
  CalendarDays,
  Copy,
  Gift,
  Printer,
  RotateCcw,
  Search,
} from "lucide-react";
const dateAtNoon = (value) => {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};

const formatDate = (value) =>
  value.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const ageBetween = (birth, cutoff) => {
  if (!birth || !cutoff || cutoff < birth) return null;
  let years = cutoff.getFullYear() - birth.getFullYear();
  let months = cutoff.getMonth() - birth.getMonth();
  let days = cutoff.getDate() - birth.getDate();
  if (days < 0) {
    months--;
    days += new Date(cutoff.getFullYear(), cutoff.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  const totalDays = Math.floor(
    (Date.UTC(cutoff.getFullYear(), cutoff.getMonth(), cutoff.getDate()) -
      Date.UTC(birth.getFullYear(), birth.getMonth(), birth.getDate())) /
      86400000,
  );
  return { years, months, days, totalDays, totalMonths: years * 12 + months };
};

const subtractCalendarAge = (cutoff, years, months, days) => {
  let year = cutoff.getFullYear() - years,
    month = cutoff.getMonth() - months;
  while (month < 0) {
    month += 12;
    year--;
  }
  while (month > 11) {
    month -= 12;
    year++;
  }
  const day = Math.min(
    cutoff.getDate(),
    new Date(year, month + 1, 0).getDate(),
  );
  return new Date(year, month, day - days, 12);
};

export default function AgeCalculator() {
  const resultRef = useRef(null);
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const [mode, setMode] = useState("dob");
  const [dob, setDob] = useState("2000-01-15");
  const [reference, setReference] = useState(todayValue);
  const [yearsInput, setYearsInput] = useState("26");
  const [monthsInput, setMonthsInput] = useState("0");
  const [daysInput, setDaysInput] = useState("0");
  const birth = dateAtNoon(dob),
    cutoff = dateAtNoon(reference);
  const reverseBirth = cutoff
    ? subtractCalendarAge(
        cutoff,
        Number(yearsInput) || 0,
        Number(monthsInput) || 0,
        Number(daysInput) || 0,
      )
    : null;
  const actualBirth = mode === "dob" ? birth : reverseBirth;
  const age = ageBetween(actualBirth, cutoff);
  const nextBirthday =
    actualBirth && cutoff
      ? (() => {
          let next = new Date(
            cutoff.getFullYear(),
            actualBirth.getMonth(),
            actualBirth.getDate(),
            12,
          );
          if (next < cutoff)
            next = new Date(
              cutoff.getFullYear() + 1,
              actualBirth.getMonth(),
              actualBirth.getDate(),
              12,
            );
          const days = Math.ceil(
            (Date.UTC(next.getFullYear(), next.getMonth(), next.getDate()) -
              Date.UTC(
                cutoff.getFullYear(),
                cutoff.getMonth(),
                cutoff.getDate(),
              )) /
              86400000,
          );
          return { date: next, days };
        })()
      : null;
  const copySummary = async () => {
    if (!age) return;
    const summary = `${age.years} years, ${age.months} months, ${age.days} days (${age.totalDays.toLocaleString("en-IN")} total days). DOB: ${formatDate(actualBirth)}.`;
    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      /* Clipboard requires a secure browser context. */
    }
  };
  const setPreset = (value) => {
    const selected = new Date(value + "T12:00:00");
    if (!Number.isNaN(selected.getTime()))
      setReference(
        `${selected.getFullYear()}-${String(selected.getMonth() + 1).padStart(2, "0")}-${String(selected.getDate()).padStart(2, "0")}`,
      );
  };
  const reset = () => {
    setDob("");
    setReference(todayValue);
    setYearsInput("0");
    setMonthsInput("0");
    setDaysInput("0");
  };
  return (
    <div className="age-calculator-tool">
      <div className="age-mode-tabs">
        <button
          className={mode === "dob" ? "active" : ""}
          onClick={() => setMode("dob")}
        >
          <CalendarDays size={15} /> Calculate Age from DOB
        </button>
        <button
          className={mode === "reverse" ? "active" : ""}
          onClick={() => setMode("reverse")}
        >
          <Search size={15} /> Find DOB from Age (Reverse)
        </button>
      </div>
      <div className="age-calculator-layout">
        <section className="owner-panel module-card age-input-card">
          <div className="age-card-heading">
            <h3>
              <i>1</i>{" "}
              {mode === "dob" ? "Enter Date Details" : "Enter Age Details"}
            </h3>
            <button onClick={reset}>
              <RotateCcw size={14} /> Reset
            </button>
          </div>
          {mode === "dob" ? (
            <label className="age-date-field">
              Date of birth (DOB)
              <input
                type="date"
                value={dob}
                max={reference}
                onChange={(event) => setDob(event.target.value)}
              />
            </label>
          ) : (
            <div className="age-reverse-fields">
              <label>
                Years
                <input
                  type="number"
                  min="0"
                  max="150"
                  value={yearsInput}
                  onChange={(event) => setYearsInput(event.target.value)}
                />
              </label>
              <label>
                Months
                <input
                  type="number"
                  min="0"
                  max="11"
                  value={monthsInput}
                  onChange={(event) => setMonthsInput(event.target.value)}
                />
              </label>
              <label>
                Days
                <input
                  type="number"
                  min="0"
                  max="31"
                  value={daysInput}
                  onChange={(event) => setDaysInput(event.target.value)}
                />
              </label>
            </div>
          )}
          <label className="age-date-field">
            Age as of date (cutoff)
            <input
              type="date"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <div className="age-date-presets">
            <button onClick={() => setPreset(todayValue)}>Today</button>
            <button onClick={() => setPreset("2025-01-01")}>01 Jan 2025</button>
            <button onClick={() => setPreset("2026-01-01")}>01 Jan 2026</button>
            <button onClick={() => setPreset(`${today.getFullYear()}-12-31`)}>
              End of year
            </button>
          </div>
          {age === null && (
            <p className="age-error">Enter a valid date and age.</p>
          )}
          <button
            className="age-calculate-button"
            onClick={() =>
              resultRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "center",
              })
            }
          >
            <CalculatorIcon size={16} />{" "}
            {mode === "dob" ? "Calculate Exact Age" : "Find Date of Birth"}
          </button>
        </section>
        <section className="age-result-column" ref={resultRef}>
          {age ? (
            <>
              <div className="age-result-hero">
                <div className="age-result-eyebrow">
                  <span>♙ &nbsp; EXACT CALCULATED AGE</span>
                  <small>Live Calculation</small>
                </div>
                <strong>
                  {age.years} Years, {age.months} Months, {age.days} Days
                </strong>
                <p>
                  or {age.totalMonths.toLocaleString("en-IN")} Months,{" "}
                  {age.days} Days&nbsp; • &nbsp;
                  {age.totalDays.toLocaleString("en-IN")} Total Days
                </p>
                {mode === "reverse" && (
                  <small className="age-derived-dob">
                    Estimated DOB: {formatDate(actualBirth)}
                  </small>
                )}
              </div>
              <div className="age-birthday-card">
                <Gift size={20} />
                <div>
                  <span>Next birthday countdown</span>
                  <b>
                    {nextBirthday?.days === 0
                      ? "Birthday is today"
                      : `${nextBirthday?.days} Days remaining`}
                  </b>
                </div>
                <small>
                  Falling on a{" "}
                  {nextBirthday?.date.toLocaleDateString("en-US", {
                    weekday: "long",
                  })}
                </small>
              </div>
              <div className="age-stat-grid">
                {[
                  [age.totalMonths, "Total months"],
                  [Math.floor(age.totalDays / 7), "Total weeks"],
                  [age.totalDays, "Total days"],
                  [age.totalDays * 24, "Total hours"],
                  [age.totalDays * 1440, "Total minutes"],
                  [age.totalDays * 86400, "Total seconds"],
                ].map(([value, label]) => (
                  <article key={label}>
                    <b>{Number(value).toLocaleString("en-IN")}</b>
                    <span>{label}</span>
                  </article>
                ))}
              </div>
              <div className="age-result-actions">
                <button onClick={copySummary}>
                  <Copy size={14} /> Copy age summary
                </button>
                <button onClick={() => window.print()}>
                  <Printer size={14} /> Print / Save PDF
                </button>
              </div>
            </>
          ) : (
            <div className="age-result-empty">
              Enter valid date details to calculate age.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
