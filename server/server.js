// Zero-dependency Node.js REST API + static demo server.
const http = require("http"); const fs = require("fs"); const path = require("path");
const s = require("../lib/scheduler");
const PORT = process.env.PORT || 3008;
const sendJson = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
function readJson(req, res, handler) {
  let body = ""; req.on("data", c => { body += c; if (body.length > 10000) req.destroy(); });
  req.on("end", () => { let d; try { d = JSON.parse(body || "{}"); } catch { return sendJson(res, 400, { error: "Invalid JSON." }); } handler(d); });
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/" && req.method === "GET") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(fs.readFileSync(path.join(__dirname, "..", "public", "index.html"))); }
  if (url.pathname === "/api/health") return sendJson(res, 200, { status: "ok", sampleDataOnly: true });
  if (url.pathname === "/api/meta" && req.method === "GET") return sendJson(res, 200, {
    advisors: s.ADVISORS, topics: s.TOPICS, channels: s.CHANNELS, reminderOptions: s.REMINDER_OPTIONS,
    slotTimes: s.SLOT_TIMES, durationMinutes: s.DURATION_MINUTES, bookingWindowDays: s.BOOKING_WINDOW_DAYS, sampleDataOnly: true });
  if (url.pathname === "/api/slots" && req.method === "GET") {
    const r = s.getSlots(url.searchParams.get("advisorId"), url.searchParams.get("date"));
    return sendJson(res, r.ok ? 200 : 422, r);
  }
  if (url.pathname === "/api/appointments" && req.method === "GET") return sendJson(res, 200, { appointments: s.listBookings(), sampleDataOnly: true });
  if (url.pathname === "/api/appointments" && req.method === "POST") return readJson(req, res, d => { const r = s.book(d); sendJson(res, r.ok ? 201 : 422, r); });
  const match = url.pathname.match(/^\/api\/appointments\/([^/]+)\/(cancel|reschedule)$/);
  if (match && req.method === "POST") {
    const [, id, action] = match;
    if (action === "cancel") { const r = s.cancel(decodeURIComponent(id)); return sendJson(res, r.ok ? 200 : 422, r); }
    return readJson(req, res, d => { const r = s.reschedule(decodeURIComponent(id), d); sendJson(res, r.ok ? 200 : 422, r); });
  }
  sendJson(res, 404, { error: "Not found." });
});
if (require.main === module) server.listen(PORT, () => console.log(`Advisor Appointment Scheduler at http://localhost:${PORT}`));
module.exports = server;
