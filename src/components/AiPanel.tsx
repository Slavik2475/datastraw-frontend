import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { AiEnvelope } from "../types";
import { prettyCode } from "../lib/labels";
import { ErrorAlert, Loading } from "./ui";

interface AiPanelProps<T> {
  title: string;
  subtitle?: ReactNode;
  buttonLabel: string;
  runningLabel: string;
  unavailableLabel?: string;
  initialNote?: ReactNode;
  controls?: ReactNode;
  autoRun?: boolean;
  run: () => Promise<AiEnvelope<T>>;
  render: (payload: T, meta: { event?: number }) => ReactNode;
}

/**
 * Shared shell for the n8n-backed endpoints: explicit trigger, ~10s spinner,
 * `available: false` shown as a muted callout with a retry, results kept in
 * component state (the backend stores no analysis).
 */
export function AiPanel<T>({
  title,
  subtitle,
  buttonLabel,
  runningLabel,
  unavailableLabel = "AI analysis is not available right now.",
  initialNote,
  controls,
  autoRun = false,
  run,
  render,
}: AiPanelProps<T>) {
  const [data, setData] = useState<AiEnvelope<T> | null>(null);
  const [loading, setLoading] = useState(autoRun);
  const [error, setError] = useState<unknown>(null);

  const runRef = useRef(run);
  runRef.current = run;

  const execute = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await runRef.current());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoRun) void execute();
  }, [autoRun, execute]);

  return (
    <div className="analysis">
      <div className="analysis-head">
        <div>
          <div className="analysis-title">{title}</div>
          {subtitle ? <p className="small muted">{subtitle}</p> : null}
        </div>
        <button className="btn sm" onClick={execute} disabled={loading}>
          {loading ? runningLabel : data ? "Run again" : buttonLabel}
        </button>
      </div>

      {controls ? <div className="ai-controls">{controls}</div> : null}

      {error ? (
        <div className="analysis-note">
          <ErrorAlert error={error} />
        </div>
      ) : null}

      {loading ? (
        <div className="analysis-note">
          <Loading label={runningLabel} />
        </div>
      ) : null}

      {!loading && !data && !error && initialNote ? (
        <div className="analysis-note">
          <p className="small muted">{initialNote}</p>
        </div>
      ) : null}

      {!loading && data && data.available === false ? (
        <div className="analysis-note">
          <div className="alert info">
            <div>
              <div>{data.detail ?? unavailableLabel}</div>
              <button className="btn sm" style={{ marginTop: 8 }} onClick={execute}>
                Retry
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && data && data.available ? (
        <div className="ai-body">{render(data, { event: data.event })}</div>
      ) : null}
    </div>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function ScalarList({ items }: { items: (string | number | boolean)[] }) {
  return (
    <ul className="ai-list">
      {items.map((item, index) => (
        <li key={`${index}-${String(item).slice(0, 24)}`}>
          {typeof item === "boolean" ? (item ? "Yes" : "No") : String(item)}
        </li>
      ))}
    </ul>
  );
}

function NestedRecord({ value }: { value: Record<string, unknown> }) {
  return (
    <dl className="ai-kv nested">
      {Object.entries(value).map(([key, item]) => (
        <Fragment key={key}>
          <dt>{prettyCode(key)}</dt>
          <dd>
            <AiValue value={item} />
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** Renders whatever the model produced: scalars, lists, nested objects. */
export function AiValue({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") {
    return <span className="muted">—</span>;
  }
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="muted">None</span>;
    if (value.every((item) => !isRecord(item) && !Array.isArray(item))) {
      return <ScalarList items={value as (string | number | boolean)[]} />;
    }
    return (
      <div className="ai-rows">
        {value.map((item, index) =>
          isRecord(item) ? (
            <div className="ai-row" key={index}>
              <NestedRecord value={item} />
            </div>
          ) : (
            <div className="ai-row" key={index}>
              {String(item)}
            </div>
          ),
        )}
      </div>
    );
  }
  if (isRecord(value)) return <NestedRecord value={value} />;
  return <>{String(value)}</>;
}

export function AiKeyValues({
  data,
  exclude = [],
}: {
  data: Record<string, unknown>;
  exclude?: string[];
}) {
  const entries = Object.entries(data).filter(([key]) => !exclude.includes(key));
  if (entries.length === 0) return <p className="small muted">Nothing reported.</p>;
  return (
    <dl className="ai-kv">
      {entries.map(([key, value]) => (
        <Fragment key={key}>
          <dt>{prettyCode(key)}</dt>
          <dd>
            <AiValue value={value} />
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

export function AiSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section className="ai-section">
      <div className="analysis-label">{label}</div>
      {children}
    </section>
  );
}

// Model recommendations often arrive pre-numbered ("1. Review …"); the list
// already numbers them, so drop the prefix.
function stripNumbering(value: string): string {
  return value.replace(/^\s*\d+[.)]\s*/, "");
}

export interface RecommendationGroups {
  label?: string;
  items: string[];
}

export function recommendationGroups(
  recommendations: string[] | Record<string, string[] | string> | undefined,
): RecommendationGroups[] {
  if (!recommendations) return [];
  if (Array.isArray(recommendations)) {
    const items = recommendations.map((item) => stripNumbering(String(item))).filter(Boolean);
    return items.length > 0 ? [{ items }] : [];
  }
  return Object.entries(recommendations)
    .map(([key, value]) => ({
      label: prettyCode(key),
      items: (Array.isArray(value) ? value : [value]).map((item) => stripNumbering(String(item))),
    }))
    .filter((group) => group.items.length > 0);
}

export function RecommendationList({ groups }: { groups: RecommendationGroups[] }) {
  return (
    <>
      {groups.map((group, index) => (
        <div className="ai-recs" key={group.label ?? index}>
          {group.label ? <div className="analysis-label">{group.label}</div> : null}
          <ol className="ai-list ordered">
            {group.items.map((item, itemIndex) => (
              <li key={`${itemIndex}-${item.slice(0, 24)}`}>{item}</li>
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}
