import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import type {
  Brand,
  Conflict,
  Employee,
  Pod,
  Process,
  Roster,
  RosterEntry,
} from "../types";
import { formatDateTime, monthLabel } from "../lib/dates";
import { AnalysisPanel } from "../components/AnalysisPanel";
import { ConflictList } from "../components/ConflictList";
import { ReportPanel } from "../components/ReportPanel";
import { EntryDrawer } from "../components/EntryDrawer";
import { RosterGrid } from "../components/RosterGrid";
import {
  Badge,
  Card,
  ErrorAlert,
  Icon,
  Loading,
  Stat,
  rosterStatusTone,
} from "../components/ui";

type GroupView = "company" | "pod" | "brand" | "process" | "employee";

const GROUP_VIEWS: { value: GroupView; label: string }[] = [
  { value: "company", label: "Whole company" },
  { value: "pod", label: "By pod" },
  { value: "brand", label: "By brand" },
  { value: "process", label: "By process" },
  { value: "employee", label: "Single employee" },
];

export default function RosterPage() {
  const params = useParams();
  const rosterId = Number(params.rosterId);

  const [roster, setRoster] = useState<Roster | null>(null);
  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [pods, setPods] = useState<Pod[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [view, setView] = useState<GroupView>("company");
  const [viewId, setViewId] = useState("");
  const [tab, setTab] = useState<"schedule" | "conflicts" | "ai" | "report">("schedule");

  const [loading, setLoading] = useState(true);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<"validate" | "publish" | null>(null);
  const [selected, setSelected] = useState<RosterEntry | null>(null);

  useEffect(() => {
    if (!Number.isFinite(rosterId)) return;
    let alive = true;
    setLoading(true);
    Promise.all([
      api.roster(rosterId),
      api.conflicts(rosterId),
      api.listProcesses(),
      api.listPods(),
      api.listBrands(),
      api.listEmployees(),
    ])
      .then(([rosterData, conflictData, processData, podData, brandData, employeeData]) => {
        if (!alive) return;
        setRoster(rosterData);
        setConflicts(conflictData);
        setProcesses(processData);
        setPods(podData);
        setBrands(brandData);
        setEmployees(employeeData);
      })
      .catch((err) => {
        if (alive) setError(err);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [rosterId]);

  useEffect(() => {
    if (!Number.isFinite(rosterId)) return;
    let alive = true;
    setEntriesLoading(true);
    api
      .entries(rosterId, view, viewId || undefined)
      .then((data) => {
        if (alive) setEntries(data);
      })
      .catch((err) => {
        if (alive) setError(err);
      })
      .finally(() => {
        if (alive) setEntriesLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [rosterId, view, viewId]);

  const refresh = useCallback(async () => {
    const [rosterData, conflictData, entryData] = await Promise.all([
      api.roster(rosterId),
      api.conflicts(rosterId),
      api.entries(rosterId, view, viewId || undefined),
    ]);
    setRoster(rosterData);
    setConflicts(conflictData);
    setEntries(entryData);
  }, [rosterId, view, viewId]);

  async function validate() {
    setBusy("validate");
    setError(null);
    setNotice(null);
    try {
      const result = await api.validate(rosterId);
      await refresh();
      setNotice(
        `Validation finished · ${result.conflicts.length} conflicts, ${result.open_mandatory} mandatory open.`,
      );
      if (result.open_mandatory > 0) setTab("conflicts");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    setBusy("publish");
    setError(null);
    setNotice(null);
    try {
      const updated = await api.publish(rosterId);
      setRoster(updated);
      await refresh();
      setNotice("Roster published.");
    } catch (err) {
      setError(err);
      await refresh().catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  const idOptions = useMemo(() => {
    if (view === "pod") return pods.map((pod) => ({ value: String(pod.id), label: pod.name }));
    if (view === "brand")
      return brands.map((brand) => ({ value: String(brand.id), label: brand.name }));
    if (view === "process")
      return processes.map((process) => ({
        value: String(process.id),
        label: `${process.brand_name} — ${process.name}`,
      }));
    if (view === "employee")
      return employees.map((employee) => ({
        value: String(employee.id),
        label: employee.pod_name ? `${employee.name} (${employee.pod_name})` : employee.name,
      }));
    return [];
  }, [view, pods, brands, processes, employees]);

  if (loading) {
    return <Loading label="Loading roster…" />;
  }

  if (!roster) {
    return (
      <Card>
        <ErrorAlert error={error ?? new Error("Roster not found.")} />
        <Link className="btn" to="/">
          Back to overview
        </Link>
      </Card>
    );
  }

  const openConflicts = conflicts.filter((conflict) => !conflict.resolved);
  const mandatoryOpen = openConflicts.filter((conflict) => conflict.severity === "MANDATORY");
  const working = entries.filter((entry) => entry.status === "WORKING").length;
  const manual = entries.filter((entry) => entry.is_manual_override).length;

  return (
    <>
      <Link className="back-link" to="/">
        <Icon name="arrow-left" size={13} /> All rosters
      </Link>

      <div className="page-head">
        <div>
          <h1 className="title">
            {monthLabel(roster.year, roster.month)}
            <Badge tone={rosterStatusTone(roster.status)}>{roster.status.toLowerCase()}</Badge>
            <Badge tone="slate">v{roster.version}</Badge>
          </h1>
          <p className="subtitle">
            Generated {formatDateTime(roster.generated_at)} · roster #{roster.id}
          </p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={validate} disabled={busy !== null}>
            {busy === "validate" ? "Validating…" : "Validate"}
          </button>
          <a className="btn" href={api.exportUrl(roster.id)}>
            Export CSV
          </a>
          <button
            className="btn primary"
            onClick={publish}
            disabled={busy !== null || roster.status === "PUBLISHED"}
          >
            {roster.status === "PUBLISHED"
              ? "Published"
              : busy === "publish"
                ? "Publishing…"
                : "Publish"}
          </button>
        </div>
      </div>

      <div className="stats">
        <Stat label="Entries" value={roster.entry_count} hint="Rows in this version" />
        <Stat
          label="Working days"
          value={working}
          hint="In the current view"
        />
        <Stat
          label="Open conflicts"
          value={openConflicts.length}
          hint="All severities"
          tone={openConflicts.length > 0 ? "red" : "green"}
        />
        <Stat
          label="Mandatory open"
          value={mandatoryOpen.length}
          hint="Blocks publishing"
          tone={mandatoryOpen.length > 0 ? "red" : "green"}
        />
        <Stat label="Manual overrides" value={manual} hint="In the current view" />
      </div>

      {notice ? <div className="alert success">{notice}</div> : null}
      {error ? <ErrorAlert error={error} /> : null}
      {mandatoryOpen.length > 0 ? (
        <div className="alert info">
          <div>
            <strong>
              {mandatoryOpen.length} mandatory conflict{mandatoryOpen.length === 1 ? "" : "s"} still
              open.
            </strong>{" "}
            Publishing is blocked until they are resolved. Open the Conflicts tab to find cover.
          </div>
        </div>
      ) : null}

      <Card flush>
        <div className="tabs">
          <button
            className={`tab${tab === "schedule" ? " active" : ""}`}
            onClick={() => setTab("schedule")}
          >
            Schedule <span className="count">{entries.length}</span>
          </button>
          <button
            className={`tab${tab === "conflicts" ? " active" : ""}`}
            onClick={() => setTab("conflicts")}
          >
            Conflicts <span className="count">{openConflicts.length}</span>
          </button>
          <button
            className={`tab${tab === "ai" ? " active" : ""}`}
            onClick={() => setTab("ai")}
          >
            AI conflict review
          </button>
          <button
            className={`tab${tab === "report" ? " active" : ""}`}
            onClick={() => setTab("report")}
          >
            Monthly report
          </button>
        </div>

        {tab === "schedule" ? (
          <>
            <div className="conflict-toolbar">
              <span className="small muted">Group by</span>
              <select
                className="select"
                style={{ width: 170 }}
                value={view}
                onChange={(event) => {
                  setView(event.target.value as GroupView);
                  setViewId("");
                }}
              >
                {GROUP_VIEWS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              {view !== "company" ? (
                <select
                  className="select"
                  style={{ width: 240 }}
                  value={viewId}
                  onChange={(event) => setViewId(event.target.value)}
                >
                  <option value="">All</option>
                  {idOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : null}

              <span className="spacer" />
              <span className="small muted">
                {entriesLoading ? "Loading entries…" : "Click a cell to edit or reassign"}
              </span>
            </div>

            {entriesLoading && entries.length === 0 ? (
              <Loading label="Loading schedule…" />
            ) : (
              <RosterGrid
                year={roster.year}
                month={roster.month}
                entries={entries}
                onSelect={setSelected}
              />
            )}
          </>
        ) : tab === "conflicts" ? (
          <ConflictList rosterId={roster.id} conflicts={conflicts} onChanged={refresh} />
        ) : tab === "ai" ? (
          <AnalysisPanel rosterId={roster.id} />
        ) : (
          <ReportPanel rosterId={roster.id} />
        )}
      </Card>

      {selected ? (
        <EntryDrawer
          key={selected.id}
          rosterId={roster.id}
          entry={selected}
          processes={processes}
          onClose={() => setSelected(null)}
          onSaved={(message) => {
            setNotice(message);
            refresh().catch((err) => setError(err));
          }}
        />
      ) : null}

    </>
  );
}
