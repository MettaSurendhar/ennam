import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { Flow as FlowData } from "../api/types";
import { LengthCard } from "../draft/LengthCard";
import { estSecs, pad2, roleLabel } from "../talk/model";
import { Icon } from "../ui/Icon";
import { HearButton } from "../ui/HearButton";
import { stopSpeaking, toggleSpeak } from "../ui/speak";
import { LegendRows, LegendSheet } from "./Legend";
import { Lines } from "./Lines";
import { ensureMarks } from "./marks";
import { useSessions } from "../store/useSessions";

// The marked talk before you rehearse (K8, DESIGN.md §8), from the mock's Flow view.
export function Flow({ talkId, flow }: { talkId: string; flow: FlowData }): React.ReactElement {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"full" | "key">("full");
  const [legend, setLegend] = useState(false);
  useEffect(() => stopSpeaking, []);
  // Opened from the steps, not from Practise the flow: unmarked parts still get their marks.
  const readOnly = useSessions((s) => s.active?.session.is_demo === 1);
  useEffect(() => { void ensureMarks(talkId, flow, readOnly); }, [talkId]);
  const rehearse = (part?: string) => navigate(`/talk/${talkId}/rehearse${part ? `?part=${part}` : ""}`);
  const allText = flow.segments.map((s) => s.text).join(" ");
  // "Listen to it" on Your talk opens here with ?hear=1: the whole talk starts playing at once.
  const [query, setQuery] = useSearchParams();
  useEffect(() => {
    if (query.get("hear") !== "1") return;
    toggleSpeak("flow-all", allText, "talk");
    setQuery({}, { replace: true });
  }, []);

  return (
    <div className="split">
      <div className="doc">
        <div className="legend-strip"><span><b className="st">stress</b></span><span><span className="sl">slow</span></span><span>new line = short pause</span><span><i className="pulli" /> breathe, look up</span><button type="button" className="btn sm ghost" onClick={() => setLegend(true)}><Icon name="info" size="sm" /> More</button></div>
        <section className="paper score">
          <div className="doc-h">
            <div><h2>Flow</h2><p className="muted">How to say it. Read it aloud once, then rehearse.</p></div>
            <div className="row">
              <div className="seg" role="group" aria-label="View">
                <button type="button" className={mode === "full" ? "on" : ""} aria-pressed={mode === "full"} onClick={() => setMode("full")}>Full script</button>
                <button type="button" className={mode === "key" ? "on" : ""} aria-pressed={mode === "key"} onClick={() => setMode("key")}>Key words</button>
              </div>
              <button type="button" className="icon-btn" aria-label="What the marks mean" title="What the marks mean" onClick={() => setLegend(true)}><Icon name="info" /></button>
            </div>
          </div>
          <div className="thread">
            {flow.segments.map((segment, i) => {
              const role = roleLabel(segment);
              return (
                <article className="part" key={segment.id}>
                  <span className="knot" />
                  <header className="ph">
                    <span className="pn">{pad2(i + 1)}</span>
                    {role && <span className="role" data-r={role}>{role}</span>}
                    <h3>{segment.title}</h3>
                    <span className="pt">~{estSecs(segment.text)}s</span>
                    <span className="ptools always">
                      <HearButton id={`flow-${segment.id}`} use="part" text={segment.text} what={`part ${i + 1}`} />
                      <button type="button" className="tbtn you" title="Rehearse this part" onClick={() => rehearse(segment.id)}><Icon name="mic" size="sm" /><span className="only-d">Rehearse</span></button>
                    </span>
                  </header>
                  {segment.delivery.cue && <p className="direction cue-note"><span className="cue-tag" title="How to say it"><Icon name="speak" size="sm" /><span className="sr-only">Delivery: </span></span><span>{segment.delivery.cue}</span></p>}
                  <Lines text={segment.text} mode={mode} />
                </article>
              );
            })}
          </div>
        </section>
        <div className="sticky-foot dup">
          <HearButton id="flow-all" use="talk" text={allText} label="Hear it all" className="btn lg" what="the whole talk" stop={false} />
          <button type="button" className="btn voice lg" onClick={() => rehearse()}><Icon name="mic" /> Start rehearsal</button>
        </div>
      </div>
      <aside className="panel" aria-label="How to read the marks">
        <div className="pcard"><div className="pc-h"><span className="eyebrow">Reading the marks</span><button type="button" className="btn sm ghost" onClick={() => setLegend(true)}>More</button></div><LegendRows /></div>
        <LengthCard flow={flow} />
        <HearButton id="flow-all" use="talk" text={allText} label="Hear the whole talk" className="btn lg w100" what="the whole talk" stop={false} />
        <button type="button" className="btn voice lg w100" onClick={() => rehearse()}><Icon name="mic" /> Start rehearsal</button>
      </aside>
      {legend && <LegendSheet onClose={() => setLegend(false)} />}
    </div>
  );
}
