import { useEffect } from "react";
import { create } from "zustand";

type Toast = { id: number; message: string; action?: { label: string; run: () => void } };
type ToastState = { toasts: Toast[]; push: (message: string, action?: Toast["action"], ms?: number) => void; drop: (id: number) => void };

let next = 1;
export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (message, action, ms = 3500) => {
    const id = next++;
    set({ toasts: [...get().toasts.slice(-2), { id, message, action }] });
    window.setTimeout(() => get().drop(id), ms);
  },
  drop: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = (message: string, action?: Toast["action"], ms?: number): void => useToasts.getState().push(message, action, ms);

// The mock's toasts: under the header, never over the dock or the stage controls.
export function Toasts({ status, clearStatus }: { status: string; clearStatus: () => void }): React.ReactElement {
  const { toasts, drop } = useToasts();
  useEffect(() => {
    if (!status) return;
    toast(status);
    clearStatus();
  }, [status, clearStatus]);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <span>{t.message}</span>
          {t.action && <button type="button" onClick={() => { t.action?.run(); drop(t.id); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}
