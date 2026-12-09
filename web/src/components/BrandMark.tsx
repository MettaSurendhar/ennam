import type React from "react";

// The kolam loop around two dots: two thoughts joined into one line (DESIGN.md §3).
export function BrandMark({ size = 34 }: { size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="var(--primary)" />
      <path d="M17 17c-2.8-5.6-9.6-5.6-9.6 0s6.8 5.6 9.6 0 9.6-5.6 9.6 0-6.8 5.6-9.6 0z"
        fill="none" stroke="var(--you)" strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="11.7" cy="17" r="1.7" fill="var(--on-primary)" />
      <circle cx="22.3" cy="17" r="1.7" fill="var(--on-primary)" />
    </svg>
  );
}

export function BrandLogo({
  variant = "name",
  className = "",
}: {
  variant?: "name" | "mark";
  className?: string;
}): React.ReactElement {
  return (
    <span className={`brand-logo brand-logo-${variant} ${className}`.trim()} role="img" aria-label="Ennam (எண்ணம்)">
      <BrandMark size={variant === "mark" ? 28 : 34} />
      {variant === "name" && <span className="brand-wordmark" aria-hidden="true">ennam</span>}
    </span>
  );
}
