import { useMemo } from "react";
import type { RosterEntry } from "../types";
import { formatDate, isWeekend, isoDate, monthDates, todayISO, weekdayShort } from "../lib/dates";
import { STATUS_LABELS } from "../lib/labels";

export function RosterGrid({
  year,
  month,
  entries,
  onSelect,
}: {
  year: number;
  month: number;
  entries: RosterEntry[];
  onSelect: (entry: RosterEntry) => void;
}) {
  const dates = useMemo(() => monthDates(year, month), [year, month]);
  const today = todayISO();

  const byEmployee = useMemo(() => {
    const map = new Map<number, Map<string, RosterEntry>>();
    for (const entry of entries) {
      let days = map.get(entry.employee);
      if (!days) {
        days = new Map();
        map.set(entry.employee, days);
      }
      days.set(entry.date, entry);
    }
    return map;
  }, [entries]);

  const rows = useMemo(() => {
    const names = new Map<number, string>();
    for (const entry of entries) {
      if (!names.has(entry.employee)) names.set(entry.employee, entry.employee_name);
    }
    return [...names.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [entries]);

  if (rows.length === 0) {
    return (
      <div className="empty">
        <div className="empty-title">No entries in this view</div>
        Generate the roster or switch the filter to see assignments.
      </div>
    );
  }

  return (
    <>
      <div className="sched-wrap">
        <table className="sched">
          <thead>
            <tr>
              <th className="name">Team member</th>
              {dates.map((date) => {
                const key = isoDate(date);
                const classes = [
                  isWeekend(date) ? "weekend" : "",
                  key === today ? "today" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <th key={key} className={classes || undefined} title={formatDate(key)}>
                    {date.getDate()}
                    <span className="dow">{weekdayShort(date)}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(([employeeId, employeeName]) => {
              const days = byEmployee.get(employeeId);
              return (
                <tr key={employeeId}>
                  <td className="name">{employeeName}</td>
                  {dates.map((date) => {
                    const key = isoDate(date);
                    const entry = days?.get(key);
                    return (
                      <td className="daycell" key={key}>
                        {entry ? (
                          <button
                            type="button"
                            className={`cell ${entry.status.toLowerCase()}${
                              entry.is_manual_override ? " manual" : ""
                            }`}
                            onClick={() => onSelect(entry)}
                            title={`${employeeName} · ${formatDate(key)} · ${
                              entry.process_name ?? STATUS_LABELS[entry.status]
                            }${entry.note ? ` · ${entry.note}` : ""}`}
                          >
                            <span className="tag">
                              {entry.status === "WORKING"
                                ? entry.process_name ?? "Working"
                                : STATUS_LABELS[entry.status]}
                            </span>
                            <span className="sub">
                              {entry.status === "WORKING"
                                ? entry.shift_name ?? entry.brand_name ?? ""
                                : entry.brand_name ?? ""}
                            </span>
                          </button>
                        ) : (
                          <div className="cell" aria-hidden="true">
                            <span className="sub">—</span>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="legend">
        {(["WORKING", "WEEKLY_OFF", "LEAVE", "COMP_OFF", "HOLIDAY"] as const).map((status) => (
          <span className="legend-item" key={status}>
            <span className={`swatch ${status.toLowerCase()}`} />
            {STATUS_LABELS[status]}
          </span>
        ))}
        <span className="legend-item">
          <span className="swatch" style={{ background: "#fff", boxShadow: "inset 2px 0 0 #a5b4fc" }} />
          Manual override
        </span>
      </div>
    </>
  );
}
