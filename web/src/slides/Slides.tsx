import { useState } from "react";
import { api } from "../api/client";
import type { SessionDetail } from "../api/types";
import { useSessions } from "../store/useSessions";
import { Icon } from "../ui/Icon";

const ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";

// Slides: images or PDF pages, each paired with a part of the talk (kept from Round 2, in the mock's style).
export function Slides({ detail }: { detail: SessionDetail }): React.ReactElement {
  const { session, assets, segment_assets, latest_flow } = detail;
  const readOnly = session.is_demo === 1;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reload = () => useSessions.getState().openSession(session.id);

  const upload = async (files: File[]): Promise<void> => {
    if (readOnly || files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      let prepared: File[] = [];
      for (const file of files) {
        if (file.type === "application/pdf") {
          const { pdfToPngFiles } = await import("../lib/pdf");
          prepared = [...prepared, ...(await pdfToPngFiles(file)).map((page) => page.file)];
        } else prepared = [...prepared, file];
      }
      if (assets.length + prepared.length > 30) throw new Error("A talk can have at most 30 slides.");
      await api.uploadAssets(session.id, prepared);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const partFor = (assetId: string): string => segment_assets.find((row) => row.asset_id === assetId)?.segment_id ?? "";

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="block">
        <div className="block-h"><h3>Slides</h3><span className="faint" style={{ fontSize: 13 }}>{assets.length ? `${assets.length} slide${assets.length > 1 ? "s" : ""}` : "Optional"}</span></div>
        <p className="muted" style={{ fontSize: 14, marginTop: -4 }}>What you show while you talk. Each slide pairs with a part, and appears beside it when you practise.</p>
        {!readOnly && (
          <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void upload(Array.from(e.dataTransfer.files)); }}>
            <input type="file" accept={ACCEPT} multiple disabled={busy} onChange={(e) => void upload(Array.from(e.target.files ?? []))} />
            <Icon name="upload" size="lg" />
            <strong>{busy ? "Adding your slides…" : "Drop your slides here, or choose"}</strong>
            <span>Images or a PDF of your deck. A PDF keeps it looking right.</span>
          </label>
        )}
        {error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span></div>}
        {assets.length === 0 && readOnly && <p className="muted">This sample has no slides.</p>}
        {assets.length > 0 && (
          <div className="slide-grid">
            {assets.map((asset, i) => (
              <article className="slide-card" key={asset.id}>
                <img src={api.assetUrl(asset.id)} alt={asset.label ?? asset.filename} />
                <strong>{i + 1}. {asset.label || `Slide ${i + 1}`}</strong>
                {latest_flow && (
                  <select className="input" aria-label={`Part for slide ${i + 1}`} disabled={readOnly} value={partFor(asset.id)}
                    onChange={(e) => {
                      const previous = partFor(asset.id);
                      const next = e.target.value;
                      void (async () => {
                        if (previous) await api.assignAsset(session.id, previous, null);
                        if (next) await api.assignAsset(session.id, next, asset.id);
                        await reload();
                      })();
                    }}>
                    <option value="">Not paired with a part</option>
                    {latest_flow.flow.segments.map((s, k) => <option key={s.id} value={s.id}>Part {k + 1} · {s.title}</option>)}
                  </select>
                )}
                {!readOnly && <button type="button" className="btn sm danger" onClick={() => void api.deleteAsset(asset.id).then(reload)}><Icon name="trash" size="sm" /> Delete</button>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
