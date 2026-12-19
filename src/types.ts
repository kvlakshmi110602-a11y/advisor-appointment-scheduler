export interface Advisor { id: string; name: string; specialty: string; languages: string[] }
export interface Slot { time: string; label: string; available: boolean }
export interface Reminder { when: string; channel: string }
export interface Appointment {
  id: string; advisorId: string; advisorName: string; topic: string; channel: string;
  reminder: string; clientName: string; date: string; time: string; endTime: string;
  durationMinutes: number; status: "Confirmed" | "Cancelled"; reminders: Reminder[];
}
export interface BookingInput {
  advisorId: string; topic: string; channel: string; reminder: string;
  clientName: string; date: string; time: string;
}
export type FieldErrors = Partial<Record<keyof BookingInput | "id", string>>;
