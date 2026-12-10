type FormActionsProps = {
  pending: boolean;
  submitLabel: string;
  onCancel?: () => void;
};

export function FormActions({ pending, submitLabel, onCancel }: FormActionsProps) {
  return (
    <div className="actions">
      <button type="submit" className="button button-primary" disabled={pending}>
        {pending ? "Salvando…" : submitLabel}
      </button>
      {onCancel && (
        <button type="button" className="button button-secondary" onClick={onCancel}>
          Cancelar
        </button>
      )}
    </div>
  );
}
