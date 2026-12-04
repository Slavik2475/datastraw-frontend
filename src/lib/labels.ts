import type { EntryStatus, Severity } from "../types";

export const STATUS_LABELS: Record<EntryStatus, string> = {
  WORKING: "Working",
  WEEKLY_OFF: "Weekly off",
  LEAVE: "Leave",
  COMP_OFF: "Comp off",
  HOLIDAY: "Holiday",
};

export const ENTRY_STATUSES: EntryStatus[] = [
  "WORKING",
  "WEEKLY_OFF",
  "LEAVE",
  "COMP_OFF",
  "HOLIDAY",
];

// ISO weekday numbering, matching the scheduler: 0 = Monday … 6 = Sunday.
export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const SEVERITY_LABELS: Record<Severity, string> = {
  MANDATORY: "Mandatory",
  PREFERENCE: "Preference",
  WARNING: "Warning",
};

export function severityTone(severity: Severity): "red" | "amber" | "slate" {
  if (severity === "MANDATORY") return "red";
  if (severity === "WARNING") return "amber";
  return "slate";
}

export function statusTone(status: EntryStatus): "indigo" | "slate" | "amber" | "violet" | "green" {
  switch (status) {
    case "WORKING":
      return "indigo";
    case "LEAVE":
      return "amber";
    case "COMP_OFF":
      return "violet";
    case "HOLIDAY":
      return "green";
    default:
      return "slate";
  }
}

export const SUGGESTION_KIND_LABELS: Record<string, string> = {
  unused_capacity: "Assigned to this process",
  cross_trained: "Cross-trained on this brand",
  weekly_off_swap: "Needs weekly-off swap",
};

export function prettyCode(code: string): string {
  return code
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
