import { addDays, watToday, weekdayOf } from "./map";
import type { ImsaConfig, Slot } from "./types";

type AppointmentRules = Pick<ImsaConfig, "startDate" | "endDate" | "minLeadDays" | "excludedWeekdays">;

/** Notice is measured in WAT calendar days, matching the core booking validation. */
export function appointmentDayOff(day: string, rules: AppointmentRules, now = new Date()): boolean {
  const earliest = addDays(watToday(now), rules.minLeadDays);
  return day < earliest || day < rules.startDate || (rules.endDate !== "" && day > rules.endDate) || rules.excludedWeekdays.includes(weekdayOf(day));
}

export function bookableSlots(slots: Slot[], rules: AppointmentRules, now = new Date()): Slot[] {
  return slots.filter((slot) => {
    const start = new Date(slot.startsAt);
    return Number.isFinite(start.getTime()) && start > now && !appointmentDayOff(watToday(start), rules, now);
  });
}
