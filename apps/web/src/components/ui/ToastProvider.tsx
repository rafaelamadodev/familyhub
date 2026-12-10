import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { ToastMessage } from "./ToastMessage";

type Toast = { id: number; kind: "success" | "error"; title: string; message: string };
type ToastContextValue = { success: (title: string, message: string) => void; error: (title: string, message: string) => void };
const ToastContext = createContext<ToastContextValue | null>(null);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast["kind"], title: string, message: string) => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current.slice(-2), { id, kind, title, message }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 5000);
  }, []);
  const value = useMemo(() => ({ success: (title: string, message: string) => push("success", title, message), error: (title: string, message: string) => push("error", title, message) }), [push]);
  return <ToastContext.Provider value={value}>{children}<div className="toast-stack" aria-live="polite">{items.map((item) => <ToastMessage key={item.id} {...item} onDismiss={() => setItems((current) => current.filter((toast) => toast.id !== item.id))} />)}</div></ToastContext.Provider>;
}
export function useToast() { const context = useContext(ToastContext); if (!context) throw new Error("useToast must be used inside ToastProvider"); return context; }
