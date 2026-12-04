import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api";
import type { Employee, Roster } from "../types";
import { MONTH_NAMES, formatDateTime } from "../lib/dates";
import {
  ApiErrorNote,
  Badge,
  Card,
  Empty,
  ErrorAlert,
  Field,
  Loading,
  Stat,
  rosterStatusTone,
} from "../components/ui";

export default function OverviewPage() {
  const navigate = useNavigate();
  const [rosters, setRosters] = useState<Roster[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [health, setHealth] = useState<"checking" | "ok" | "down">("checking");

  const [year, setYear] = useState(2025);
  const [month, setMonth] = useState(6);
  const [discard, setDiscard] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<unknown>(null);
  const initialized = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rosterData, employeeData] = await Promise.all([
        api.rosters(),
        api.listEmployees({ active: true }),
      ]);
      setRosters(rosterData);
      setEmployees(employeeData);
      if (!initialized.current && rosterData.length > 0) {
        setYear(rosterData[0].year);
        setMonth(rosterData[0].month);
        initialized.current = true;
      }
      setHealth("ok");
    } catch (err) {
      setError(err);
      setHealth("down");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .health()
      .then(() => setHealth("ok"))
      .catch(() => setHealth("down"));
  }, []);

  async function generate(event: FormEvent) {
    event.preventDefault();
    setGenerating(true);
    setGenerateError(null);
    try {
      const roster = await api.generateRoster({
        year: Number(year),
        month: Number(month),
        discard_overrides: discard,
      });
      navigate(`/rosters/${roster.id}`);
    } catch (err) {
      setGenerateError(err);
    } finally {
      setGenerating(false);
    }
  }

  const published = rosters.filter((roster) => roster.status === "PUBLISHED").length;
  const openConflicts = rosters.reduce((total, roster) => total + roster.open_conflicts, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="title">Roster workspace</h1>
          <p className="subtitle">
            Generate monthly plans, resolve coverage conflicts and publish the schedule.
          </p>
        </div>
        <div className="head-actions">
          <Badge tone={health === "ok" ? "green" : health === "down" ? "red" : "slate"}>
            {health === "ok"
              ? "Backend online"
              : health === "down"
                ? "Backend unreachable"
                : "Checking backend…"}
          </Badge>
          <button className="btn" onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      <div className="stats">
        <Stat label="Roster versions" value={loading ? "—" : rosters.length} hint="One per generation run" />
        <Stat label="Published" value={loading ? "—" : published} hint="Visible to the operation" />
        <Stat
          label="Open conflicts"
          value={loading ? "—" : openConflicts}
          hint="Across all versions"
          tone={openConflicts > 0 ? "red" : "green"}
        />
        <Stat label="Active team" value={loading ? "—" : employees.length} hint="Employees in pods" />
      </div>

      {error ? (
        <div style={{ marginBottom: 18 }}>
          <ErrorAlert error={error} />
          <ApiErrorNote onRetry={load} />
        </div>
      ) : null}

      <div className="grid-2">
        <Card
          title="Roster versions"
          subtitle="Open a version to browse the schedule and its conflicts."
          actions={
            <button className="btn" onClick={load} disabled={loading}>
              Reload
            </button>
          }
          flush
        >
          {loading ? (
            <Loading label="Loading rosters…" />
          ) : rosters.length === 0 ? (
            <Empty title="No roster generated yet">
              Pick a month on the right and generate the first plan.
            </Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Status</th>
                    <th className="num">Version</th>
                    <th className="num">Entries</th>
                    <th className="num">Open</th>
                    <th>Generated</th>
                  </tr>
                </thead>
                <tbody>
                  {rosters.map((roster) => (
                    <tr key={roster.id}>
                      <td>
                        <Link className="row-link" to={`/rosters/${roster.id}`}>
                          {MONTH_NAMES[roster.month - 1]} {roster.year}
                        </Link>
                      </td>
                      <td>
                        <Badge tone={rosterStatusTone(roster.status)}>
                          {roster.status.toLowerCase()}
                        </Badge>
                      </td>
                      <td className="num">v{roster.version}</td>
                      <td className="num">{roster.entry_count}</td>
                      <td className="num">
                        {roster.open_conflicts > 0 ? (
                          <Badge tone="red">{roster.open_conflicts}</Badge>
                        ) : (
                          <Badge tone="green">0</Badge>
                        )}
                      </td>
                      <td className="muted small nowrap">
                        {formatDateTime(roster.generated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="Generate a roster"
          subtitle="Runs the deterministic allocator, then validates every day."
        >
          <form onSubmit={generate}>
            <div className="form-row">
              <Field label="Year">
                <input
                  className="input"
                  type="number"
                  min={2020}
                  max={2100}
                  value={year}
                  onChange={(event) => setYear(Number(event.target.value))}
                  required
                />
              </Field>
              <Field label="Month">
                <select
                  className="select"
                  value={month}
                  onChange={(event) => setMonth(Number(event.target.value))}
                >
                  {MONTH_NAMES.map((name, index) => (
                    <option key={name} value={index + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <label className="check" style={{ margin: "2px 0 14px" }}>
              <input
                type="checkbox"
                checked={discard}
                onChange={(event) => setDiscard(event.target.checked)}
              />
              Discard manual overrides when regenerating
            </label>

            <ErrorAlert error={generateError} />

            <button className="btn primary block" type="submit" disabled={generating}>
              {generating ? "Generating & validating…" : "Generate roster"}
            </button>
            <p className="field-hint" style={{ marginTop: 8 }}>
              Generation covers the whole month for every active employee, so it can take a
              few seconds on the hosted backend.
            </p>
          </form>

          {generateError ? <ApiErrorNote onRetry={() => setGenerateError(null)} /> : null}
        </Card>
      </div>

      <Card
        className="section-gap"
        title="How this workspace maps to the API"
        subtitle="Every screen is driven by the Django REST endpoints in the backend project."
      >
        <div className="kv">
          <div className="kv-item">
            <dt>Generate</dt>
            <dd className="mono">POST /api/rosters/generate/</dd>
          </div>
          <div className="kv-item">
            <dt>Schedule</dt>
            <dd className="mono">GET /api/rosters/:id/entries/</dd>
          </div>
          <div className="kv-item">
            <dt>Edit</dt>
            <dd className="mono">PATCH /api/rosters/:id/entries/:entry_id/</dd>
          </div>
          <div className="kv-item">
            <dt>Conflicts</dt>
            <dd className="mono">GET /api/rosters/:id/conflicts/</dd>
          </div>
          <div className="kv-item">
            <dt>Publish</dt>
            <dd className="mono">POST /api/rosters/:id/publish/</dd>
          </div>
          <div className="kv-item">
            <dt>Export</dt>
            <dd className="mono">GET /api/rosters/:id/export/?format=csv</dd>
          </div>
        </div>
        <p className="field-hint" style={{ marginTop: 12 }}>
          The backend authenticates no one (DRF is open), so this console has no sign-in
          screen. {error ? errorMessage(error) : ""}
        </p>
      </Card>
    </>
  );
}
