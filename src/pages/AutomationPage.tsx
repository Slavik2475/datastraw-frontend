import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { AutomationEvent, AutomationStatus } from "../types";
import { formatDateTime } from "../lib/dates";
import { Badge, Card, Empty, ErrorAlert, Loading, Stat } from "../components/ui";

function eventTone(status: string): "green" | "red" | "amber" | "slate" {
  const value = status.toLowerCase();
  if (value === "sent" || value === "success" || value === "delivered") return "green";
  if (value === "failed" || value === "error") return "red";
  if (value === "pending" || value === "retrying" || value === "queued") return "amber";
  return "slate";
}

export default function AutomationPage() {
  const [status, setStatus] = useState<AutomationStatus | null>(null);
  const [events, setEvents] = useState<AutomationEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusData, eventData] = await Promise.all([
        api.automationStatus(),
        api.automationEvents(),
      ]);
      setStatus(statusData);
      setEvents(eventData);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const failed = events.filter((event) =>
    ["failed", "error"].includes(event.status.toLowerCase()),
  ).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="title">Automation</h1>
          <p className="subtitle">
            Optional n8n webhook outbox. Roster generation and validation never depend on it.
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
          hint={status?.n8n_configured ? "Webhooks will be delivered" : "Events are stored and skipped"}
          tone={status?.n8n_configured ? "green" : undefined}
        />
        <Stat label="Events" value={loading ? "—" : events.length} hint="Outbox history" />
        <Stat label="Failed" value={loading ? "—" : failed} hint="Delivery errors" tone={failed ? "red" : undefined} />
      </div>

      <Card
        title="Integration status"
        subtitle="GET /api/automation/status/"
      >
        {loading ? (
          <Loading />
        ) : (
          <div className="alert info" style={{ marginBottom: 0 }}>
            <div>
              {status?.n8n_configured ? (
                <>
                  <strong>n8n is connected.</strong> Roster generation, AI explanations and
                  summaries are forwarded to the configured workflow.
                </>
              ) : (
                <>
                  <strong>n8n is not configured.</strong> AI explanations will return an
                  “unavailable” response and outbox events stay queued, but every roster
                  operation still works. Set <span className="mono">N8N_BASE_URL</span> on the
                  backend to enable it.
                </>
              )}
            </div>
          </div>
        )}
      </Card>

      <Card
        className="section-gap"
        title="Event outbox"
        subtitle="Newest automation events recorded by the backend."
        flush
      >
        {loading ? (
          <Loading label="Loading events…" />
        ) : events.length === 0 ? (
          <Empty title="No automation events yet">
            Generate a roster to enqueue the first event.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Status</th>
                  <th className="num">Attempts</th>
                  <th>Created</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>
                      <strong>{event.kind}</strong>
                      {event.target_url ? (
                        <div className="mono muted" style={{ marginTop: 3 }}>
                          {event.target_url}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <Badge tone={eventTone(event.status)}>{event.status}</Badge>
                    </td>
                    <td className="num">{event.attempts}</td>
                    <td className="muted small nowrap">{formatDateTime(event.created_at)}</td>
                    <td>
                      {event.last_error ? (
                        <div className="small" style={{ color: "var(--red)", marginBottom: 4 }}>
                          {event.last_error}
                        </div>
                      ) : null}
                      <details>
                        <summary>Payload</summary>
                        <pre className="payload">
                          {JSON.stringify(
                            { payload: event.payload, response: event.response },
                            null,
                            2,
                          )}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
