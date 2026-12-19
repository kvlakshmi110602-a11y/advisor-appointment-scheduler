// Advisor Appointment Scheduler — shared booking logic (sample data only).
// One pure core used by the REST API, the demo UI logic and the tests, so
// availability, conflict checks and reminder rules can never disagree.

const ADVISORS = [
  { id: "adv-101", name: "Alex Morgan (sample)", specialty: "Retirement planning", languages: ["English", "Spanish"] },
  { id: "adv-102", name: "Priya Nair (sample)", specialty: "Life insurance & protection", languages: ["English", "Hindi"] },
  { id: "adv-103", name: "Jordan Lee (sample)", specialty: "Benefits & enrollment", languages: ["English"] },
];
const TOPICS = ["Retirement planning", "Life insurance review", "Benefits enrollment", "Policy questions", "General guidance"];
const CHANNELS = ["Video call", "Phone call", "In person (sample office)"];
const REMINDER_OPTIONS = ["None", "1 day before", "1 hour before", "1 day and 1 hour before"];
// Weekday start times (24h). Every appointment is 45 minutes.
const SLOT_TIMES = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"];
const DURATION_MINUTES = 45;
const BOOKING_WINDOW_DAYS = 30;

let bookings = [];
let nextId = 1001;

function parseDate(iso) {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(iso + "T12:00:00Z");
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : d;
}
function todayIso(now = new Date()) { return now.toISOString().slice(0, 10); }
function addDays(iso, days) { const d = parseDate(iso); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
function isWeekday(iso) { const day = parseDate(iso).getUTCDay(); return day >= 1 && day <= 5; }
function formatTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM"; const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}
function endTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number); const total = h * 60 + m + DURATION_MINUTES;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
function activeBookings() { return bookings.filter(b => b.status === "Confirmed"); }
function isSlotTaken(advisorId, date, time, exceptId) {
  return activeBookings().some(b => b.advisorId === advisorId && b.date === date && b.time === time && b.id !== exceptId);
}

// Availability for one advisor on one date. Weekends are closed; taken
// slots stay visible but flagged, so the UI can disable (not hide) them.
function getSlots(advisorId, date, now = new Date()) {
  const errors = {};
  if (!ADVISORS.some(a => a.id === advisorId)) errors.advisorId = "Choose a sample advisor.";
  if (!parseDate(date)) errors.date = "Use a date like 2026-12-21.";
  else if (date < todayIso(now)) errors.date = "Choose today or a future date.";
  else if (date > addDays(todayIso(now), BOOKING_WINDOW_DAYS)) errors.date = `Book within the next ${BOOKING_WINDOW_DAYS} days.`;
  if (Object.keys(errors).length) return { ok: false, errors };
  if (!isWeekday(date)) return { ok: true, advisorId, date, open: false, reason: "Advisors are unavailable on weekends (sample schedule).", slots: [] };
  const slots = SLOT_TIMES.map(time => ({
    time, label: `${formatTime(time)} – ${formatTime(endTime(time))}`,
    available: !isSlotTaken(advisorId, date, time),
  }));
  return { ok: true, advisorId, date, open: true, slots };
}

function validateBooking(input = {}, now = new Date(), exceptId) {
  const errors = {};
  const advisor = ADVISORS.find(a => a.id === input.advisorId);
  if (!advisor) errors.advisorId = "Choose a sample advisor.";
  if (!TOPICS.includes(input.topic)) errors.topic = "Choose a meeting topic.";
  if (!CHANNELS.includes(input.channel)) errors.channel = "Choose how you would like to meet.";
  if (!REMINDER_OPTIONS.includes(input.reminder)) errors.reminder = "Choose a reminder preference.";
  const name = typeof input.clientName === "string" ? input.clientName.trim() : "";
  if (name.length < 2 || name.length > 60) errors.clientName = "Enter a sample name (2–60 characters).";
  if (!parseDate(input.date)) errors.date = "Use a date like 2026-12-21.";
  else if (input.date < todayIso(now)) errors.date = "Choose today or a future date.";
  else if (input.date > addDays(todayIso(now), BOOKING_WINDOW_DAYS)) errors.date = `Book within the next ${BOOKING_WINDOW_DAYS} days.`;
  else if (!isWeekday(input.date)) errors.date = "Advisors are unavailable on weekends (sample schedule).";
  if (!SLOT_TIMES.includes(input.time)) errors.time = "Choose one of the listed start times.";
  else if (advisor && parseDate(input.date) && isWeekday(input.date) && isSlotTaken(input.advisorId, input.date, input.time, exceptId))
    errors.time = "That time was just taken for this advisor — please pick another slot.";
  return errors;
}

function reminderPlan(booking) {
  if (booking.reminder === "None") return [];
  const plan = [];
  if (booking.reminder.includes("1 day")) plan.push({ when: `${addDays(booking.date, -1)} (day before)`, channel: "Email (sample)" });
  if (booking.reminder.includes("1 hour")) plan.push({ when: `${booking.date}, 1 hour before ${formatTime(booking.time)}`, channel: "Text message (sample)" });
  return plan;
}

function book(input = {}, now = new Date()) {
  const errors = validateBooking(input, now);
  if (Object.keys(errors).length) return { ok: false, errors };
  const advisor = ADVISORS.find(a => a.id === input.advisorId);
  const booking = {
    id: `APT-${nextId++}`, advisorId: advisor.id, advisorName: advisor.name,
    topic: input.topic, channel: input.channel, reminder: input.reminder,
    clientName: input.clientName.trim(), date: input.date, time: input.time,
    endTime: endTime(input.time), durationMinutes: DURATION_MINUTES, status: "Confirmed",
  };
  booking.reminders = reminderPlan(booking);
  bookings.push(booking);
  return { ok: true, booking };
}

function cancel(id) {
  const booking = bookings.find(b => b.id === id);
  if (!booking) return { ok: false, errors: { id: "Appointment not found." } };
  if (booking.status === "Cancelled") return { ok: false, errors: { id: "This appointment is already cancelled." } };
  booking.status = "Cancelled"; booking.reminders = [];
  return { ok: true, booking };
}

// Reschedule reuses the same validation (excluding itself from the
// conflict check) and only mutates after every check passes.
function reschedule(id, input = {}, now = new Date()) {
  const booking = bookings.find(b => b.id === id);
  if (!booking) return { ok: false, errors: { id: "Appointment not found." } };
  if (booking.status === "Cancelled") return { ok: false, errors: { id: "A cancelled appointment cannot be rescheduled." } };
  const merged = { ...booking, ...input, clientName: input.clientName ?? booking.clientName };
  const errors = validateBooking(merged, now, id);
  if (Object.keys(errors).length) return { ok: false, errors };
  Object.assign(booking, {
    advisorId: merged.advisorId,
    advisorName: ADVISORS.find(a => a.id === merged.advisorId).name,
    topic: merged.topic, channel: merged.channel, reminder: merged.reminder,
    clientName: merged.clientName.trim(), date: merged.date, time: merged.time, endTime: endTime(merged.time),
  });
  booking.reminders = reminderPlan(booking);
  return { ok: true, booking };
}

function listBookings() {
  return [...bookings].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
function resetForTests() { bookings = []; nextId = 1001; }

module.exports = { ADVISORS, TOPICS, CHANNELS, REMINDER_OPTIONS, SLOT_TIMES, DURATION_MINUTES, BOOKING_WINDOW_DAYS,
  formatTime, endTime, isWeekday, addDays, getSlots, validateBooking, reminderPlan, book, cancel, reschedule, listBookings, resetForTests };
