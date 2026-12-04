import { api } from "../api";
import type { MonthlyReport, MonthlyReportResponse } from "../types";
import {
  AiKeyValues,
  AiPanel,
  AiSection,
  RecommendationList,
  recommendationGroups,
} from "./AiPanel";
import { Badge, Empty } from "./ui";

const TEXT_KEYS = new Set(["executive_summary", "overall_status", "key_risks", "recommendations"]);

function statusTone(status: string): "green" | "amber" | "red" | "slate" {
  const value = status.toLowerCase();
  if (value.includes("critical") || value.includes("risk") || value.includes("off track")) {
    return "red";
  }
  if (value.includes("watch") || value.includes("attention") || value.includes("partial")) {
    return "amber";
  }
  if (value.includes("healthy") || value.includes("on track") || value.includes("complete")) {
    return "green";
  }
  return "slate";
}

export function ReportBody({ report }: { report?: MonthlyReport }) {
  if (!report) {
    return (
      <div className="analysis-note">
        <Empty title="No report returned">
          The workflow replied without a report block. Try generating it again.
        </Empty>
      </div>
    );
  }

  // Numeric blocks are model arithmetic with run-to-run key names, so they are
  // rendered as reported rather than compared against the roster totals.
  const blocks = Object.fromEntries(
    Object.entries(report).filter(([key, value]) => !TEXT_KEYS.has(key) && value !== null),
  );
  const risks = (report.key_risks ?? []).filter(Boolean);
  const groups = recommendationGroups(report.recommendations);

  return (
    <>
      {report.overall_status ? (
        <div className="ai-status-row">
          <Badge tone={statusTone(report.overall_status)}>{report.overall_status}</Badge>
        </div>
      ) : null}

      {report.executive_summary ? (
        <div className="analysis-summary">
          <div className="analysis-label">Executive summary</div>
          <p>{report.executive_summary}</p>
        </div>
      ) : null}

      {Object.keys(blocks).length > 0 ? (
        <AiSection label="Reported figures">
          <AiKeyValues data={blocks} />
        </AiSection>
      ) : null}

      {risks.length > 0 ? (
        <AiSection label="Key risks">
          <ul className="ai-list">
            {risks.map((risk, index) => (
              <li key={`${index}-${risk.slice(0, 24)}`}>{risk}</li>
            ))}
          </ul>
        </AiSection>
      ) : null}

      {groups.length > 0 ? (
        <AiSection label="Recommendations">
          <RecommendationList groups={groups} />
        </AiSection>
      ) : null}

      {!report.executive_summary && Object.keys(blocks).length === 0 && groups.length === 0 ? (
        <div className="analysis-note">
          <Empty title="No report content">
            The workflow replied without a summary, figures or recommendations.
          </Empty>
        </div>
      ) : null}
    </>
  );
}

export function ReportPanel({ rosterId }: { rosterId: number }) {
  return (
    <AiPanel<MonthlyReportResponse>
      title="Monthly operations report"
      subtitle="A written month summary from the n8n reporting workflow. Totals are model arithmetic — the stats above come from the roster API."
      buttonLabel="Generate report"
      runningLabel="Building the month…"
      unavailableLabel="The monthly report is not available for this roster."
      initialNote="Reports spend LLM time, so they are generated on request. Press Generate report to build this month's summary."
      run={() => api.monthlyReport(rosterId)}
      render={({ report }) => <ReportBody report={report} />}
    />
  );
}
