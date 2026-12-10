export function EmptyState({
  title,
  description,
  action,
  onAction,
}: {
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <section className="empty-state">
      <span>✦</span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action && <button className="button button-primary" onClick={onAction}>＋ {action}</button>}
    </section>
  );
}
