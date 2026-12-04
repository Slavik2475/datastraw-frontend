import { useState } from "react";
import { api } from "../api";
import type { Leave, LeaveImpact, LeaveImpactResponse } from "../types";
import { formatDateWithYear } from "../lib/dates";
import { AiPanel, AiSection, AiValue, AiKeyValues } from "./AiPanel";
import { Badge, Card, Empty, Field } from "./ui";

const IMPACT_KEYS = new Set([
  "summary",
  "impact",
  "backup_recommendations",
  "uncovered_dates",
  "priority",
  "manager_review_required",
]);

function priorityTone(priority: string | undefined): "red" | "amber" | "green" | "slate" {
  const value = (priority ?? "").toLowerCase();
  if (value === "critical" || value === "high") return "red";
  if (value === "medium" || value === "normal") return "amber";
  if (value === "low") return "green";
  return "slate";
}

export function ImpactBody({ analysis }: { analysis?: LeaveImpact }) {
  if (!analysis) {
    return (
      <div className="analysis-note">
        <Empty title="No assessment returned">
          The workflow replied without an analysis block. Try again.
        </Empty>
      </div>
    );
  }

  const backups = analysis.backup_recommendations ?? [];
  const uncovered = analysis.uncovered_dates ?? [];
  const extras = Object.fromEntries(
    Object.entries(analysis).filter(([key]) => !IMPACT_KEYS.has(key)),
  );

  return (
    <>
      {analysis.priority || typeof analysis.manager_review_required === "boolean" ? (
        <div className="ai-status-row">
          {analysis.priority ? (
            <Badge tone={priorityTone(analysis.priority)}>{analysis.priority} priority</Badge>
          ) : null}
          {typeof analysis.manager_review_required === "boolean" ? (
            <Badge tone={analysis.manager_review_required ? "amber" : "green"}>
              {analysis.manager_review_required
                ? "Manager review required"
                : "No manager review needed"}
            </Badge>
          ) : null}
        </div>
      ) : null}

      {analysis.summary ? (
        <div className="analysis-summary">
          <div className="analysis-label">Summary</div>
          <p>{analysis.summary}</p>
        </div>
      ) : null}

      {analysis.impact !== undefined && analysis.impact !== "" ? (
        <AiSection label="Coverage impact">
          <AiValue value={analysis.impact} />
        </AiSection>
      ) : null}

      <AiSection label={uncovered.length > 0 ? `Uncovered dates (${uncovered.length})` : "Cover"}>
        {uncovered.length > 0 ? (
          <ul className="ai-list">
            {uncovered.map((date) => (
              <li key={date}>{formatDateWithYear(date)}</li>
            ))}
          </ul>
        ) : (
          <p className="small muted">Every affected day has a backup, so no shortfall is expected.</p>
        )}
      </AiSection>

      <AiSection label="Suggested backups">
        {backups.length > 0 ? (
          <AiValue value={backups} />
        ) : (
          <p className="small muted">The workflow suggested no backup employees.</p>
        )}
      </AiSection>

      {Object.keys(extras).length > 0 ? (
        <AiSection label="More detail">
          <AiKeyValues data={extras} />
        </AiSection>
      ) : null}
    </>
  );
}

export function LeaveImpactPanel({
  leave,
  onClose,
}: {
  leave: Leave;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [type, setType] = useState(leave.type);

  return (
    <Card
      className="section-gap"
      title={`Leave impact · ${leave.employee_name}`}
      subtitle={`${formatDateWithYear(leave.start_date)} → ${formatDateWithYear(leave.end_date)}`}
      actions={
        <button className="btn sm ghost" onClick={onClose}>
          Close
        </button>
      }
      flush
    >
      <AiPanel<LeaveImpactResponse>
        title="AI impact assessment"
        subtitle="Checks each affected day's coverage and names backup candidates."
        buttonLabel="Analyse impact"
        runningLabel="Checking coverage…"
        unavailableLabel="The leave impact assistant is not available right now."
        autoRun
        controls={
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
                value={type}
                onChange={(event) => setType(event.target.value)}
              >
                <option value="PLANNED">Planned</option>
                <option value="CASUAL">Casual</option>
                <option value="SICK">Sick</option>
                <option value="UNPAID">Unpaid</option>
              </select>
            </Field>
          </div>
        }
        run={() => api.leaveImpact(leave.id, { reason, type })}
        render={({ analysis, employee, leave: record }) => (
          <>
            {employee || record ? (
              <div className="analysis-note" style={{ paddingBottom: 0 }}>
                <p className="small muted">
                  {employee?.name ?? leave.employee_name} · {record?.type ?? leave.type} ·{" "}
                  {record ? `${record.start_date} → ${record.end_date}` : "this leave"}
                </p>
              </div>
            ) : null}
            <ImpactBody analysis={analysis} />
          </>
        )}
      />
    </Card>
  );
}
