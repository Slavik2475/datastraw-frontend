import { useMemo, useState } from "react";
import { api, errorMessage } from "../api";
import type { Conflict, ExplainResponse, Severity, Suggestion } from "../types";
import { formatDateWithYear } from "../lib/dates";
import {
  SEVERITY_LABELS,
  SUGGESTION_KIND_LABELS,
  prettyCode,
  severityTone,
} from "../lib/labels";
import { Badge, Empty, Loading } from "./ui";

type SeverityFilter = "ALL" | Severity;

const SEVERITIES: SeverityFilter[] = ["ALL", "MANDATORY", "PREFERENCE", "WARNING"];

export function ConflictList({
  rosterId,
  conflicts,
  onChanged,
}: {
  rosterId: number;
  conflicts: Conflict[];
  onChanged: () => Promise<void> | void;
}) {
  const [severity, setSeverity] = useState<SeverityFilter>("ALL");
  const [showResolved, setShowResolved] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [explanations, setExplanations] = useState<Record<number, ExplainResponse | "loading">>({});
  const [explainError, setExplainError] = useState<Record<number, string>>({});
  const [resolveFor, setResolveFor] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [force, setForce] = useState(false);
  const [applying, setApplying] = useState<number | null>(null);

  const filtered = useMemo(
    () =>
      conflicts.filter((conflict) => {
        if (!showResolved && conflict.resolved) return false;
        if (severity !== "ALL" && conflict.severity !== severity) return false;
        return true;
      }),
    [conflicts, severity, showResolved],
  );

  const openCount = conflicts.filter((conflict) => !conflict.resolved).length;

  async function explain(conflict: Conflict) {
    setExpanded((current) => (current === conflict.id ? null : conflict.id));
    if (explanations[conflict.id]) return;
    setExplanations((current) => ({ ...current, [conflict.id]: "loading" }));
    try {
      const response = await api.explainConflict(rosterId, conflict.id);
      setExplanations((current) => ({ ...current, [conflict.id]: response }));
    } catch (error) {
      setExplanations((current) => {
        const next = { ...current };
        delete next[conflict.id];
        return next;
      });
      setExplainError((current) => ({ ...current, [conflict.id]: errorMessage(error) }));
    }
  }

  async function loadSuggestions(conflict: Conflict) {
    if (!conflict.process) return;
    if (resolveFor === conflict.id) {
      setResolveFor(null);
      return;
    }
    setResolveFor(conflict.id);
    setSuggestions(null);
    setSuggestError(null);
    setForce(false);
    setSuggestLoading(true);
    try {
      const data = await api.suggestions(rosterId, conflict.date, conflict.process);
      setSuggestions(data);
    } catch (error) {
      setSuggestError(errorMessage(error));
    } finally {
      setSuggestLoading(false);
    }
  }

  async function assign(conflict: Conflict, suggestion: Suggestion) {
    if (!conflict.process) return;
    setApplying(suggestion.employee);
    setSuggestError(null);
    try {
      await api.applyResolution(rosterId, {
        date: conflict.date,
        process: conflict.process,
        employee: suggestion.employee,
        note: `Cover found in console for ${conflict.code}`,
        force,
      });
      setResolveFor(null);
      setSuggestions(null);
      await onChanged();
    } catch (error) {
      setSuggestError(errorMessage(error));
    } finally {
      setApplying(null);
    }
  }

  return (
    <div>
      <div className="conflict-toolbar">
        <div className="chip-group">
          {SEVERITIES.map((value) => (
            <button
              key={value}
              className={`chip${severity === value ? " active" : ""}`}
              onClick={() => setSeverity(value)}
            >
              {value === "ALL" ? "All severities" : SEVERITY_LABELS[value]}
            </button>
          ))}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(event) => setShowResolved(event.target.checked)}
          />
          Show resolved
        </label>
        <span className="spacer" />
        <span className="small muted">
          {openCount} open of {conflicts.length} conflicts
        </span>
      </div>

      {filtered.length === 0 ? (
        <Empty title="Nothing to resolve here">
          {showResolved || severity !== "ALL"
            ? "No conflicts match this filter."
            : "Validation found no open conflicts for this roster."}
        </Empty>
      ) : (
        <div className="conflict-list">
          {filtered.map((conflict) => {
            const explanation = explanations[conflict.id];
            const isOpen = expanded === conflict.id;
            return (
              <article className="conflict" key={conflict.id}>
                <div className="conflict-main">
                  <div className="conflict-title">
                    <Badge tone={severityTone(conflict.severity)}>
                      {SEVERITY_LABELS[conflict.severity]}
                    </Badge>
                    <span>{prettyCode(conflict.code)}</span>
                    {conflict.resolved ? <Badge tone="green">Resolved</Badge> : null}
                  </div>
                  <p className="conflict-msg">{conflict.message}</p>
                  <div className="conflict-meta">
                    <span>{formatDateWithYear(conflict.date)}</span>
                    {conflict.brand_name ? <span>{conflict.brand_name}</span> : null}
                    {conflict.process_name ? <span>{conflict.process_name}</span> : null}
                    {conflict.employee_name ? <span>{conflict.employee_name}</span> : null}
                  </div>

                  {isOpen ? (
                    <div className="explain">
                      {!explanation || explanation === "loading" ? (
                        <span className="loading" style={{ padding: 0 }}>
                          <span className="spinner" />
                          Asking the assistant…
                        </span>
                      ) : explanation.available && explanation.explanation ? (
                        explanation.explanation
                      ) : (
                        <span className="muted">
                          {explanation.detail ??
                            "AI explanation is not available for this conflict."}
                        </span>
                      )}
                      {explainError[conflict.id] ? (
                        <div style={{ marginTop: 6 }}>{explainError[conflict.id]}</div>
                      ) : null}
                    </div>
                  ) : null}

                  {resolveFor === conflict.id ? (
                    <div className="resolve-panel">
                      <div className="resolve-head">
                        <span>
                          Candidates for {conflict.process_name ?? "this process"} ·{" "}
                          {formatDateWithYear(conflict.date)}
                        </span>
                        <button className="btn ghost sm" onClick={() => setResolveFor(null)}>
                          Close
                        </button>
                      </div>

                      {suggestError ? (
                        <div className="alert error" style={{ marginBottom: 8 }}>
                          {suggestError}
                        </div>
                      ) : null}

                      {suggestLoading ? (
                        <Loading label="Ranking employees…" />
                      ) : suggestions && suggestions.length > 0 ? (
                        <>
                          {suggestions.map((suggestion) => (
                            <div className="suggestion" key={suggestion.employee}>
                              <div>
                                <span className="who">{suggestion.employee_name}</span>
                                <span className="why">
                                  {SUGGESTION_KIND_LABELS[suggestion.kind] ?? suggestion.kind} ·{" "}
                                  {suggestion.weekly_working_days} working days this week
                                </span>
                              </div>
                              <button
                                className="btn sm primary"
                                disabled={applying !== null}
                                onClick={() => assign(conflict, suggestion)}
                              >
                                {applying === suggestion.employee ? "Assigning…" : "Assign"}
                              </button>
                            </div>
                          ))}
                          <label className="check" style={{ marginTop: 8 }}>
                            <input
                              type="checkbox"
                              checked={force}
                              onChange={(event) => setForce(event.target.checked)}
                            />
                            Force even if eligibility checks fail
                          </label>
                        </>
                      ) : suggestions ? (
                        <p className="small muted">
                          No employee can cover this slot — adjust the coverage rule or the
                          roster manually.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="conflict-actions">
                  <button className="btn sm" onClick={() => explain(conflict)}>
                    {isOpen ? "Hide" : "Explain"}
                  </button>
                  {!conflict.resolved && conflict.process ? (
                    <button className="btn sm" onClick={() => loadSuggestions(conflict)}>
                      Find cover
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
