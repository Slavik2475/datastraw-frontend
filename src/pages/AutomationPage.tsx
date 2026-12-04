import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type {
  AutomationEvent,
  AutomationStatus,
  Leave,
  LeaveImpact,
  MonthlyReport,
  Roster,
  RosterAnalysis,
} from "../types";
import { formatDateWithYear, formatDateTime } from "../lib/dates";
import { AnalysisBody } from "../components/AnalysisPanel";
import { ImpactBody } from "../components/LeaveImpactPanel";
import { ReportBody } from "../components/ReportPanel";
import { Badge, Card, Empty, ErrorAlert, Field, Loading, Stat } from "../components/ui";

type WorkflowKey = "conflicts" | "report" | "leave";

const WORKFLOWS: { value: WorkflowKey; label: string; hint: string }[] = [
  {
    value: "conflicts",
    label: "Conflict explainer",
    hint: "Explains the roster's unresolved conflicts and proposes fixes.",
  },
  {
    value: "report",
    label: "Monthly operations report",
    hint: "Writes the month summary from the roster's stored entries.",
  },
  {
    value: "leave",
    label: "Leave impact assistant",
    hint: "Checks coverage on the affected days and names backups.",
  },
];

// The three AI endpoints answer HTTP 200 either way; `available` is the check.
type Envelope =
  | { available: true; event?: number; analysis?: unknown; report?: unknown }
  | { available: false; event?: number; detail?: string };

interface RunResult {
  key: WorkflowKey;
  envelope: Envelope;
}

function eventTone(status: string): "green" | "red" | "amber" | "slate" {
  const value = status.toLowerCase();
  if (value === "sent" || value === "success" || value === "delivered") return "green";
  if (value === "failed" || value === "error") return "red";
  if (value === "pending" || value === "retrying" || value === "queued") return "amber";
  return "slate";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed.startsWith("{")) return null;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return asRecord(parsed);
    } catch {
      return null;
    }
  }
  return null;
}

function truncate(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
}

/** First readable sentence of a stored workflow reply, for the collapsed row. */
function outputPreview(event: AutomationEvent): string | null {
  const response = asRecord(event.response);
  if (!response) return null;
  const analysis = asRecord(response.analysis);
  const report = asRecord(response.report);
  const summary = analysis?.summary ?? report?.executive_summary;
  return typeof summary === "string" && summary.trim() ? truncate(summary.trim(), 200) : null;
}

/** Renders a stored workflow reply with the same bodies the live panels use. */
function EventOutput({ event }: { event: AutomationEvent }) {
  const response = asRecord(event.response);
  const analysis = asRecord(response?.analysis);
  const report = asRecord(response?.report);

  if (analysis) {
    return event.kind.includes("leave") ? (
      <ImpactBody analysis={analysis as LeaveImpact} />
    ) : (
      <AnalysisBody analysis={analysis as RosterAnalysis} />
    );
  }

  if (report) return <ReportBody report={report as MonthlyReport} />;

  if (response && Object.keys(response).length > 0) {
    return (
      <div className="event-raw">
        <div className="analysis-label">Raw reply</div>
        <pre className="payload">{JSON.stringify(response, null, 2)}</pre>
      </div>
    );
  }

  return (
    <p className="small muted" style={{ padding: "14px 18px" }}>
      The workflow returned no body on this event.
      {event.last_error ? ` ${event.last_error}` : ""}
    </p>
  );
}

export default function AutomationPage() {
  const [status, setStatus] = useState<AutomationStatus | null>(null);
  const [events, setEvents] = useState<AutomationEvent[]>([]);
  const [rosters, setRosters] = useState<Roster[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [workflow, setWorkflow] = useState<WorkflowKey>("conflicts");
  const [rosterId, setRosterId] = useState("");
  const [leaveId, setLeaveId] = useState("");
  const [reason, setReason] = useState("");
  const [leaveType, setLeaveType] = useState("PLANNED");

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [runError, setRunError] = useState<unknown>(null);
  const [openEvent, setOpenEvent] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusData, eventData, rosterData, leaveData] = await Promise.all([
        api.automationStatus(),
        api.automationEvents(),
        api.rosters(),
        api.listLeaves(),
      ]);
      setStatus(statusData);
      setEvents(eventData);
      setRosters(rosterData);
      setLeaves(leaveData);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!rosterId && rosters.length > 0) setRosterId(String(rosters[0].id));
  }, [rosters, rosterId]);

  useEffect(() => {
    if (!leaveId && leaves.length > 0) setLeaveId(String(leaves[0].id));
  }, [leaves, leaveId]);

  const failed = events.filter((event) =>
    ["failed", "error"].includes(event.status.toLowerCase()),
  ).length;
  const latest = events[0];

  const selectedWorkflow = WORKFLOWS.find((item) => item.value === workflow) ?? WORKFLOWS[0];
  const selectedLeave = useMemo(
    () => leaves.find((leave) => String(leave.id) === leaveId),
    [leaves, leaveId],
  );

  const canRun = workflow === "leave" ? Boolean(leaveId) : Boolean(rosterId);

  async function runWorkflow() {
    setRunning(true);
    setRunError(null);
    setResult(null);
    setOpenEvent(null);
    try {
      if (workflow === "leave") {
        const envelope = (await api.leaveImpact(Number(leaveId), {
          reason,
          type: leaveType,
        })) as Envelope;
        setResult({ key: "leave", envelope });
      } else if (workflow === "report") {
        const envelope = (await api.monthlyReport(Number(rosterId))) as Envelope;
        setResult({ key: "report", envelope });
      } else {
        const envelope = (await api.conflictExplainer(Number(rosterId))) as Envelope;
        setResult({ key: "conflicts", envelope });
      }
      // The run lands in the outbox, so pull the fresh history in.
      setEvents(await api.automationEvents());
    } catch (err) {
      setRunError(err);
    } finally {
      setRunning(false);
    }
  }

  const resultAnalysis = result?.envelope.available
    ? asRecord(result.envelope.analysis)
    : null;
  const resultReport = result?.envelope.available ? asRecord(result.envelope.report) : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="title">Automation</h1>
          <p className="subtitle">
            Run the n8n workflows on demand and read their output, plus the delivery outbox.
          </p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      {error ? <ErrorAlert error={error} /> : null}

      <div className="stats">
        <Stat
          label="n8n"
          value={loading ? "—" : status?.n8n_configured ? "Configured" : "Not configured"}
          hint={
            status?.n8n_configured ? "Webhooks will be delivered" : "Events are stored and skipped"
          }
          tone={status?.n8n_configured ? "green" : undefined}
        />
        <Stat label="Events" value={loading ? "—" : events.length} hint="Outbox history" />
        <Stat
          label="Failed"
          value={loading ? "—" : failed}
          hint="Delivery errors"
          tone={failed ? "red" : undefined}
        />
        <Stat
          label="Last run"
          value={loading || !latest ? "—" : latest.kind.replace(/\./g, " ")}
          hint={latest ? formatDateTime(latest.created_at) : "No runs yet"}
        />
      </div>

      <Card
        title="Run a workflow"
        subtitle={selectedWorkflow.hint}
        actions={
          <button
            className="btn primary"
            onClick={runWorkflow}
            disabled={running || !canRun || !status?.n8n_configured}
          >
            {running ? "Running…" : "Run workflow"}
          </button>
        }
      >
        {!status?.n8n_configured && !loading ? (
          <div className="alert info">
            <div>
              <strong>n8n is not configured on the backend.</strong> Set{" "}
              <span className="mono">N8N_BASE_URL</span> on the Render service, then runs will
              reach the workflows. The history below still shows past events.
            </div>
          </div>
        ) : null}

        <div className="form-row">
          <Field label="Workflow">
            <select
              className="select"
              value={workflow}
              onChange={(event) => {
                setWorkflow(event.target.value as WorkflowKey);
                setResult(null);
                setRunError(null);
              }}
            >
              {WORKFLOWS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>

          {workflow === "leave" ? (
            <Field label="Leave request" hint="Read from the team page's recorded leave.">
              <select
                className="select"
                value={leaveId}
                onChange={(event) => setLeaveId(event.target.value)}
              >
                {leaves.length === 0 ? <option value="">No leave recorded</option> : null}
                {leaves.map((leave) => (
                  <option key={leave.id} value={leave.id}>
                    {leave.employee_name} · {formatDateWithYear(leave.start_date)} →{" "}
                    {formatDateWithYear(leave.end_date)}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label="Roster">
              <select
                className="select"
                value={rosterId}
                onChange={(event) => setRosterId(event.target.value)}
              >
                {rosters.length === 0 ? <option value="">No rosters yet</option> : null}
                {rosters.map((roster) => (
                  <option key={roster.id} value={roster.id}>
                    {roster.label} · {roster.status.toLowerCase()}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>

        {workflow === "leave" ? (
          <div className="form-row">
            <Field label="Reason (optional)">
              <input
                className="input"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Family function, medical appointment…"
              />
            </Field>
            <Field label="Leave type">
              <select
                className="select"
                value={leaveType}
                onChange={(event) => setLeaveType(event.target.value)}
              >
                <option value={selectedLeave?.type ?? "PLANNED"}>
                  Stored ({selectedLeave?.type ?? "PLANNED"})
                </option>
                <option value="PLANNED">Planned</option>
                <option value="CASUAL">Casual</option>
                <option value="SICK">Sick</option>
                <option value="UNPAID">Unpaid</option>
              </select>
            </Field>
          </div>
        ) : null}

        <p className="field-hint" style={{ marginTop: 10 }}>
          Runs call the backend, which forwards to the n8n tunnel — the tunnel URL and model keys
          never reach the browser. Each run spends LLM time, so nothing is triggered on page load.
        </p>

        {runError ? <ErrorAlert error={runError} /> : null}

        {running ? (
          <div style={{ marginTop: 12 }}>
            <Loading label={`Running ${selectedWorkflow.label.toLowerCase()}…`} />
          </div>
        ) : null}

        {!running && result && result.envelope.available === false ? (
          <div className="alert info" style={{ marginTop: 12 }}>
            <div>
              <div>{result.envelope.detail ?? "The workflow is not available right now."}</div>
              <button className="btn sm" style={{ marginTop: 8 }} onClick={runWorkflow}>
                Retry
              </button>
            </div>
          </div>
        ) : null}

        {!running && result && result.envelope.available ? (
          <div className="run-output">
            <div className="run-output-head">
              <span className="analysis-label" style={{ margin: 0 }}>
                Output
              </span>
              <span className="small muted">
                {result.envelope.event ? `Event #${result.envelope.event} · ` : ""}
                generated just now
              </span>
            </div>
            {result.key === "leave" ? (
              <ImpactBody analysis={(resultAnalysis ?? undefined) as LeaveImpact | undefined} />
            ) : result.key === "report" ? (
              <ReportBody report={(resultReport ?? undefined) as MonthlyReport | undefined} />
            ) : (
              <AnalysisBody
                analysis={(resultAnalysis ?? undefined) as RosterAnalysis | undefined}
              />
            )}
          </div>
        ) : null}
      </Card>

      <Card
        className="section-gap"
        title="Event outbox"
        subtitle="Every delivery attempt recorded by the backend, with its stored reply."
        flush
      >
        {loading ? (
          <Loading label="Loading events…" />
        ) : events.length === 0 ? (
          <Empty title="No automation events yet">
            Run a workflow above, or generate a roster, to enqueue the first event.
          </Empty>
        ) : (
          <div className="event-list">
            {events.map((event) => {
              const preview = outputPreview(event);
              const isOpen = openEvent === event.id;
              return (
                <article className="event" key={event.id}>
                  <div className="event-head">
                    <div className="event-title">
                      <strong>{event.kind.replace(/\./g, " ")}</strong>
                      <Badge tone={eventTone(event.status)}>{event.status}</Badge>
                      <span className="muted small">{formatDateTime(event.created_at)}</span>
                      <span className="muted small">
                        {event.attempts} attempt{event.attempts === 1 ? "" : "s"}
                      </span>
                    </div>
                    <button
                      className="btn sm"
                      onClick={() => setOpenEvent(isOpen ? null : event.id)}
                    >
                      {isOpen ? "Hide output" : "View output"}
                    </button>
                  </div>

                  {preview ? <p className="event-preview">{preview}</p> : null}

                  {event.last_error ? (
                    <p className="event-error">{event.last_error}</p>
                  ) : null}

                  {event.target_url ? (
                    <p className="mono muted event-target">{event.target_url}</p>
                  ) : null}

                  {isOpen ? (
                    <div className="event-output">
                      <EventOutput event={event} />
                      <details className="event-payload">
                        <summary>Payload and raw reply</summary>
                        <pre className="payload">
                          {JSON.stringify(
                            { payload: event.payload, response: event.response },
                            null,
                            2,
                          )}
                        </pre>
                      </details>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}
