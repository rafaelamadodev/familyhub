import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
type Request = { title: string; description: string; confirmLabel?: string; resolve: (value: boolean) => void };
const ConfirmContext = createContext<((request: Omit<Request, "resolve">) => Promise<boolean>) | null>(null);
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const confirm = useCallback((next: Omit<Request, "resolve">) => new Promise<boolean>((resolve) => setRequest({ ...next, resolve })), []);
  const finish = (value: boolean) => { request?.resolve(value); setRequest(null); };
  return <ConfirmContext.Provider value={confirm}>{children}{request && <ConfirmDialog title={request.title} description={request.description} confirmLabel={request.confirmLabel} onCancel={() => finish(false)} onConfirm={() => finish(true)} />}</ConfirmContext.Provider>;
}
export function useConfirm() { const confirm = useContext(ConfirmContext); if (!confirm) throw new Error("useConfirm must be used inside ConfirmProvider"); return confirm; }
