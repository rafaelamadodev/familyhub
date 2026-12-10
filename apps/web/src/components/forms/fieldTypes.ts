export type FieldOption = { value: string; label: string };

export type Field = {
  name: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "date"
    | "datetime-local"
    | "month"
    | "email"
    | "password"
    | "select"
    | "checkbox"
    | "weekdays"
    | "multiselect";
  required?: boolean;
  options?: FieldOption[];
  min?: number;
  max?: number;
  maxLength?: number;
  step?: string;
  hint?: string;
};

export type Values = Record<string, string | number | boolean | string[] | null>;
