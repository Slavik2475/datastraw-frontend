import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Employee, Leave, Pod, Roster, UnavailabilitySummary } from "../types";
import { formatDate, parseISODate, todayISO } from "../lib/dates";
import { LeaveImpactPanel } from "../components/LeaveImpactPanel";
import {
  Badge,
  Card,
  Empty,
  ErrorAlert,
  Field,
  Loading,
  Stat,
} from "../components/ui";

export default function TeamPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [pods, setPods] = useState<Pod[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [rosters, setRosters] = useState<Roster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [search, setSearch] = useState("");
  const [podFilter, setPodFilter] = useState("");
  const [activeOnly, setActiveOnly] = useState(true);

  const [employeeId, setEmployeeId] = useState("");
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<"UNAVAILABLE" | "BLOCKED">("UNAVAILABLE");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<unknown>(null);
  const [summary, setSummary] = useState<UnavailabilitySummary | null>(null);
  const [impactLeave, setImpactLeave] = useState<Leave | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [employeeData, podData, leaveData, rosterData] = await Promise.all([
        api.listEmployees(),
        api.listPods(),
        api.listLeaves(),
        api.rosters(),
      ]);
      setEmployees(employeeData);
      setPods(podData);
      setLeaves(leaveData);
      setRosters(rosterData);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const podNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const pod of pods) map.set(pod.id, pod.name);
    return map;
  }, [pods]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return employees
      .filter((employee) => (activeOnly ? employee.active : true))
      .filter((employee) => (podFilter ? String(employee.pod) === podFilter : true))
      .filter(
        (employee) =>
          !needle ||
          employee.name.toLowerCase().includes(needle) ||
          employee.email.toLowerCase().includes(needle),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, activeOnly, podFilter, search]);

  const activeCount = employees.filter((employee) => employee.active).length;
  const leads = employees.filter((employee) => employee.is_pod_lead).length;

  function rosterForDate(date: string): Roster | undefined {
    const parsed = parseISODate(date);
    return rosters.find(
      (roster) => roster.year === parsed.getFullYear() && roster.month === parsed.getMonth() + 1,
    );
  }

  async function submitUnavailability(event: FormEvent) {
    event.preventDefault();
    if (!employeeId) {
      setFormError(new Error("Select an employee first."));
      return;
    }
    setSubmitting(true);
    setFormError(null);
    setSummary(null);
    try {
      const result = await api.markUnavailable(Number(employeeId), {
        start_date: startDate,
        end_date: endDate || startDate,
        status,
        note,
      });
      setSummary(result);
      setNote("");
    } catch (err) {
      setFormError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="title">Team</h1>
          <p className="subtitle">
            Employee master data plus the post-generation unavailability flow.
          </p>
        </div>
        <div className="head-actions">
          <Link className="btn primary" to="/add">
            Add employee
          </Link>
          <button className="btn" onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      <div className="stats">
        <Stat label="Employees" value={loading ? "—" : employees.length} hint="All records" />
        <Stat label="Active" value={loading ? "—" : activeCount} hint="Eligible for rosters" />
        <Stat label="Pod leads" value={loading ? "—" : leads} hint="Across all pods" />
        <Stat label="Pods" value={loading ? "—" : pods.length} hint="Operating groups" />
      </div>

      {error ? <ErrorAlert error={error} /> : null}

      <div className="grid-2">
        <Card title="Directory" subtitle="Live from /api/employees/." flush>
          <div className="conflict-toolbar">
            <input
              className="input"
              style={{ maxWidth: 210 }}
              placeholder="Search name or email…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              className="select"
              style={{ maxWidth: 150 }}
              value={podFilter}
              onChange={(event) => setPodFilter(event.target.value)}
            >
              <option value="">All pods</option>
              {pods.map((pod) => (
                <option key={pod.id} value={pod.id}>
                  {pod.name}
                </option>
              ))}
            </select>
            <label className="check">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(event) => setActiveOnly(event.target.checked)}
              />
              Active only
            </label>
          </div>

          {loading ? (
            <Loading label="Loading team…" />
          ) : filtered.length === 0 ? (
            <Empty title="No employees match">Adjust the filters to see the team.</Empty>
          ) : (
            <div className="table-wrap" style={{ maxHeight: 520 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Pod</th>
                    <th>Email</th>
                    <th className="num">Offs / wk</th>
                    <th className="num">Days / wk</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((employee) => (
                    <tr key={employee.id}>
                      <td>
                        {employee.name}{" "}
                        {employee.is_pod_lead ? <Badge tone="indigo">Lead</Badge> : null}
                        {!employee.active ? <Badge tone="slate">Inactive</Badge> : null}
                      </td>
                      <td className="muted">
                        {employee.pod_name ?? podNames.get(employee.pod ?? -1) ?? "—"}
                      </td>
                      <td className="muted small">{employee.email}</td>
                      <td className="num">{employee.max_weekly_offs}</td>
                      <td className="num">{employee.max_working_days_per_week}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="Mark unavailable"
          subtitle="Removes affected working entries, revalidates those days and reports coverage gaps."
        >
          <form onSubmit={submitUnavailability}>
            <Field label="Employee">
              <select
                className="select"
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
              >
                <option value="">Select an employee…</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}
                    {employee.pod_name ? ` · ${employee.pod_name}` : ""}
                  </option>
                ))}
              </select>
            </Field>

            <div className="form-row">
              <Field label="From">
                <input
                  className="input"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  required
                />
              </Field>
              <Field label="To (optional)">
                <input
                  className="input"
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                />
              </Field>
            </div>

            <Field label="Day status">
              <select
                className="select"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as "UNAVAILABLE" | "BLOCKED")
                }
              >
                <option value="UNAVAILABLE">Unavailable</option>
                <option value="BLOCKED">Blocked</option>
              </select>
            </Field>

            <Field label="Note">
              <input
                className="input"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Sick leave, client visit…"
              />
            </Field>

            <ErrorAlert error={formError} />

            <button className="btn primary block" type="submit" disabled={submitting}>
              {submitting ? "Applying…" : "Record unavailability"}
            </button>
            <p className="field-hint" style={{ marginTop: 8 }}>
              Only rosters that exist for those dates are touched; gaps become conflicts you
              can resolve from the roster page.
            </p>
          </form>
        </Card>
      </div>

      {summary ? (
        <Card
          className="section-gap"
          title="Unavailability recorded"
          subtitle="The backend removed the working entries and revalidated the affected days."
        >
          <div className="kv" style={{ marginBottom: 14 }}>
            <div className="kv-item">
              <dt>Day statuses written</dt>
              <dd>{summary.statuses.length}</dd>
            </div>
            <div className="kv-item">
              <dt>Working entries removed</dt>
              <dd>{summary.removed_entries.length}</dd>
            </div>
            <div className="kv-item">
              <dt>Coverage gaps flagged</dt>
              <dd>{summary.gaps.length}</dd>
            </div>
          </div>

          {summary.removed_entries.length > 0 ? (
            <div className="table-wrap" style={{ marginBottom: 12 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Removed entry</th>
                    <th>Date</th>
                    <th>Roster</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.removed_entries.map((entry) => {
                    const roster = rosterForDate(entry.date);
                    return (
                      <tr key={entry.id}>
                        <td className="muted">#{entry.id}</td>
                        <td>{formatDate(entry.date)}</td>
                        <td>
                          {roster ? (
                            <Link className="row-link" to={`/rosters/${roster.id}`}>
                              Open
                            </Link>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          {summary.gaps.length > 0 ? (
            <div className="conflict-list" style={{ border: "1px solid var(--line)", borderRadius: 10 }}>
              {summary.gaps.map((gap) => {
                const roster = rosterForDate(gap.date);
                return (
                  <div className="conflict" key={gap.conflict_id}>
                    <div className="conflict-main">
                      <div className="conflict-title">
                        <Badge tone={gap.severity === "MANDATORY" ? "red" : "amber"}>
                          {gap.severity.toLowerCase()}
                        </Badge>
                        <span>{gap.code}</span>
                        <span className="muted small">{formatDate(gap.date)}</span>
                      </div>
                      <p className="conflict-msg">{gap.message}</p>
                    </div>
                    {roster ? (
                      <Link className="btn sm" to={`/rosters/${roster.id}`}>
                        Resolve
                      </Link>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="small muted">No coverage gaps were produced.</p>
          )}
        </Card>
      ) : null}

      <Card
        className="section-gap"
        title="Recorded leave"
        subtitle="Leaves drive eligibility during generation."
        flush
      >
        {loading ? (
          <Loading label="Loading leave…" />
        ) : leaves.length === 0 ? (
          <Empty title="No leave recorded" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {leaves.map((leave) => (
                  <tr key={leave.id}>
                    <td>{leave.employee_name}</td>
                    <td>{formatDate(leave.start_date)}</td>
                    <td>{formatDate(leave.end_date)}</td>
                    <td className="muted">{leave.type}</td>
                    <td>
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
                      </Badge>
                    </td>
                    <td className="nowrap">
                      <button
                        className="btn sm"
                        onClick={() =>
                          setImpactLeave((current) =>
                            current?.id === leave.id ? null : leave,
                          )
                        }
                      >
                        {impactLeave?.id === leave.id ? "Hide impact" : "AI impact"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {impactLeave ? (
        <LeaveImpactPanel
          key={impactLeave.id}
          leave={impactLeave}
          onClose={() => setImpactLeave(null)}
        />
      ) : null}
    </>
  );
}
