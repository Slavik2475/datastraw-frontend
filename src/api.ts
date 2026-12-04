import type {
  AiEnvelope,
  Assignment,
  AutomationEvent,
  AutomationStatus,
  Brand,
  CompOff,
  Conflict,
  ConflictExplainerResponse,
  CoverageRule,
  DayStatus,
  Employee,
  EntriesResponse,
  EntryStatus,
  ExplainResponse,
  Holiday,
  Leave,
  LeaveImpactResponse,
  MonthlyReportResponse,
  OperatingCalendar,
  Pod,
  Process,
  Roster,
  RosterEntry,
  Shift,
  Suggestion,
  UnavailabilitySummary,
  ValidationResponse,
  WeeklyOffRule,
} from "./types";

const rawBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE = (rawBase && rawBase.trim()) || "/api";
const base = API_BASE.replace(/\/+$/, "");

type Params = Record<string, string | number | boolean | undefined | null>;

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(status: number, payload: unknown, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

function withQuery(path: string, params?: Params): string {
  if (!params) return path;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }
  const serialized = query.toString();
  return serialized ? `${path}?${serialized}` : path;
}

function messageFromPayload(status: number, payload: unknown): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    const entry = Object.entries(record)[0];
    if (entry) {
      const [field, value] = entry;
      const text = Array.isArray(value) ? value.join(", ") : String(value);
      return `${field}: ${text}`;
    }
  }
  if (typeof payload === "string" && payload) return payload;
  return `Request failed (${status})`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      0,
      null,
      "Cannot reach the roster API. The host may be waking up — try again in a moment.",
    );
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload,
      messageFromPayload(response.status, payload),
    );
  }
  return payload as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return String(error);
}

export function errorReasons(error: unknown): string[] {
  if (error instanceof ApiError && error.payload && typeof error.payload === "object") {
    const reasons = (error.payload as Record<string, unknown>).reasons;
    if (Array.isArray(reasons)) return reasons.map(String);
  }
  return [];
}

export const api = {
  health: () => request<{ status: string }>("/health/"),

  create: <T = Record<string, unknown>>(
    resource: string,
    body: Record<string, unknown>,
  ) =>
    request<T>(`/${resource.replace(/^\/+|\/+$/g, "")}/`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  rosters: () => request<Roster[]>("/rosters/"),
  roster: (id: number) => request<Roster>(`/rosters/${id}/`),
  generateRoster: (body: {
    year: number;
    month: number;
    discard_overrides?: boolean;
  }) =>
    request<Roster>("/rosters/generate/", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  entries: (rosterId: number, view = "company", viewId?: number | string) =>
    request<RosterEntry[]>(
      withQuery(`/rosters/${rosterId}/entries/`, { view, id: viewId }),
    ),

  updateEntry: (
    rosterId: number,
    entryId: number,
    body: {
      status?: EntryStatus;
      process?: number | null;
      brand?: number | null;
      note?: string;
      force?: boolean;
    },
  ) =>
    request<EntriesResponse>(`/rosters/${rosterId}/entries/${entryId}/`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  validate: (rosterId: number) =>
    request<ValidationResponse>(`/rosters/${rosterId}/validate/`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  conflicts: (
    rosterId: number,
    params?: { severity?: string; resolved?: boolean },
  ) =>
    request<Conflict[]>(
      withQuery(`/rosters/${rosterId}/conflicts/`, {
        severity: params?.severity,
        resolved:
          params?.resolved === undefined ? undefined : String(params.resolved),
      }),
    ),

  explainConflict: (rosterId: number, conflictId: number) =>
    request<ExplainResponse>(
      `/rosters/${rosterId}/conflicts/${conflictId}/explain/`,
      { method: "POST", body: JSON.stringify({}) },
    ),

  // The three n8n endpoints answer HTTP 200 even when the workflow is down;
  // callers must check `available` on the envelope, not the status code.
  conflictExplainer: (rosterId: number) =>
    request<AiEnvelope<ConflictExplainerResponse>>(
      `/rosters/${rosterId}/conflict-explainer/`,
      { method: "POST", body: JSON.stringify({}) },
    ),

  monthlyReport: (rosterId: number) =>
    request<AiEnvelope<MonthlyReportResponse>>(
      `/rosters/${rosterId}/monthly-report/`,
      { method: "POST", body: JSON.stringify({}) },
    ),

  leaveImpact: (leaveId: number, body: { reason?: string; type?: string } = {}) =>
    request<AiEnvelope<LeaveImpactResponse>>(`/leaves/${leaveId}/impact-analysis/`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  publish: (rosterId: number) =>
    request<Roster>(`/rosters/${rosterId}/publish/`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  exportUrl: (rosterId: number) =>
    `${base}/rosters/${rosterId}/export/?format=csv`,

  suggestions: (rosterId: number, date: string, process: number) =>
    request<Suggestion[]>(
      withQuery(`/rosters/${rosterId}/suggestions/`, { date, process }),
    ),

  applyResolution: (
    rosterId: number,
    body: {
      date: string;
      process: number;
      employee: number;
      note?: string;
      force?: boolean;
    },
  ) =>
    request<EntriesResponse>(`/rosters/${rosterId}/apply-resolution/`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  markUnavailable: (
    employeeId: number,
    body: {
      start_date: string;
      end_date?: string;
      status?: "UNAVAILABLE" | "BLOCKED";
      note?: string;
    },
  ) =>
    request<UnavailabilitySummary>(`/employees/${employeeId}/unavailability/`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  automationStatus: () => request<AutomationStatus>("/automation/status/"),
  automationEvents: () => request<AutomationEvent[]>("/automation-events/"),

  listPods: () => request<Pod[]>("/pods/"),
  listEmployees: (params?: { active?: boolean; pod?: number }) =>
    request<Employee[]>(
      withQuery("/employees/", {
        active: params?.active === undefined ? undefined : String(params.active),
        pod: params?.pod,
      }),
    ),
  listCalendars: () => request<OperatingCalendar[]>("/calendars/"),
  listBrands: () => request<Brand[]>("/brands/"),
  listProcesses: (brand?: number) =>
    request<Process[]>(withQuery("/processes/", { brand })),
  listCoverageRules: () => request<CoverageRule[]>("/coverage-rules/"),
  listShifts: () => request<Shift[]>("/shifts/"),
  listAssignments: () => request<Assignment[]>("/assignments/"),
  listWeeklyOffRules: () => request<WeeklyOffRule[]>("/weekly-off-rules/"),
  listHolidays: () => request<Holiday[]>("/holidays/"),
  listLeaves: () => request<Leave[]>("/leaves/"),
  listCompOffs: () => request<CompOff[]>("/comp-offs/"),
  listDayStatuses: () => request<DayStatus[]>("/day-statuses/"),
};
