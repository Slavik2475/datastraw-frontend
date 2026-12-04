import { api } from "../api";
import type { ConflictExplainerResponse, RosterAnalysis } from "../types";
import {
  AiKeyValues,
  AiPanel,
  AiSection,
  RecommendationList,
  recommendationGroups,
} from "./AiPanel";
import { Badge, Empty } from "./ui";

const ANALYSIS_KEYS = new Set(["summary", "conflict_analysis", "recommendations", "priority"]);

function priorityTone(priority: string | undefined): "red" | "amber" | "green" | "slate" {
  const value = (priority ?? "").toLowerCase();
  if (value === "critical" || value === "high") return "red";
  if (value === "medium" || value === "normal") return "amber";
  if (value === "low") return "green";
  return "slate";
}

export function AnalysisBody({ analysis }: { analysis?: RosterAnalysis }) {
  if (!analysis) {
    return (
      <div className="analysis-note">
        <Empty title="No analysis returned">
          The workflow replied without an analysis block. Try running it again.
        </Empty>
      </div>
    );
  }

  const breakdown = analysis.conflict_analysis ?? {};
  const extras = Object.fromEntries(
    Object.entries(analysis).filter(([key]) => !ANALYSIS_KEYS.has(key)),
  );
  const groups = recommendationGroups(analysis.recommendations);

  return (
    <>
      {analysis.priority ? (
        <div className="ai-status-row">
          <Badge tone={priorityTone(analysis.priority)}>{analysis.priority} priority</Badge>
        </div>
      ) : null}

      {analysis.summary ? (
        <div className="analysis-summary">
          <div className="analysis-label">Summary</div>
          <p>{analysis.summary}</p>
        </div>
      ) : null}

      {Object.keys(breakdown).length > 0 ? (
        <AiSection label="Conflict breakdown">
          <AiKeyValues data={breakdown} />
        </AiSection>
      ) : null}

      {Object.keys(extras).length > 0 ? (
        <AiSection label="More detail">
          <AiKeyValues data={extras} />
        </AiSection>
      ) : null}

      {groups.length > 0 ? (
        <AiSection label="Recommendations">
          <RecommendationList groups={groups} />
        </AiSection>
      ) : null}

      {!analysis.summary && Object.keys(breakdown).length === 0 && groups.length === 0 ? (
        <div className="analysis-note">
          <Empty title="No analysis content">
            The workflow replied without a summary, breakdown or recommendations.
          </Empty>
        </div>
      ) : null}
    </>
  );
}

export function AnalysisPanel({ rosterId }: { rosterId: number }) {
  return (
    <AiPanel<ConflictExplainerResponse>
      title="AI conflict review"
      subtitle="The n8n conflict explainer reviews this roster's unresolved conflicts."
      buttonLabel="Analyse conflicts"
      runningLabel="Analysing roster…"
      unavailableLabel="The conflict explainer is not available for this roster."
      autoRun
      run={() => api.conflictExplainer(rosterId)}
      render={({ analysis }) => <AnalysisBody analysis={analysis} />}
    />
  );
}
