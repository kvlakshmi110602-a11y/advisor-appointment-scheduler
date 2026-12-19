const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const s = require("../lib/scheduler");

// Fixed "now": Saturday 2026-12-19, so Mon 2026-12-21 is the first open day.
const NOW = new Date("2026-12-19T12:00:00Z");
const valid = { advisorId: "adv-101", topic: "Retirement planning", channel: "Video call",
  reminder: "1 day and 1 hour before", clientName: "Sample Client", date: "2026-12-21", time: "09:00" };
beforeEach(() => s.resetForTests());

test("weekend dates are closed with a reason, weekdays list 7 slots", () => {
  const sat = s.getSlots("adv-101", "2026-12-19", NOW);
  assert.equal(sat.open, false); assert.match(sat.reason, /weekends/);
  const mon = s.getSlots("adv-101", "2026-12-21", NOW);
  assert.equal(mon.open, true); assert.equal(mon.slots.length, 7);
  assert.equal(mon.slots[0].label, "9:00 AM – 9:45 AM");
});
test("past dates, far dates and bad dates are rejected", () => {
  assert.ok(s.getSlots("adv-101", "2026-12-18", NOW).errors.date);
  assert.ok(s.getSlots("adv-101", "2027-02-01", NOW).errors.date);
  assert.ok(s.getSlots("adv-101", "21-12-2026", NOW).errors.date);
  assert.ok(s.getSlots("nope", "2026-12-21", NOW).errors.advisorId);
});
test("booking succeeds and marks only that advisor's slot taken", () => {
  const r = s.book(valid, NOW); assert.equal(r.ok, true);
  assert.equal(r.booking.id, "APT-1001"); assert.equal(r.booking.endTime, "09:45");
  assert.equal(s.getSlots("adv-101", "2026-12-21", NOW).slots[0].available, false);
  assert.equal(s.getSlots("adv-102", "2026-12-21", NOW).slots[0].available, true);
});
test("double-booking the same advisor slot is a conflict error", () => {
  s.book(valid, NOW);
  const again = s.book({ ...valid, clientName: "Other Sample" }, NOW);
  assert.equal(again.ok, false); assert.match(again.errors.time, /just taken/);
});
test("validation reports every bad field at once", () => {
  const r = s.book({ advisorId: "x", topic: "x", channel: "x", reminder: "x", clientName: "A", date: "bad", time: "08:00" }, NOW);
  assert.deepEqual(Object.keys(r.errors).sort(), ["advisorId", "channel", "clientName", "date", "reminder", "time", "topic"]);
});
test("reminder plan matches the chosen preference", () => {
  const both = s.book(valid, NOW).booking;
  assert.equal(both.reminders.length, 2);
  assert.match(both.reminders[0].when, /2026-12-20/);
  const none = s.book({ ...valid, time: "10:00", reminder: "None" }, NOW).booking;
  assert.deepEqual(none.reminders, []);
});
test("cancelling frees the slot and clears reminders; double-cancel fails", () => {
  const b = s.book(valid, NOW).booking;
  assert.equal(s.cancel(b.id).ok, true);
  assert.equal(s.getSlots("adv-101", "2026-12-21", NOW).slots[0].available, true);
  assert.equal(s.cancel(b.id).ok, false);
  assert.equal(s.book(valid, NOW).ok, true);
});
test("reschedule moves the booking and frees the old slot", () => {
  const b = s.book(valid, NOW).booking;
  const r = s.reschedule(b.id, { date: "2026-12-22", time: "13:00" }, NOW);
  assert.equal(r.ok, true); assert.equal(r.booking.date, "2026-12-22");
  assert.equal(s.getSlots("adv-101", "2026-12-21", NOW).slots[0].available, true);
  assert.equal(s.getSlots("adv-101", "2026-12-22", NOW).slots.find(x => x.time === "13:00").available, false);
});
test("reschedule into a taken slot fails without changing the booking", () => {
  const a = s.book(valid, NOW).booking;
  s.book({ ...valid, time: "10:00", clientName: "Second Sample" }, NOW);
  const r = s.reschedule(a.id, { time: "10:00" }, NOW);
  assert.equal(r.ok, false); assert.equal(a.time, "09:00");
});
test("time formatting covers noon and afternoon", () => {
  assert.equal(s.formatTime("12:00"), "12:00 PM");
  assert.equal(s.formatTime("13:00"), "1:00 PM");
  assert.equal(s.endTime("16:00"), "16:45");
});
test("bookings list is sorted by date then time", () => {
  s.book({ ...valid, date: "2026-12-22" }, NOW);
  s.book(valid, NOW);
  assert.deepEqual(s.listBookings().map(b => b.date), ["2026-12-21", "2026-12-22"]);
});
