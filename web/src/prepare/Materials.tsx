import { useRef, useState } from "react";
import { api, ApiClientError } from "../api/client";
import type { Material } from "../api/types";
import { useSessions } from "../store/useSessions";
import { Icon } from "../ui/Icon";
import { ACCEPT, budgetNote, kindOf, MAX_FILES, pdfText, readLine, TYPE_LABEL } from "./materialFiles";

// The "Material" block on Prepare (the mock's Prepare, K1): the speaker's files, read for the draft.
export function Materials({ talkId, materials, readOnly }: { talkId: string; materials: Material[]; readOnly: boolean }): React.ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const room = MAX_FILES - materials.length;

  const add = async (files: File[]): Promise<void> => {
    setError(null);
    if (files.length > room) setError(`A talk can have ${MAX_FILES} files. Ennam took the first ${room}.`);
    for (const file of files.slice(0, Math.max(0, room))) {
      const type = kindOf(file.name);
      if (!type) { setError(`Ennam can't read ${file.name}. Add a PDF, PowerPoint, Word, Markdown, text or image file.`); continue; }
      setReading(file.name);
      try {
        if (type.read === "server") await api.uploadMaterial(talkId, file);
        else await api.addMaterialText(talkId, { name: file.name, kind: type.kind as "pdf" | "md" | "txt", text: type.kind === "pdf" ? await pdfText(file) : await file.text() });
      } catch (e) {
        setError(e instanceof ApiClientError && e.code === "KEY_NOT_SET"
          ? "Reading images needs an AI key. Add your keys to .env and restart, or add a PDF or text file."
          : e instanceof Error ? `${file.name}: ${e.message}` : `Ennam couldn't read ${file.name}.`);
      }
    }
    setReading(null);
    await useSessions.getState().openSession(talkId);
  };

  const remove = async (material: Material): Promise<void> => {
    await api.deleteMaterial(talkId, material.id);
    await useSessions.getState().openSession(talkId);
    useSessions.setState({ status: `Removed ${material.name}` });
  };

  const note = budgetNote(materials);
  return (
    <div className="block">
      <div className="block-h"><h3>Material</h3><span className="faint" style={{ fontSize: 13 }}>Optional</span></div>
      <p className="muted" style={{ fontSize: 14, marginTop: -4 }}>What Ennam reads to write your talk: a résumé, a report, your notes.</p>
      {materials.length > 0 && (
        <div style={{ display: "grid", gap: 8 }}>
          {materials.map((m) => (
            <div className="file" key={m.id}>
              <span className={`ftype${m.kind === "pptx" ? " pptx" : ""}`}>{TYPE_LABEL[m.kind]}</span>
              <div style={{ flex: 1 }}><strong>{m.name}</strong><small>{readLine(m)}</small></div>
              {!readOnly && <button type="button" className="icon-btn" aria-label={`Remove ${m.name}`} onClick={() => void remove(m)}><Icon name="trash" size="sm" /></button>}
            </div>
          ))}
          <p className="note"><Icon name="check" size="sm" /><span>Ennam read the text in your files. It uses only these facts and what you tell it.</span></p>
          {note && <p className="note"><Icon name="info" size="sm" /><span>{note}</span></p>}
        </div>
      )}
      {readOnly && materials.length === 0 && <p className="faint" style={{ fontSize: 14 }}>No files for this sample.</p>}
      {!readOnly && room > 0 && (
        <>
          <button type="button" className="drop" style={over ? { borderColor: "var(--ink-3)", background: "var(--surface-2)" } : undefined}
            disabled={reading !== null} onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); }}>
            {reading ? <><span className="spin" /><strong>Reading {reading}…</strong></> : <><Icon name="upload" size="lg" /><strong>Drop files here or choose</strong></>}
            <span>PDF, PowerPoint, Word, Markdown, text or an image · up to {MAX_FILES}</span>
          </button>
          <input ref={input} type="file" hidden multiple accept={ACCEPT} aria-label="Add material"
            onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void add(files); }} />
          <p className="faint" style={{ fontSize: 13 }}>PDF, Markdown and text are read in your browser. PowerPoint and Word are read on Ennam's server; images go to Groq to be read. Only the text is kept.</p>
        </>
      )}
      {error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span></div>}
    </div>
  );
}
