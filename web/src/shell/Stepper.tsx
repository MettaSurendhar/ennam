import type { Tab } from "./tabs";

type Step = { label: string; tab: Tab | null; tourTarget?: string };

// The journey (PRODUCT.md). Flow (K8) and Report (K5) open once they're built; until then they're shown, not clickable.
const STEPS: Step[] = [
  { label: "Prepare", tab: "Prepare" },
  { label: "Draft", tab: "Draft" },
  { label: "Flow", tab: null },
  { label: "Rehearse", tab: "Rehearse", tourTarget: "rehearse-tab" },
  { label: "Report", tab: null },
];

export function Stepper({ tab, setTab, hasTalk }: { tab: Tab; setTab: (tab: Tab) => void; hasTalk: boolean }): React.ReactElement {
  const current = STEPS.findIndex((step) => step.tab === tab);
  return (
    <nav className="stepper" aria-label="Talk steps">
      <ol>
        {STEPS.map((step, index) => {
          const state = index === current ? "now" : current >= 0 && index < current ? "done" : "next";
          const available = step.tab !== null && (hasTalk || step.tab === "Prepare");
          return (
            <li key={step.label} className={`step ${state}`}>
              <button
                type="button"
                disabled={!available}
                aria-current={index === current ? "step" : undefined}
                title={step.tab ? undefined : "Coming soon"}
                data-tour-target={step.tourTarget}
                onClick={() => step.tab && setTab(step.tab)}
              >
                <span className="step-dot" aria-hidden="true" />
                <span className="step-label">{step.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
