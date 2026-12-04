import { useState } from "react";
import { api, errorMessage, errorReasons } from "../api";
import type { EntryStatus, Process, RosterEntry } from "../types";
import { formatDateWithYear } from "../lib/dates";
import { ENTRY_STATUSES, STATUS_LABELS } from "../lib/labels";
import { Badge, ErrorAlert, Field, Icon } from "./ui";

export function EntryDrawer({
  rosterId,
  entry,
  processes,
  onClose,
  onSaved,
}: {
  rosterId: number;
  entry: RosterEntry;
  processes: Process[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [status, setStatus] = useState<EntryStatus>(entry.status);
  const [processId, setProcessId] = useState(entry.process ? String(entry.process) : "");
  const [note, setNote] = useState(entry.note ?? "");
  const [force, setForce] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reasons, setReasons] = useState<string[]>([]);

  const needsProcess = status === "WORKING";

  async function save() {
    setError(null);
    setReasons([]);
    if (needsProcess && !processId) {
      setError(new Error("Choose a process before saving a working day."));
      return;
    }
    setSaving(true);
    try {
      await api.updateEntry(rosterId, entry.id, {
        status,
        process: needsProcess ? Number(processId) : null,
        note,
        force,
      });
      onSaved(`${entry.employee_name} · ${formatDateWithYear(entry.date)} updated`);
      onClose();
    } catch (err) {
      setError(err);
      setReasons(errorReasons(err));
    } finally {
      setSaving(false);
    }
  }

  const processesByBrand = new Map<string, Process[]>();
  for (const process of processes) {
    const key = process.brand_name;
    const list = processesByBrand.get(key) ?? [];
    list.push(process);
    processesByBrand.set(key, list);
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Edit roster entry"
      >
        <div className="drawer-head">
          <div>
            <div className="drawer-title">{entry.employee_name}</div>
            <div className="drawer-sub">
              {formatDateWithYear(entry.date)} · entry #{entry.id}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={15} />
          </button>
        </div>

        <div className="pill-row" style={{ marginBottom: 14 }}>
          <Badge tone={entry.is_manual_override ? "violet" : "slate"}>
            {entry.is_manual_override ? "Manual override" : "Generated"}
          </Badge>
          <Badge tone="slate">{STATUS_LABELS[entry.status]}</Badge>
          {entry.brand_name ? <Badge tone="slate">{entry.brand_name}</Badge> : null}
        </div>

        <dl className="meta-list">
          <div className="meta-row">
            <dt>Brand</dt>
            <dd>{entry.brand_name ?? "—"}</dd>
          </div>
          <div className="meta-row">
            <dt>Process</dt>
            <dd>{entry.process_name ?? "—"}</dd>
          </div>
          <div className="meta-row">
            <dt>Shift</dt>
            <dd>{entry.shift_name ?? "—"}</dd>
          </div>
          <div className="meta-row">
            <dt>Exists in</dt>
            <dd>roster #{entry.roster}</dd>
          </div>
        </dl>

        <ErrorAlert error={error} reasons={reasons} />

        <Field label="Status">
          <select
            className="select"
            value={status}
            onChange={(event) => setStatus(event.target.value as EntryStatus)}
          >
            {ENTRY_STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>

        {needsProcess ? (
          <Field
            label="Process"
            hint="Brand is derived from the selected process; eligibility is re-checked on save."
          >
            <select
              className="select"
              value={processId}
              onChange={(event) => setProcessId(event.target.value)}
            >
              <option value="">Select a process…</option>
              {[...processesByBrand.entries()].map(([brandName, list]) => (
                <optgroup key={brandName} label={brandName}>
                  {list.map((process) => (
                    <option key={process.id} value={process.id}>
                      {process.name} · min {process.default_min_staff}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
        ) : null}

        <Field label="Note" hint="Shown in the CSV export and the audit trail.">
          <textarea
            className="textarea"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Reason for the change…"
          />
        </Field>

        <label className="check" style={{ marginBottom: 4 }}>
          <input
            type="checkbox"
            checked={force}
            onChange={(event) => setForce(event.target.checked)}
          />
          Force the change even if eligibility checks fail
        </label>
        <p className="field-hint" style={{ marginBottom: 4 }}>
          Forcing still revalidates the day and records the conflict.
        </p>

        <div className="drawer-actions">
          <button className="btn primary" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save change"}
          </button>
          <button className="btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
        </div>
      </aside>
    </div>
  );
}
