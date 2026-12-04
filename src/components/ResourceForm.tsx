import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ApiError, api } from "../api";
import {
  initialValues,
  type EntityDef,
  type FieldDef,
  type FieldOption,
  type FormValues,
} from "../lib/entities";
import { ErrorAlert } from "./ui";

function extractFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== "object") {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(error.payload as Record<string, unknown>)) {
    if (key === "detail") continue;
    result[key] = Array.isArray(value) ? value.map(String).join(" ") : String(value);
  }
  return result;
}

function Control({
  label,
  required,
  hint,
  error,
  fullWidth,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  fullWidth?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`field${fullWidth ? " full" : ""}`}>
      <span className="field-label">
        {label}
        {required ? <span className="req"> *</span> : null}
      </span>
      {children}
      {error ? (
        <span className="field-error">{error}</span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function ResourceForm({
  entity,
  onCreated,
}: {
  entity: EntityDef;
  onCreated?: () => void;
}) {
  const [values, setValues] = useState<FormValues>(() => initialValues(entity));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<Record<string, unknown> | null>(null);

  const visibleFields = useMemo(
    () => entity.fields.filter((field) => !field.showIf || field.showIf(values)),
    [entity, values],
  );

  function optionsOf(field: FieldDef): FieldOption[] {
    return field.optionsFor ? field.optionsFor(values) : field.options ?? [];
  }

  const missingOptions = visibleFields.filter(
    (field) =>
      field.required && field.kind === "select" && optionsOf(field).length === 0,
  );

  function updateField(field: FieldDef, value: string | boolean | string[]) {
    setValues((previous) => {
      const next: FormValues = { ...previous, [field.name]: value };
      // Dependent selects (scope target, process) are invalid once their parent
      // changes; multi-selects keep their defaults when revealed.
      for (const other of entity.fields) {
        if (other.dependsOn === field.name && other.kind === "select") {
          next[other.name] = "";
        }
      }
      return next;
    });
    setFieldErrors((previous) =>
      previous[field.name] ? { ...previous, [field.name]: "" } : previous,
    );
    setCreated(null);
  }

  function buildPayload(): {
    payload: Record<string, unknown>;
    errors: Record<string, string>;
  } {
    const payload: Record<string, unknown> = {};
    const errors: Record<string, string> = {};

    for (const field of visibleFields) {
      const raw = values[field.name];

      if (field.kind === "boolean") {
        payload[field.name] = Boolean(raw);
        continue;
      }

      if (field.kind === "multiselect") {
        const selected = Array.isArray(raw) ? raw : [];
        if (selected.length === 0) continue;
        payload[field.name] = field.numeric ? selected.map(Number) : selected;
        continue;
      }

      if (field.kind === "tristate") {
        const choice = String(raw ?? "any");
        if (choice === "any") continue;
        payload[field.name] = choice === "holiday";
        continue;
      }

      const text = String(raw ?? "").trim();
      if (!text) {
        if (field.required) errors[field.name] = `${field.label} is required.`;
        continue;
      }

      if (field.kind === "number") {
        const parsed = Number(text);
        if (Number.isNaN(parsed)) {
          errors[field.name] = "Enter a valid number.";
          continue;
        }
        payload[field.name] = parsed;
        continue;
      }

      if (field.kind === "select" && field.numeric) {
        const parsed = Number(text);
        payload[field.name] = Number.isNaN(parsed) ? text : parsed;
        continue;
      }

      payload[field.name] = text;
    }

    return { payload, errors };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setCreated(null);

    const { payload, errors } = buildPayload();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const result = await api.create(entity.endpoint, payload);
      setCreated(result);
      onCreated?.();
    } catch (err) {
      const mapped = extractFieldErrors(err);
      setFieldErrors(mapped);
      setError(Object.keys(mapped).length > 0 ? null : err);
    } finally {
      setSaving(false);
    }
  }

  function renderControl(field: FieldDef): ReactNode {
    const value = values[field.name];
    const options = optionsOf(field);
    const key = field.name;

    if (field.kind === "boolean") {
      return (
        <div key={key} className={`field${field.fullWidth ? " full" : ""}`}>
          <label className="check">
            <input
              type="checkbox"
              checked={Boolean(value)}
              onChange={(event) => updateField(field, event.target.checked)}
            />
            <span className="field-label">{field.label}</span>
          </label>
          {field.hint ? <span className="field-hint">{field.hint}</span> : null}
        </div>
      );
    }

    if (field.kind === "multiselect") {
      const selected = Array.isArray(value) ? value : [];
      return (
        <Control
          key={key}
          label={field.label}
          hint={field.hint}
          error={fieldErrors[field.name]}
          fullWidth={field.fullWidth}
        >
          {options.length === 0 ? (
            <p className="field-hint" style={{ margin: 0 }}>
              Nothing to choose yet — create the parent record first.
            </p>
          ) : (
            <div className="multi">
              {options.map((option) => {
                const optionValue = String(option.value);
                const checked = selected.includes(optionValue);
                return (
                  <label className="multi-option" key={optionValue}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        updateField(
                          field,
                          checked
                            ? selected.filter((item) => item !== optionValue)
                            : [...selected, optionValue],
                        )
                      }
                    />
                    {option.label}
                  </label>
                );
              })}
            </div>
          )}
        </Control>
      );
    }

    if (field.kind === "tristate") {
      return (
        <Control
          key={key}
          label={field.label}
          required={field.required}
          hint={field.hint}
          error={fieldErrors[field.name]}
          fullWidth={field.fullWidth}
        >
          <select
            className="select"
            value={String(value ?? "any")}
            onChange={(event) => updateField(field, event.target.value)}
          >
            <option value="any">Any day</option>
            <option value="holiday">Public holiday</option>
            <option value="regular">Regular day</option>
          </select>
        </Control>
      );
    }

    if (field.kind === "select") {
      return (
        <Control
          key={key}
          label={field.label}
          required={field.required}
          hint={field.hint}
          error={fieldErrors[field.name]}
          fullWidth={field.fullWidth}
        >
          <select
            className="select"
            value={String(value ?? "")}
            onChange={(event) => updateField(field, event.target.value)}
          >
            <option value="">{field.placeholder ?? (field.nullable ? "None" : "Select…")}</option>
            {options.map((option) => (
              <option key={String(option.value)} value={String(option.value)}>
                {option.label}
              </option>
            ))}
          </select>
        </Control>
      );
    }

    if (field.kind === "textarea") {
      return (
        <Control
          key={key}
          label={field.label}
          required={field.required}
          hint={field.hint}
          error={fieldErrors[field.name]}
          fullWidth={field.fullWidth}
        >
          <textarea
            className="textarea"
            value={String(value ?? "")}
            placeholder={field.placeholder}
            onChange={(event) => updateField(field, event.target.value)}
          />
        </Control>
      );
    }

    const inputType =
      field.kind === "email"
        ? "email"
        : field.kind === "number"
          ? "number"
          : field.kind === "date"
            ? "date"
            : field.kind === "time"
              ? "time"
              : "text";

    return (
      <Control
        key={key}
        label={field.label}
        required={field.required}
        hint={field.hint}
        error={fieldErrors[field.name]}
        fullWidth={field.fullWidth}
      >
        <input
          className="input"
          type={inputType}
          value={String(value ?? "")}
          placeholder={field.placeholder}
          min={field.min}
          max={field.max}
          step={field.step}
          onChange={(event) => updateField(field, event.target.value)}
        />
      </Control>
    );
  }

  return (
    <form onSubmit={submit}>
      {created ? (
        <div className="alert success">
          <div>
            <strong>
              {entity.singular.charAt(0).toUpperCase() + entity.singular.slice(1)} created
              {created.id !== undefined ? ` (#${String(created.id)})` : ""}.
            </strong>{" "}
            It is available in the pickers now. Existing rosters keep their current entries
            until you regenerate or validate the month.
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setValues(initialValues(entity));
                  setCreated(null);
                }}
              >
                Add another
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ErrorAlert error={error} />

      {missingOptions.length > 0 ? (
        <div className="alert info">
          <div>
            <strong>Missing prerequisites.</strong> No options for{" "}
            {missingOptions.map((field) => field.label.toLowerCase()).join(", ")}. Create the
            parent record first (for example a calendar before a brand).
          </div>
        </div>
      ) : null}

      <div className="form-grid">{visibleFields.map(renderControl)}</div>

      <div className="form-actions">
        <button
          className="btn primary"
          type="submit"
          disabled={saving || missingOptions.length > 0}
        >
          {saving ? "Saving…" : `Create ${entity.singular}`}
        </button>
        <span className="mono muted small">POST /api/{entity.endpoint}/</span>
      </div>
    </form>
  );
}
