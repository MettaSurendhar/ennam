// Listening through Deepgram's live streaming (REHEARSAL.md §4.2). Same contract as the browser
// listener. The mic streams straight to Deepgram over a WebSocket opened with a short-lived token
// from our server. The run's audio is also kept in memory, for the careful pass after Stop; it is
// never saved, and is dropped once the report is made.
import { api, ApiClientError } from "../api/client";
import { LiveTranscript, listenAddress } from "./deepgramResults";
import { MicError, openMic, toPcm16, type Mic } from "./mic";
import { LISTEN_MESSAGES, type ListenError, type Listener, type ListenState } from "./speech";

export const DEEPGRAM_KEY_MESSAGE = "No Deepgram key is set on the server, so Ennam is using the browser's listening.";
const DEEPGRAM_CONNECT_MESSAGE = "Deepgram couldn't connect, so Ennam is using the browser's listening.";
const DEEPGRAM_LOST_MESSAGE = "The connection to Deepgram dropped, so Ennam is using the browser's listening.";
const KEEP_ALIVE_MS = 4000; // Deepgram closes a connection after about 12 s with no audio
const STOP_WAIT_MS = 3000;

export function createDeepgramListener(opts: {
  terms: string[];
  onText: (text: string, finalText: string) => void;
  onState: (state: ListenState) => void;
  onError: (kind: ListenError, message: string) => void;
}): Listener & { recording(): ArrayBuffer[]; discard(): void; lag(): number | null } {
  let mic: Mic | null = null;
  let socket: WebSocket | null = null;
  let keepAlive: ReturnType<typeof setInterval> | null = null;
  let capturing = false;
  let paused = false;
  let ended = false;
  let opened = false;
  const transcript = new LiveTranscript();
  let chunks: ArrayBuffer[] = []; // 16 kHz 16-bit PCM, exactly what was streamed
  let sentMs = 0; // audio streamed so far
  let heardToMs: number | null = null; // the end of the last word Deepgram has sent back

  const send = (data: string | ArrayBuffer): void => { if (socket?.readyState === WebSocket.OPEN) socket.send(data); };
  const control = (type: "KeepAlive" | "Finalize" | "CloseStream"): void => send(JSON.stringify({ type }));

  const release = (): void => {
    capturing = false;
    if (keepAlive !== null) clearInterval(keepAlive);
    keepAlive = null;
    mic?.close();
    mic = null;
  };

  const fail = (kind: ListenError, message: string): void => {
    if (ended) return;
    ended = true;
    release();
    socket?.close();
    chunks = [];
    opts.onError(kind, message);
  };

  const onMessage = (event: MessageEvent): void => {
    if (typeof event.data !== "string") return;
    let message: unknown;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    const end = transcript.lastEndMs(message);
    if (end !== null) heardToMs = Math.max(heardToMs ?? 0, end);
    if (!transcript.apply(message)) return;
    opts.onText(transcript.text(), transcript.finalText());
  };

  const connect = async (): Promise<void> => {
    try {
      mic = await openMic((samples) => {
        if (!capturing) return;
        const pcm = toPcm16(samples);
        chunks.push(pcm);
        sentMs += (samples.length / 16000) * 1000;
        send(pcm);
      });
    } catch (error) {
      const kind = error instanceof MicError ? error.kind : "other";
      fail(kind, LISTEN_MESSAGES[kind]);
      return;
    }
    let grant: Awaited<ReturnType<typeof api.deepgramToken>>;
    try {
      grant = await api.deepgramToken();
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "KEY_NOT_SET") fail("other", DEEPGRAM_KEY_MESSAGE);
      else if (error instanceof ApiClientError) fail("other", `Deepgram couldn't start: ${error.message} Ennam is using the browser's listening.`);
      else fail("network", LISTEN_MESSAGES.network);
      return;
    }
    if (ended) { release(); return; }
    // Browsers can't set headers on a WebSocket: Deepgram takes the token as the subprotocol.
    const ws = new WebSocket(listenAddress(grant, opts.terms), ["bearer", grant.token]);
    socket = ws;
    ws.onopen = () => {
      opened = true;
      if (ended) { ws.close(); return; }
      capturing = !paused;
      keepAlive = setInterval(() => { if (!capturing) control("KeepAlive"); }, KEEP_ALIVE_MS);
      opts.onState(paused ? "paused" : "listening");
    };
    ws.onmessage = onMessage;
    ws.onclose = () => { if (!ended) fail("network", opened ? DEEPGRAM_LOST_MESSAGE : DEEPGRAM_CONNECT_MESSAGE); };
  };

  return {
    start() {
      opts.onState("starting");
      void connect();
    },
    pause() {
      paused = true;
      capturing = false;
      control("Finalize"); // settle the words said just before the pause
      opts.onState("paused");
    },
    resume() {
      if (ended) return;
      paused = false;
      capturing = socket?.readyState === WebSocket.OPEN;
      opts.onState("listening");
    },
    async stop() {
      if (ended) { opts.onState("stopped"); return; }
      ended = true;
      release();
      const ws = socket;
      if (ws?.readyState === WebSocket.OPEN) {
        // Deepgram sends what is left, then closes: the last words count in the score.
        await new Promise<void>((resolve) => {
          const done = setTimeout(resolve, STOP_WAIT_MS);
          ws.onclose = () => { clearTimeout(done); resolve(); };
          control("CloseStream");
        });
      }
      ws?.close();
      opts.onState("stopped");
    },
    recording: () => chunks,
    discard: () => { chunks = []; },
    lag: () => (heardToMs === null ? null : Math.max(0, sentMs - heardToMs)),
  };
}
