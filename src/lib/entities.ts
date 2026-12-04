import type { Brand, Employee, OperatingCalendar, Pod, Process } from "../types";
import { todayISO } from "./dates";
import { WEEKDAY_NAMES } from "./labels";

export interface Lookups {
  pods: Pod[];
  employees: Employee[];
  calendars: OperatingCalendar[];
  brands: Brand[];
  processes: Process[];
}

export type FieldKind =
  | "text"
  | "email"
  | "number"
  | "date"
  | "time"
  | "select"
  | "tristate"
  | "multiselect"
  | "boolean"
  | "textarea";

export interface FieldOption {
  value: string | number;
  label: string;
}

export type FormValues = Record<string, string | boolean | string[]>;

export interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  /** Select values are ids/weekday numbers and must be sent as numbers. */
  numeric?: boolean;
  /** Adds an empty "no value" option. */
  nullable?: boolean;
  options?: FieldOption[];
  optionsFor?: (values: FormValues) => FieldOption[];
  showIf?: (values: FormValues) => boolean;
  /** Clearing this field when the named field changes. */
  dependsOn?: string;
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: string | number | boolean | Array<string | number>;
  fullWidth?: boolean;
}

export interface EntityDef {
  key: string;
  label: string;
  singular: string;
  group: string;
  endpoint: string;
  description: string;
  fields: FieldDef[];
}

export function initialValues(entity: EntityDef): FormValues {
  const values: FormValues = {};
  for (const field of entity.fields) {
    if (field.kind === "boolean") {
      values[field.name] = Boolean(field.defaultValue ?? false);
    } else if (field.kind === "multiselect") {
      const raw = Array.isArray(field.defaultValue) ? field.defaultValue : [];
      values[field.name] = raw.map(String);
    } else {
      values[field.name] =
        field.defaultValue === undefined ? "" : String(field.defaultValue);
    }
  }
  return values;
}

export function buildEntities(lookups: Lookups): EntityDef[] {
  const podOptions: FieldOption[] = lookups.pods.map((pod) => ({
    value: pod.id,
    label: pod.name,
  }));
  const employeeOptions: FieldOption[] = lookups.employees.map((employee) => ({
    value: employee.id,
    label: employee.pod_name
      ? `${employee.name} · ${employee.pod_name}`
      : employee.name,
  }));
  const calendarOptions: FieldOption[] = lookups.calendars.map((calendar) => ({
    value: calendar.id,
    label: calendar.name,
  }));
  const brandOptions: FieldOption[] = lookups.brands.map((brand) => ({
    value: brand.id,
    label: brand.name,
  }));
  const processOptions: FieldOption[] = lookups.processes.map((process) => ({
    value: process.id,
    label: `${process.brand_name} · ${process.name}`,
  }));
  const weekdayOptions: FieldOption[] = WEEKDAY_NAMES.map((name, index) => ({
    value: index,
    label: name,
  }));

  const team: EntityDef[] = [
    {
      key: "pods",
      label: "Pods",
      singular: "pod",
      group: "Team",
      endpoint: "pods",
      description:
        "Team groups. Pods scope weekly-off rules and drive the pod view of the roster grid.",
      fields: [
        { name: "name", label: "Pod name", kind: "text", required: true, placeholder: "Pod Alpha" },
        {
          name: "lead_employee",
          label: "Pod lead",
          kind: "select",
          numeric: true,
          nullable: true,
          options: employeeOptions,
          hint: "Optional. The lead still takes roster shifts.",
        },
      ],
    },
    {
      key: "employees",
      label: "Employees",
      singular: "employee",
      group: "Team",
      endpoint: "employees",
      description:
        "People eligible for scheduling. Email is unique; the pod and limits are optional.",
      fields: [
        { name: "name", label: "Full name", kind: "text", required: true, placeholder: "Aisha Khan" },
        { name: "email", label: "Email", kind: "email", required: true, placeholder: "aisha@datastraw.com" },
        {
          name: "pod",
          label: "Pod",
          kind: "select",
          numeric: true,
          nullable: true,
          options: podOptions,
        },
        { name: "is_pod_lead", label: "Is a pod lead", kind: "boolean", defaultValue: false },
        { name: "active", label: "Active", kind: "boolean", defaultValue: true },
        {
          name: "max_weekly_offs",
          label: "Max weekly offs",
          kind: "number",
          min: 0,
          max: 7,
          defaultValue: 2,
        },
        {
          name: "max_working_days_per_week",
          label: "Max working days / week",
          kind: "number",
          min: 0,
          max: 7,
          defaultValue: 6,
        },
      ],
    },
  ];

  const brandsAndProcesses: EntityDef[] = [
    {
      key: "calendars",
      label: "Operating calendars",
      singular: "calendar",
      group: "Brands & processes",
      endpoint: "calendars",
      description:
        "Which days a brand may operate. Custom calendars work only on the weekdays you tick.",
      fields: [
        {
          name: "name",
          label: "Calendar name",
          kind: "text",
          required: true,
          placeholder: "Mon–Fri",
        },
        {
          name: "type",
          label: "Calendar type",
          kind: "select",
          required: true,
          defaultValue: "ALL_365",
          options: [
            { value: "ALL_365", label: "Open all 365 days" },
            { value: "NO_PUBLIC_HOLIDAYS", label: "Closed on public holidays" },
            { value: "NO_SUNDAYS_NO_HOLIDAYS", label: "Closed Sundays and holidays" },
            { value: "CUSTOM", label: "Custom weekday mask" },
          ],
        },
        {
          name: "weekday_mask",
          label: "Working weekdays",
          kind: "multiselect",
          numeric: true,
          options: weekdayOptions,
          defaultValue: [0, 1, 2, 3, 4],
          dependsOn: "type",
          showIf: (values) => values.type === "CUSTOM",
          hint: "Used only for a custom calendar. ISO numbering: Monday = 0.",
          fullWidth: true,
        },
      ],
    },
    {
      key: "brands",
      label: "Brands",
      singular: "brand",
      group: "Brands & processes",
      endpoint: "brands",
      description: "A brand requires an operating calendar; processes hang off it.",
      fields: [
        { name: "name", label: "Brand name", kind: "text", required: true, placeholder: "Acme Retail" },
        {
          name: "calendar",
          label: "Operating calendar",
          kind: "select",
          required: true,
          numeric: true,
          options: calendarOptions,
          hint: "Create a calendar first if the list is empty.",
        },
      ],
    },
    {
      key: "processes",
      label: "Processes",
      singular: "process",
      group: "Brands & processes",
      endpoint: "processes",
      description:
        "A process belongs to a brand and inherits its calendar unless you override it.",
      fields: [
        {
          name: "brand",
          label: "Brand",
          kind: "select",
          required: true,
          numeric: true,
          options: brandOptions,
        },
        { name: "name", label: "Process name", kind: "text", required: true, placeholder: "Customer support" },
        { name: "kind", label: "Category", kind: "text", placeholder: "CS, NDR, Sales" },
        {
          name: "calendar",
          label: "Calendar override",
          kind: "select",
          numeric: true,
          nullable: true,
          options: calendarOptions,
          hint: "Optional. Leave blank to use the brand calendar.",
        },
        {
          name: "default_min_staff",
          label: "Default minimum staff",
          kind: "number",
          min: 1,
          defaultValue: 1,
          hint: "Used when no coverage rule matches the date.",
        },
      ],
    },
    {
      key: "coverage-rules",
      label: "Coverage rules",
      singular: "coverage rule",
      group: "Brands & processes",
      endpoint: "coverage-rules",
      description:
        "Staffing requirement for a process. Blank weekday or holiday flag acts as a wildcard; the most specific rule wins.",
      fields: [
        {
          name: "process",
          label: "Process",
          kind: "select",
          required: true,
          numeric: true,
          options: processOptions,
        },
        {
          name: "weekday",
          label: "Weekday",
          kind: "select",
          numeric: true,
          nullable: true,
          options: weekdayOptions,
          placeholder: "Any weekday",
          hint: "Leave empty to apply to every weekday.",
        },
        {
          name: "is_public_holiday",
          label: "Holiday match",
          kind: "tristate",
          defaultValue: "any",
          hint: "“Any day” also matches public holidays.",
        },
        {
          name: "min_staff",
          label: "Minimum staff",
          kind: "number",
          required: true,
          min: 1,
          defaultValue: 1,
        },
      ],
    },
    {
      key: "shifts",
      label: "Shifts",
      singular: "shift",
      group: "Brands & processes",
      endpoint: "shifts",
      description: "Shift templates attached to a process. The scheduler picks the first matching shift.",
      fields: [
        {
          name: "process",
          label: "Process",
          kind: "select",
          required: true,
          numeric: true,
          options: processOptions,
        },
        {
          name: "name",
          label: "Shift name",
          kind: "text",
          required: true,
          defaultValue: "General 09:00-18:00",
          placeholder: "Morning 06:00-14:00",
        },
        { name: "start_time", label: "Start", kind: "time", required: true, defaultValue: "09:00" },
        { name: "end_time", label: "End", kind: "time", required: true, defaultValue: "18:00" },
      ],
    },
    {
      key: "assignments",
      label: "Assignments",
      singular: "assignment",
      group: "Brands & processes",
      endpoint: "assignments",
      description:
        "Connect a person to a brand/process for a date range. Assignments decide who is eligible for a slot.",
      fields: [
        {
          name: "employee",
          label: "Employee",
          kind: "select",
          required: true,
          numeric: true,
          options: employeeOptions,
        },
        {
          name: "brand",
          label: "Brand",
          kind: "select",
          required: true,
          numeric: true,
          options: brandOptions,
        },
        {
          name: "process",
          label: "Process",
          kind: "select",
          numeric: true,
          nullable: true,
          dependsOn: "brand",
          placeholder: "Any process on the brand",
          optionsFor: (values) =>
            lookups.processes
              .filter((process) => !values.brand || String(process.brand) === String(values.brand))
              .map((process) => ({ value: process.id, label: process.name })),
          hint: "Leave blank to cover every process on the brand.",
        },
        {
          name: "start_date",
          label: "Start date",
          kind: "date",
          required: true,
          defaultValue: todayISO(),
        },
        { name: "end_date", label: "End date", kind: "date", hint: "Optional. Blank means open-ended." },
        { name: "is_primary", label: "Primary assignment", kind: "boolean", defaultValue: true },
      ],
    },
  ];

  const scheduling: EntityDef[] = [
    {
      key: "weekly-off-rules",
      label: "Weekly off rules",
      singular: "weekly off rule",
      group: "Scheduling inputs",
      endpoint: "weekly-off-rules",
      description:
        "Default weekly off by scope. The most specific scope (employee → brand → pod → global) wins.",
      fields: [
        {
          name: "scope_type",
          label: "Scope",
          kind: "select",
          required: true,
          defaultValue: "GLOBAL",
          options: [
            { value: "GLOBAL", label: "Global" },
            { value: "POD", label: "Pod" },
            { value: "BRAND", label: "Brand" },
            { value: "EMPLOYEE", label: "Employee" },
          ],
        },
        {
          name: "scope_id",
          label: "Scope target",
          kind: "select",
          required: true,
          numeric: true,
          dependsOn: "scope_type",
          showIf: (values) => values.scope_type !== "GLOBAL",
          optionsFor: (values) => {
            if (values.scope_type === "POD") return podOptions;
            if (values.scope_type === "BRAND") return brandOptions;
            if (values.scope_type === "EMPLOYEE") return employeeOptions;
            return [];
          },
          hint: "The pod, brand or employee the rule applies to.",
        },
        {
          name: "weekday",
          label: "Weekly off day",
          kind: "select",
          required: true,
          numeric: true,
          options: weekdayOptions,
        },
      ],
    },
    {
      key: "holidays",
      label: "Holidays",
      singular: "holiday",
      group: "Scheduling inputs",
      endpoint: "holidays",
      description: "Public holidays. Leave brands empty for a global holiday.",
      fields: [
        { name: "date", label: "Date", kind: "date", required: true, defaultValue: todayISO() },
        { name: "name", label: "Holiday name", kind: "text", required: true, placeholder: "Independence Day" },
        {
          name: "brands",
          label: "Applies to brands",
          kind: "multiselect",
          numeric: true,
          options: brandOptions,
          hint: "Tick specific brands, or leave all unticked for a global holiday.",
          fullWidth: true,
        },
      ],
    },
    {
      key: "leaves",
      label: "Leaves",
      singular: "leave",
      group: "Scheduling inputs",
      endpoint: "leaves",
      description: "Planned or sick leave. Eligibility skips these dates automatically.",
      fields: [
        {
          name: "employee",
          label: "Employee",
          kind: "select",
          required: true,
          numeric: true,
          options: employeeOptions,
        },
        { name: "start_date", label: "From", kind: "date", required: true, defaultValue: todayISO() },
        { name: "end_date", label: "To", kind: "date", required: true, defaultValue: todayISO() },
        {
          name: "status",
          label: "Status",
          kind: "select",
          required: true,
          defaultValue: "PENDING",
          options: [
            { value: "PENDING", label: "Pending" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
          ],
        },
        {
          name: "type",
          label: "Leave type",
          kind: "select",
          required: true,
          defaultValue: "PLANNED",
          options: [
            { value: "PLANNED", label: "Planned" },
            { value: "SICK", label: "Sick" },
            { value: "OTHER", label: "Other" },
          ],
        },
      ],
    },
    {
      key: "comp-offs",
      label: "Comp offs",
      singular: "comp off",
      group: "Scheduling inputs",
      endpoint: "comp-offs",
      description: "Compensatory off days for an employee.",
      fields: [
        {
          name: "employee",
          label: "Employee",
          kind: "select",
          required: true,
          numeric: true,
          options: employeeOptions,
        },
        { name: "date", label: "Date", kind: "date", required: true, defaultValue: todayISO() },
        { name: "note", label: "Note", kind: "text", fullWidth: true, placeholder: "Worked the Sunday release" },
        { name: "approved", label: "Approved", kind: "boolean", defaultValue: false },
      ],
    },
    {
      key: "day-statuses",
      label: "Day statuses",
      singular: "day status",
      group: "Scheduling inputs",
      endpoint: "day-statuses",
      description:
        "Mark one day unavailable or blocked for an employee. One status per employee per date.",
      fields: [
        {
          name: "employee",
          label: "Employee",
          kind: "select",
          required: true,
          numeric: true,
          options: employeeOptions,
        },
        { name: "date", label: "Date", kind: "date", required: true, defaultValue: todayISO() },
        {
          name: "status",
          label: "Status",
          kind: "select",
          required: true,
          defaultValue: "UNAVAILABLE",
          options: [
            { value: "UNAVAILABLE", label: "Unavailable" },
            { value: "BLOCKED", label: "Blocked" },
          ],
        },
        { name: "note", label: "Note", kind: "text", fullWidth: true, placeholder: "Client onsite" },
      ],
    },
  ];

  return [...team, ...brandsAndProcesses, ...scheduling];
}
