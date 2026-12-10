import type { ReactNode } from "react";
import { ErrorNotice } from "./ErrorNotice";

export function LoadingState() {
  return (
    <div className="panel async-state" role="status" aria-live="polite" aria-busy="true">
      <span className="skeleton-line skeleton-line-short" aria-hidden="true" />
      <span className="skeleton-line" aria-hidden="true" />
      <span className="skeleton-line skeleton-line-medium" aria-hidden="true" />
      <span className="sr-only">Carregando seus dados…</span>
    </div>
  );
}

export function ErrorState({ error, retry }: { error: Error; retry: () => unknown }) {
  return (
    <div className="panel async-state">
      <ErrorNotice message={error.message} />
      <button type="button" className="button button-secondary" onClick={retry}>
        Tentar novamente
      </button>
    </div>
  );
}

export function AsyncState({
  pending,
  error,
  retry,
  children,
}: {
  pending: boolean;
  error?: Error | null;
  retry: () => unknown;
  children: ReactNode;
}) {
  if (pending) return <LoadingState />;
  if (error) return <ErrorState error={error} retry={retry} />;
  return <>{children}</>;
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="form-notice" role="status">
      {children}
    </p>
  );
}
