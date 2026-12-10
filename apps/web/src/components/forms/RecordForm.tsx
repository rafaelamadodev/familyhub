import { useRef, useState } from "react";
import { FormField } from "./FormField";
import { FormActions } from "./FormActions";
import type { Field, Values } from "./fieldTypes";
export type { Field, Values } from "./fieldTypes";
export function RecordForm({
  fields,
  initial = {},
  onSubmit,
  submitLabel = "Salvar",
  onCancel,
}: {
  fields: Field[];
  initial?: Values;
  onSubmit: (values: Values) => Promise<unknown>;
  submitLabel?: string;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<Values>(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const change = (name: string, value: Values[string]) =>
    setValues((previous) => ({ ...previous, [name]: value }));
  return (
    <form
      ref={formRef}
      className="form-stack"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        try {
          const data: Values = {};
          for (const field of fields)
            data[field.name] =
              values[field.name] ??
              (field.type === "checkbox"
                ? false
                : field.type === "multiselect" || field.type === "weekdays"
                  ? []
                  : field.type === "number"
                    ? null
                    : "");
          await onSubmit(data);
        } catch (error) {
          setError(error instanceof Error ? error.message : "Não foi possível salvar");
          requestAnimationFrame(() => {
            (formRef.current?.querySelector(":invalid") as HTMLElement | null)?.focus();
          });
        } finally {
          setPending(false);
        }
      }}
    >
      {fields.map((field) => (
        <FormField
          key={field.name}
          field={field}
          value={values[field.name]}
          onChange={(value) => change(field.name, value)}
        />
      ))}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <FormActions pending={pending} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}
