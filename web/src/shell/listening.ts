import { useEffect } from "react";

/** While `on`, the page carries a `listening` mark, so the logo draws itself (kumkum.css). */
export function useListeningMark(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    root.classList.add("listening");
    return () => root.classList.remove("listening");
  }, [on]);
}
