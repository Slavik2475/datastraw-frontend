import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { WEEKDAY_NAMES } from "../lib/labels";
import type {
  Assignment,
  Brand,
  CoverageRule,
  Holiday,
  Leave,
  OperatingCalendar,
  Process,
  Shift,
} from "../types";
import { formatDate, formatTime } from "../lib/dates";
import { Badge, Card, Empty, ErrorAlert, Loading } from "../components/ui";

type TabKey =
  | "brands"
  | "processes"
  | "calendars"
  | "coverage"
  | "shifts"
  | "holidays"
  | "leaves"
  | "assignments";

const TABS: { key: TabKey; label: string }[] = [
  { key: "brands", label: "Brands" },
  { key: "processes", label: "Processes" },
  { key: "calendars", label: "Calendars" },
  { key: "coverage", label: "Coverage rules" },
  { key: "shifts", label: "Shifts" },
  { key: "holidays", label: "Holidays" },
  { key: "leaves", label: "Leaves" },
  { key: "assignments", label: "Assignments" },
];

function DataTable({
  columns,
  rows,
  empty,
}: {
  columns: string[];
  rows: ReactNode[][];
  empty: string;
}) {
  if (rows.length === 0) return <Empty title={empty} />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MasterDataPage() {
  const [tab, setTab] = useState<TabKey>("brands");
  const [brands, setBrands] = useState<Brand[]>([]);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [calendars, setCalendars] = useState<OperatingCalendar[]>([]);
  const [coverage, setCoverage] = useState<CoverageRule[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        brandData,
        processData,
        calendarData,
        coverageData,
        shiftData,
        holidayData,
        leaveData,
        assignmentData,
      ] = await Promise.all([
        api.listBrands(),
        api.listProcesses(),
        api.listCalendars(),
        api.listCoverageRules(),
        api.listShifts(),
        api.listHolidays(),
        api.listLeaves(),
        api.listAssignments(),
      ]);
      setBrands(brandData);
      setProcesses(processData);
      setCalendars(calendarData);
      setCoverage(coverageData);
      setShifts(shiftData);
      setHolidays(holidayData);
      setLeaves(leaveData);
      setAssignments(assignmentData);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const processNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const process of processes) map.set(process.id, `${process.brand_name} · ${process.name}`);
    return map;
  }, [processes]);

  const calendarNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const calendar of calendars) map.set(calendar.id, calendar.name);
    return map;
  }, [calendars]);

  const counts: Record<TabKey, number> = {
    brands: brands.length,
    processes: processes.length,
    calendars: calendars.length,
    coverage: coverage.length,
    shifts: shifts.length,
    holidays: holidays.length,
    leaves: leaves.length,
    assignments: assignments.length,
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="title">Master data</h1>
          <p className="subtitle">
            Source configuration the scheduler reads: brands, processes, operating calendars,
            coverage rules and assignments.
          </p>
        </div>
        <div className="head-actions">
          <Link className="btn primary" to="/add">
            Add data
          </Link>
          <button className="btn" onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      {error ? <ErrorAlert error={error} /> : null}

      <Card flush>
        <div className="tabs">
          {TABS.map((item) => (
            <button
              key={item.key}
              className={`tab${tab === item.key ? " active" : ""}`}
              onClick={() => setTab(item.key)}
            >
              {item.label} <span className="count">{counts[item.key]}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <Loading label="Loading master data…" />
        ) : tab === "brands" ? (
          <DataTable
            columns={["Brand", "Operating calendar"]}
            empty="No brands configured"
            rows={brands.map((brand) => [
              <strong>{brand.name}</strong>,
              brand.calendar_name ??
                (brand.calendar ? calendarNames.get(brand.calendar) : null) ?? (
                  <span className="muted">—</span>
                ),
            ])}
          />
        ) : tab === "processes" ? (
          <DataTable
            columns={["Brand", "Process", "Kind", "Min staff", "Calendar"]}
            empty="No processes configured"
            rows={processes.map((process) => [
              process.brand_name,
              <strong>{process.name}</strong>,
              <Badge tone="slate">{process.kind}</Badge>,
              process.default_min_staff,
              process.calendar ? calendarNames.get(process.calendar) ?? `#${process.calendar}` : "—",
            ])}
          />
        ) : tab === "calendars" ? (
          <DataTable
            columns={["Calendar", "Type", "Weekday mask"]}
            empty="No operating calendars"
            rows={calendars.map((calendar) => [
              <strong>{calendar.name}</strong>,
              calendar.type,
              <span className="mono">
                {calendar.weekday_mask.length > 0
                  ? calendar.weekday_mask
                      .map((day) => WEEKDAY_NAMES[day]?.slice(0, 3) ?? String(day))
                      .join(", ")
                  : "—"}
              </span>,
            ])}
          />
        ) : tab === "coverage" ? (
          <DataTable
            columns={["Process", "Weekday", "Public holiday", "Min staff"]}
            empty="No coverage rules"
            rows={coverage.map((rule) => [
              processNames.get(rule.process) ?? `#${rule.process}`,
              <span className="mono">day {rule.weekday}</span>,
              rule.is_public_holiday ? <Badge tone="amber">Holiday</Badge> : "Regular",
              rule.min_staff,
            ])}
          />
        ) : tab === "shifts" ? (
          <DataTable
            columns={["Process", "Shift", "Start", "End"]}
            empty="No shifts"
            rows={shifts.map((shift) => [
              processNames.get(shift.process) ?? `#${shift.process}`,
              <strong>{shift.name}</strong>,
              <span className="mono">{formatTime(shift.start_time)}</span>,
              <span className="mono">{formatTime(shift.end_time)}</span>,
            ])}
          />
        ) : tab === "holidays" ? (
          <DataTable
            columns={["Date", "Holiday", "Brands"]}
            empty="No public holidays"
            rows={holidays.map((holiday) => [
              formatDate(holiday.date),
              <strong>{holiday.name}</strong>,
              holiday.brands.length === 0 ? (
                <span className="muted">All brands</span>
              ) : (
                <Badge tone="slate">{holiday.brands.length} brands</Badge>
              ),
            ])}
          />
        ) : tab === "leaves" ? (
          <DataTable
            columns={["Employee", "From", "To", "Type", "Status"]}
            empty="No leave recorded"
            rows={leaves.map((leave) => [
              leave.employee_name,
              formatDate(leave.start_date),
              formatDate(leave.end_date),
              leave.type,
              <Badge
                tone={
                  leave.status === "APPROVED"
                    ? "green"
                    : leave.status === "PENDING"
                      ? "amber"
                      : "slate"
                }
              >
                {leave.status.toLowerCase()}
              </Badge>,
            ])}
          />
        ) : (
          <DataTable
            columns={["Employee", "Brand", "Process", "From", "To", "Primary"]}
            empty="No assignments"
            rows={assignments.map((assignment) => [
              <strong>{assignment.employee_name}</strong>,
              assignment.brand_name ?? "—",
              assignment.process_name ?? "—",
              assignment.start_date ? formatDate(assignment.start_date) : <span className="muted">open</span>,
              assignment.end_date ? formatDate(assignment.end_date) : <span className="muted">open</span>,
              assignment.is_primary ? <Badge tone="indigo">Primary</Badge> : <span className="muted">—</span>,
            ])}
          />
        )}
      </Card>

      <p className="field-hint" style={{ marginTop: 12 }}>
        This screen is read-only. Use <strong>Add data</strong> to create records; edit or delete
        from Django admin.
      </p>
    </>
  );
}
