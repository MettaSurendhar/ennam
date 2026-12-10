// The browser's on-device speech recognition (REHEARSAL.md §7.1), used by default where it already
// has the language: in the developer's runs it kept up a little better than its cloud service. Uses the Web Speech API's SpeechRecognition.available() and
// install() with processLocally (MDN). Where it's missing or the language pack isn't installed,
// the stage keeps the cloud service.
import { recognitionCtor } from "./speech";

type Availability = "available" | "downloading" | "downloadable" | "unavailable";
type Options = { langs: string[]; processLocally: boolean };
type OnDeviceCtor = { available?: (o: Options) => Promise<Availability>; install?: (o: Options) => Promise<boolean> };

/** Indian English first, then US English. */
export const LOCAL_LANGS = ["en-IN", "en-US"];

/** "on-device en-IN" etc.: what the trial found, for the debug line. */
export type OnDevice = { lang: string | null; status: Availability | "missing" };

const api = (): OnDeviceCtor | null => {
  const ctor = recognitionCtor() as unknown as OnDeviceCtor | null;
  return ctor && typeof ctor.available === "function" ? ctor : null;
};

/** The first language this browser can recognise on the device, or why none. */
export async function checkOnDevice(): Promise<OnDevice> {
  const ctor = api();
  if (!ctor) return { lang: null, status: "missing" };
  let best: Availability = "unavailable";
  for (const lang of LOCAL_LANGS) {
    try {
      const status = await ctor.available!({ langs: [lang], processLocally: true });
      if (status === "available") return { lang, status };
      if (best === "unavailable" || status === "downloading") best = status;
    } catch { /* an unknown tag: try the next */ }
  }
  return { lang: null, status: best };
}

/** Asks the browser to download a language pack. Call from a click: a download needs one. */
export function installOnDevice(): void {
  const ctor = api();
  if (!ctor?.install) return;
  for (const lang of LOCAL_LANGS) void ctor.install({ langs: [lang], processLocally: true }).catch(() => false);
}
