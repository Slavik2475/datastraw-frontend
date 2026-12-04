export type RosterStatus = "DRAFT" | "GENERATED" | "PUBLISHED";

export interface Roster {
  id: number;
  year: number;
  month: number;
  version: number;
  status: RosterStatus;
  generated_at: string | null;
  label: string;
  entry_count: number;
  open_conflicts: number;
}

export type EntryStatus =
  | "WORKING"
  | "WEEKLY_OFF"
  | "LEAVE"
  | "COMP_OFF"
  | "HOLIDAY";

export interface RosterEntry {
  id: number;
  roster: number;
  employee: number;
  employee_name: string;
  date: string;
  brand: number | null;
  brand_name: string | null;
  process: number | null;
  process_name: string | null;
  shift: number | null;
  shift_name: string | null;
  status: EntryStatus;
  is_manual_override: boolean;
  note: string;
}

export type Severity = "MANDATORY" | "PREFERENCE" | "WARNING";

export interface Conflict {
  id: number;
  roster: number;
  date: string;
  brand: number | null;
  brand_name: string | null;
  process: number | null;
  process_name: string | null;
  employee: number | null;
  employee_name: string | null;
  severity: Severity;
  code: string;
  message: string;
  resolved: boolean;
  ai_explanation: string;
  created_at: string;
}

export interface Pod {
  id: number;
  name: string;
  lead_employee: number | null;
}

export interface Employee {
  id: number;
  name: string;
  email: string;
  pod: number | null;
  pod_name: string | null;
  is_pod_lead: boolean;
  active: boolean;
  max_weekly_offs: number;
  max_working_days_per_week: number;
}

export interface OperatingCalendar {
  id: number;
  name: string;
  type: string;
  weekday_mask: number[];
}

export interface Brand {
  id: number;
  name: string;
  calendar: number | null;
  calendar_name: string | null;
}

export interface Process {
  id: number;
  brand: number;
  brand_name: string;
  kind: string;
  name: string;
  calendar: number | null;
  default_min_staff: number;
}

export interface CoverageRule {
  id: number;
  process: number;
  weekday: number;
  is_public_holiday: boolean;
  min_staff: number;
}

export interface Shift {
  id: number;
  process: number;
  name: string;
  start_time: string;
  end_time: string;
}

export interface Assignment {
  id: number;
  employee: number;
  employee_name: string;
  brand: number | null;
  brand_name: string | null;
  process: number | null;
  process_name: string | null;
  start_date: string | null;
  end_date: string | null;
  is_primary: boolean;
}

export interface WeeklyOffRule {
  id: number;
  scope_type: string;
  scope_id: number;
  weekday: number;
}

export interface Holiday {
  id: number;
  date: string;
  name: string;
  brands: number[];
}

export interface Leave {
  id: number;
  employee: number;
  employee_name: string;
  start_date: string;
  end_date: string;
  status: string;
  type: string;
}

export interface CompOff {
  id: number;
  employee: number;
  employee_name: string;
  date: string;
  note: string;
  approved: boolean;
}

export interface DayStatus {
  id: number;
  employee: number;
  employee_name: string;
  date: string;
  status: string;
  note: string;
}

export interface Suggestion {
  employee: number;
  employee_name: string;
  kind: "unused_capacity" | "cross_trained" | "weekly_off_swap" | string;
  requires_weekly_off_swap: boolean;
  weekly_working_days: number;
}

export interface AutomationStatus {
  n8n_configured: boolean;
}

export interface AutomationEvent {
  id: number;
  kind: string;
  payload: unknown;
  target_url: string;
  status: string;
  attempts: number;
  last_error: string;
  response: string;
  created_at: string;
}

export interface EntriesResponse {
  entry: RosterEntry;
  conflicts: Conflict[];
}

export interface ValidationResponse {
  conflicts: Conflict[];
  open_mandatory: number;
}

export interface ExplainResponse {
  conflict: Conflict;
  available: boolean;
  explanation?: string;
  detail?: string;
}

// The roster-ai-analysis workflow returns one object per conflict code, with
// fields that vary by code (a leave conflict names an employee, a coverage gap
// reports required/assigned staff).
export interface AnalysisIssue {
  employee?: string;
  process?: string;
  date?: string;
  issue?: string;
  impact?: string;
  required_staff?: number;
  assigned_staff?: number;
  shortfall?: number;
  [key: string]: unknown;
}

export interface RosterAnalysis {
  summary?: string;
  conflict_analysis?: Record<string, AnalysisIssue>;
  recommendations?: Record<string, string[] | string>;
  priority?: string;
  [key: string]: unknown;
}

export interface AnalysisResponse {
  roster_id: number;
  month: number;
  year: number;
  available: boolean;
  event?: number;
  detail?: string;
  analysis?: RosterAnalysis;
}

export interface UnavailabilitySummary {
  employee: number;
  statuses: number[];
  removed_entries: {
    id: number;
    date: string;
    brand: number | null;
    process: number | null;
  }[];
  gaps: {
    conflict_id: number;
    date: string;
    brand: number | null;
    process: number | null;
    code: string;
    severity: Severity;
    message: string;
  }[];
}
