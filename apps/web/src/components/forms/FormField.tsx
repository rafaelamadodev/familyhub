import type { ChangeEvent } from "react";
import type { Field, Values } from "./fieldTypes";

type FormFieldProps = {
  field: Field;
  value: Values[string];
  onChange: (value: Values[string]) => void;
};

function WeekdayField({ field, value, onChange }: FormFieldProps) {
  const selected = Array.isArray(value) ? value : [];
  return (
    <fieldset className="weekday-field">
      <legend>{field.label}</legend>
      {field.hint && <small>{field.hint}</small>}
      <div className="weekday-options">
        {field.options?.map((option) => (
          <label key={option.value}>
            <input
              type="checkbox"
              name={`${field.name}-${option.value}`}
              checked={selected.includes(option.value)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, option.value]
                    : selected.filter((day) => day !== option.value),
                )
              }
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SelectField({ field, value, onChange }: FormFieldProps) {
  const selected = Array.isArray(value) ? value : [];
  return field.type === "multiselect" ? (
    <select
      multiple
      name={field.name}
      value={selected}
      onChange={(event) => onChange(Array.from(event.target.selectedOptions).map((option) => option.value))}
    >
      {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  ) : (
    <select
      name={field.name}
      required={field.required}
      value={String(value ?? "")}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Selecione</option>
      {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  );
}

function InputField({ field, value, onChange }: FormFieldProps) {
  const handleInput = (event: ChangeEvent<HTMLInputElement>) =>
    onChange(field.type === "number" ? (event.target.value === "" ? null : Number(event.target.value)) : event.target.value);
  if (field.type === "checkbox") {
    return <input type="checkbox" name={field.name} checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />;
  }
  return (
    <input
      type={field.type ?? "text"}
      name={field.name}
      value={String(value ?? "")}
      required={field.required}
      min={field.min}
      max={field.max}
      step={field.step}
      maxLength={field.maxLength ?? (field.type === "password" ? 128 : 2000)}
      autoComplete={field.type === "password" ? "current-password" : field.type === "email" ? "email" : undefined}
      onChange={handleInput}
    />
  );
}

export function FormField({ field, value, onChange }: FormFieldProps) {
  if (field.type === "weekdays") return <WeekdayField field={field} value={value} onChange={onChange} />;
  return (
    <label>
      {field.label}
      {field.type === "textarea" ? (
        <textarea
          name={field.name}
          maxLength={field.maxLength ?? 2000}
          value={String(value ?? "")}
          required={field.required}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : field.type === "select" || field.type === "multiselect" ? (
        <SelectField field={field} value={value} onChange={onChange} />
      ) : (
        <InputField field={field} value={value} onChange={onChange} />
      )}
      {field.hint && <small>{field.hint}</small>}
    </label>
  );
}
