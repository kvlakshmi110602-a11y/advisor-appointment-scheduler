import { useCallback, useEffect, useState } from "react";
import type { Advisor, Appointment, FieldErrors, Slot } from "../types";

// Accessible booking flow: every control is labelled, taken slots are
// disabled (not hidden, so screen-reader users hear why), errors are
// announced via role="alert", and confirmation via a live region.
export function AppointmentScheduler() {
  const [advisors, setAdvisors] = useState<Advisor[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [channels, setChannels] = useState<string[]>([]);
  const [reminderOptions, setReminderOptions] = useState<string[]>([]);
  const [advisorId, setAdvisorId] = useState("");
  const [topic, setTopic] = useState("");
  const [channel, setChannel] = useState("");
  const [reminder, setReminder] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotNote, setSlotNote] = useState("");
  const [clientName, setClientName] = useState("Sample Client");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [booked, setBooked] = useState<Appointment | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const loadList = useCallback(async () => {
    const r = await (await fetch("/api/appointments")).json();
    setAppointments(r.appointments ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const m = await (await fetch("/api/meta")).json();
      setAdvisors(m.advisors); setTopics(m.topics); setChannels(m.channels); setReminderOptions(m.reminderOptions);
      setAdvisorId(m.advisors[0]?.id ?? ""); setTopic(m.topics[0] ?? "");
      setChannel(m.channels[0] ?? ""); setReminder(m.reminderOptions[0] ?? "");
      const d = new Date(); do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
      setDate(d.toISOString().slice(0, 10)); loadList();
    })();
  }, [loadList]);

  useEffect(() => {
    if (!advisorId || !date) return;
    setTime(null);
    (async () => {
      const r = await (await fetch(`/api/slots?advisorId=${advisorId}&date=${date}`)).json();
      if (!r.ok) { setSlots([]); setSlotNote(Object.values(r.errors).join(" ")); }
      else if (!r.open) { setSlots([]); setSlotNote(r.reason); }
      else { setSlots(r.slots); setSlotNote("Choose a start time (taken times are disabled):"); }
    })();
  }, [advisorId, date, appointments]);

  async function book() {
    const res = await fetch("/api/appointments", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ advisorId, topic, channel, reminder, clientName, date, time }),
    });
    const r = await res.json();
    if (!r.ok) { setErrors(r.errors); setBooked(null); return; }
    setErrors({}); setBooked(r.booking); loadList();
  }
  async function cancel(id: string) {
    await fetch(`/api/appointments/${id}/cancel`, { method: "POST" }); loadList();
  }

  return (
    <main>
      <h1>Advisor Appointment Scheduler</h1>
      <p>Fictional sample data only — no real advisors, clients, or appointments.</p>
      {Object.keys(errors).length > 0 && (
        <div role="alert"><strong>Please fix:</strong>
          <ul>{Object.values(errors).map(e => <li key={e}>{e}</li>)}</ul></div>
      )}
      <label htmlFor="advisor">Advisor</label>
      <select id="advisor" value={advisorId} onChange={e => setAdvisorId(e.target.value)}>
        {advisors.map(a => <option key={a.id} value={a.id}>{a.name} — {a.specialty}</option>)}
      </select>
      <label htmlFor="topic">Meeting topic</label>
      <select id="topic" value={topic} onChange={e => setTopic(e.target.value)}>
        {topics.map(t => <option key={t}>{t}</option>)}
      </select>
      <label htmlFor="date">Date (weekdays, next 30 days)</label>
      <input id="date" type="date" value={date} onChange={e => setDate(e.target.value)} />
      <p aria-live="polite">{slotNote}</p>
      <div role="group" aria-label="Available start times">
        {slots.map(s => (
          <button key={s.time} disabled={!s.available} aria-pressed={time === s.time}
            onClick={() => setTime(s.time)}>{s.label}{s.available ? "" : " (taken)"}</button>
        ))}
      </div>
      <label htmlFor="channel">How would you like to meet?</label>
      <select id="channel" value={channel} onChange={e => setChannel(e.target.value)}>
        {channels.map(c => <option key={c}>{c}</option>)}
      </select>
      <label htmlFor="reminder">Reminders</label>
      <select id="reminder" value={reminder} onChange={e => setReminder(e.target.value)}>
        {reminderOptions.map(r => <option key={r}>{r}</option>)}
      </select>
      <label htmlFor="name">Your name (sample)</label>
      <input id="name" value={clientName} onChange={e => setClientName(e.target.value)} />
      <button onClick={book}>Book appointment</button>
      <div aria-live="polite">
        {booked && <p><strong>Booked {booked.id}:</strong> {booked.topic} with {booked.advisorName} on {booked.date} at {booked.time} via {booked.channel}.</p>}
      </div>
      <h2>Appointments</h2>
      <ul>{appointments.map(a => (
        <li key={a.id}>{a.id} — {a.topic} with {a.advisorName}, {a.date} at {a.time} · {a.status}
          {a.status === "Confirmed" && <button onClick={() => cancel(a.id)}>Cancel</button>}</li>
      ))}</ul>
    </main>
  );
}
