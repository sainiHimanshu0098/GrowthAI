import React, { useEffect, useRef, useState } from "react";
export default function TypingMaster() {
  const passages = [
    "A clear page and a steady hand make good work. Practice each day and accuracy grows with speed.",
    "Small steps, careful typing, and a little patience can turn practice into a useful skill.",
    "कंप्यूटर पर नियमित अभ्यास से टाइपिंग की गति और शुद्धता दोनों बेहतर होती हैं।",
  ];
  const [passage, setPassage] = useState(passages[0]),
    [value, setValue] = useState(""),
    [seconds, setSeconds] = useState(60),
    [running, setRunning] = useState(false),
    startAt = useRef(0);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const left = Math.max(
        0,
        60 - Math.floor((Date.now() - startAt.current) / 1000),
      );
      setSeconds(left);
      if (!left) setRunning(false);
    }, 200);
    return () => clearInterval(timer);
  }, [running]);
  const correct = [...value].filter((char, i) => char === passage[i]).length,
    accuracy = value.length ? Math.round((correct / value.length) * 100) : 100,
    wpm = Math.round(correct / 5 / Math.max(1, (60 - seconds) / 60));
  return (
    <section className="owner-panel module-card master-utility-page">
      <h2>Typing Master</h2>
      <label>
        Practice text
        <select
          value={passage}
          onChange={(e) => {
            setPassage(e.target.value);
            setValue("");
            setRunning(false);
            setSeconds(60);
          }}
        >
          <option value={passages[0]}>English · 1</option>
          <option value={passages[1]}>English · 2</option>
          <option value={passages[2]}>Hindi</option>
        </select>
      </label>
      <p className="typing-passage">
        {[...passage].map((char, i) => (
          <span
            key={i}
            className={
              i < value.length
                ? value[i] === char
                  ? "typing-correct"
                  : "typing-wrong"
                : ""
            }
          >
            {char}
          </span>
        ))}
      </p>
      <textarea
        rows="5"
        value={value}
        disabled={seconds === 0}
        onFocus={() => {
          if (!running && seconds === 60) {
            startAt.current = Date.now();
            setRunning(true);
          }
        }}
        onChange={(e) => setValue(e.target.value.slice(0, passage.length))}
        placeholder="Click and type the passage here"
      />
      <div className="master-actions">
        <b>{seconds}s remaining</b>
        <b>{wpm} WPM</b>
        <b>{accuracy}% accuracy</b>
        <button
          className="ow-btn secondary"
          onClick={() => {
            setValue("");
            setSeconds(60);
            setRunning(false);
          }}
        >
          Restart
        </button>
      </div>
    </section>
  );
}
