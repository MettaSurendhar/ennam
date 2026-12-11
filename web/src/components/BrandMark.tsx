import { useId } from "react";
import type React from "react";

// Unwind: one line, drawn like a kolam, that starts as a spiral (a thought) and unwinds into a
// sound wave (the talk). While Ennam listens, the line draws itself (kumkum.css, .listening).
export function BrandMark({ size = 34 }: { size?: number }): React.ReactElement {
  const id = `mark${useId().replace(/:/g, "")}`;
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--logo-a)" }} />
          <stop offset="1" style={{ stopColor: "var(--logo-b)" }} />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#${id})`} />
      <path className="draw" pathLength={100} d="M16 24a2.5 2.5 0 0 1 5 0a5 5 0 0 1-10 0a7.5 7.5 0 0 1 15 0q2.5-6.5 5 0t5 0t5 0"
        fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
