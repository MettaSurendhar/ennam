import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TOUR_DEMO_ID } from "../lib/demos";

export type TourStep = { target: string; path: string; title: string; description: string };

// The guided demo tour: each step spotlights one control; clicking it moves on.
export const TOUR_STEPS: TourStep[] = [
  { target: "record-talk", path: "/", title: "Start with your voice", description: "Tap the big pink mic to continue. The tour opens a saved sample talk instead, so you can follow along without a microphone or an API key." },
  { target: "draft-step", path: `/talk/${TOUR_DEMO_ID}/prepare`, title: "Review the brief", description: "This is the sample's spoken brief, in Tamil and English. Click Draft in the steps to see the talk Ennam made from it." },
  { target: "slides-tab", path: `/talk/${TOUR_DEMO_ID}/draft`, title: "Shape it into a talk", description: "Each part has a job, a coaching note and a length. Click Files to see your material and slides." },
  { target: "rehearse-tab", path: `/talk/${TOUR_DEMO_ID}/slides`, title: "Your files", description: "Your material and slides, in one place; slides pair with parts of the talk. Click Rehearse in the steps when you're ready to practise." },
  { target: "rehearse-play", path: `/talk/${TOUR_DEMO_ID}/rehearse`, title: "Rehearse while Ennam listens", description: "Click the marigold button to start. Ennam listens: words turn gold as you say them and red if you skip them." },
];

type Box = { top: number; left: number; width: number; height: number; cardTop: number; cardLeft: number };

export function Tour({ step, onBack, onNext, onSkip }: { step: number; onBack: () => void; onNext: () => void; onSkip: () => void }): React.ReactElement {
  const card = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const current = TOUR_STEPS[step]!;
  const last = step === TOUR_STEPS.length - 1;

  useLayoutEffect(() => {
    let focused: HTMLElement | null = null;
    const place = () => {
      const target = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour-target="${current.target}"]`))
        .find((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; });
      if (!target) { setBox(null); return; }
      if (target !== focused) { focused = target; target.focus({ preventScroll: true }); }
      const b = target.getBoundingClientRect();
      const cb = card.current?.getBoundingClientRect();
      const width = cb?.width ?? Math.min(420, window.innerWidth - 24);
      const height = cb?.height ?? 200;
      const below = b.bottom + 12;
      setBox({
        top: b.top - 4, left: b.left - 4, width: b.width + 8, height: b.height + 8,
        cardTop: below + height <= window.innerHeight - 12 ? below : Math.max(12, b.top - height - 12),
        cardLeft: Math.min(Math.max(12, b.left + b.width / 2 - width / 2), window.innerWidth - width - 12),
      });
    };
    place();
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { observer.disconnect(); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [current.target]);

  return createPortal(
    <>
      {box && <div className="tour-spot" aria-hidden="true" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} />}
      <aside ref={card} className="tour" role="region" aria-label="Guided demo tour" style={box ? { top: box.cardTop, left: box.cardLeft, transform: "none" } : undefined}>
        <p className="eyebrow" aria-live="polite">Step {step + 1} of {TOUR_STEPS.length}</p>
        <h2>{current.title}</h2>
        <p>{current.description}</p>
        <div className="spread">
          <button type="button" className="btn sm ghost" onClick={onSkip}>Skip tour</button>
          <div className="row">
            <button type="button" className="btn sm" onClick={onBack} disabled={step === 0}>Back</button>
            <button type="button" className="btn sm primary" onClick={onNext}>{last ? "Finish" : "Next"}</button>
          </div>
        </div>
      </aside>
    </>,
    document.body,
  );
}
