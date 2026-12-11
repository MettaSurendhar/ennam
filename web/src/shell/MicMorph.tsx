import type React from "react";

// Home's big mic, alive: the mic drips into Ennam's mark (Unwind), the mark unwinds into a thread, and the thread
// folds back into the mic. Drawn with stroke-dashoffset in kumkum.css (.morph), so no animation library. Hover,
// focus or "reduce motion" show the plain mic. Decorative: the button around it carries the name.
export function MicMorph(): React.ReactElement {
  return (
    <svg className="morph" viewBox="0 0 64 64" aria-hidden="true">
      <g className="m-mic" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <rect pathLength={100} x="25" y="11" width="14" height="24" rx="7" />
        <path pathLength={100} d="M18 29a14 14 0 0 0 28 0" />
        <path pathLength={100} d="M32 43v8M25 51h14" />
      </g>
      <circle className="m-drop" cx="32" cy="38" r="3" fill="currentColor" />
      <path className="m-mark" pathLength={100} transform="translate(-7 -4) scale(1.5)" d="M16 24a2.5 2.5 0 0 1 5 0a5 5 0 0 1-10 0a7.5 7.5 0 0 1 15 0q2.5-6.5 5 0t5 0t5 0"
        fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path className="m-thread" pathLength={100} d="M14 32h36" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}
