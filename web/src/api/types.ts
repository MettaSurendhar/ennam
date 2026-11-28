export type Session = {
  id: string;
  client_id: string | null;
  title: string;
  mode: "presentation" | "post";
  target_seconds: number | null;
  is_demo: number;
  created_at: string;
  updated_at: string;
};

export type Message = {
  id: string;
  session_id: string;
  role: "user" | "assistant" | "system";
  kind: "transcript" | "instruction" | "flow" | "rehearsal" | "error" | "note";
  content: string;
  meta_json: string | null;
  created_at: string;
};

export type Segment = {
  id: string;
  kind: "opening" | "point" | "closing";
  title: string;
  text: string;
  slide_hint: number | null;
  delivery: { pace: "slow" | "normal" | "fast"; cue: string };
};

export type Flow = {
  title: string;
  language: "en";
  target_seconds: number | null;
  segments: Segment[];
  questions: string[];
  flags: { segment_id: string; note: string }[];
};

export type FlowVersion = {
  id: string;
  session_id: string;
  version: number;
  flow_json: string;
  created_by: "llm" | "user" | "demo" | "restore";
  message_id: string | null;
  created_at: string;
};

export type Asset = {
  id: string;
  session_id: string;
  kind: "image" | "pdf_page" | "pptx_image";
  filename: string;
  stored_name: string;
  mime: string;
  width: number | null;
  height: number | null;
  position: number;
  label: string | null;
  created_at: string;
};

export type SessionDetail = {
  session: Session;
  messages: Message[];
  latest_flow: (FlowVersion & { flow: Flow }) | null;
  assets: Asset[];
  segment_assets: { session_id: string; segment_id: string; asset_id: string }[];
  last_rehearsals: unknown[];
};
