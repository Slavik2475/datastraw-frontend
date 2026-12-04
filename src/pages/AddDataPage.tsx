import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { buildEntities, type Lookups } from "../lib/entities";
import { ResourceForm } from "../components/ResourceForm";
import { Badge, Card, ErrorAlert, Loading } from "../components/ui";

export default function AddDataPage() {
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [activeKey, setActiveKey] = useState("employees");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [pods, employees, calendars, brands, processes] = await Promise.all([
        api.listPods(),
        api.listEmployees(),
        api.listCalendars(),
        api.listBrands(),
        api.listProcesses(),
      ]);
      setLookups({ pods, employees, calendars, brands, processes });
    } catch (err) {
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const entities = useMemo(() => (lookups ? buildEntities(lookups) : []), [lookups]);
  const active = entities.find((entity) => entity.key === activeKey) ?? entities[0];
  const groups = useMemo(
    () => [...new Set(entities.map((entity) => entity.group))],
    [entities],
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="title">Add data</h1>
          <p className="subtitle">
            Create the records the scheduler reads: team, brands and processes, and the
            scheduling inputs.
          </p>
        </div>
        <div className="head-actions">
          <Badge tone="slate">{entities.length} resources</Badge>
          <button className="btn" onClick={() => load()} disabled={loading}>
            Reload options
          </button>
        </div>
      </div>

      {error ? <ErrorAlert error={error} /> : null}

      {loading ? (
        <Loading label="Loading existing records…" />
      ) : (
        <div className="add-layout">
          <aside className="card picker">
            {groups.map((group) => (
              <div className="pick-group" key={group}>
                <div className="pick-group-title">{group}</div>
                {entities
                  .filter((entity) => entity.group === group)
                  .map((entity) => (
                    <button
                      key={entity.key}
                      className={`pick-item${entity.key === active?.key ? " active" : ""}`}
                      onClick={() => setActiveKey(entity.key)}
                    >
                      {entity.label}
                    </button>
                  ))}
              </div>
            ))}
          </aside>

          <div>
            {active ? (
              <>
                <Card
                  title={active.label}
                  subtitle={active.description}
                  actions={
                    <span className="badge slate mono">POST /api/{active.endpoint}/</span>
                  }
                >
                  <ResourceForm
                    key={active.key}
                    entity={active}
                    onCreated={() => load(true)}
                  />
                </Card>
                <p className="field-hint" style={{ marginTop: 12 }}>
                  Records are written straight to the Django API. Anything that changes
                  eligibility only affects a roster when you regenerate it or run Validate on
                  the roster page.
                </p>
              </>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
