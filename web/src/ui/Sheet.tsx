import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

// The mock's sheet: a centred dialog on desktop, a bottom sheet on mobile (app.css).
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = ref.current?.querySelector<HTMLElement>("input, textarea, .opt.on, [data-close]");
    first?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" ref={ref} onClick={(event) => event.stopPropagation()}>
        <div className="sh-h">
          <h2 id="sh-t">{title}</h2>
          <button className="icon-btn" type="button" aria-label="Close" data-close onClick={onClose}><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
