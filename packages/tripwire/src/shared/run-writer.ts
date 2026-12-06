import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { EVENTS_FILE, type WriteEvent } from "./run-events.ts";

/** Kept apart from run-events.ts, which the browser imports. */
export const createRunWriter =
  (runDir: string): WriteEvent =>
  (event) =>
    appendFile(join(runDir, EVENTS_FILE), `${JSON.stringify({ ts: new Date().toISOString(), ...event })}\n`);
