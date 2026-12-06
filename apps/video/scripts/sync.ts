/**
 * Builds the video's inputs from script.md:
 * - transcribes each recorded section in public/audio/ (cached in transcripts/ until the audio changes),
 * - times every cue from the transcript, or estimates it while a section is unrecorded,
 * - snapshots the run data the scenes show, read from runs/ the same way the run view reads it.
 * Run from apps/video: run-view's lib/runs.ts finds runs/ two levels up from the working directory.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getGrid, getRunDetail } from "../../run-view/lib/runs.ts";
import type { Timeline, TimelineSection } from "../src/timeline.ts";
import { estimateDurationMs, locateCues, parseScript, type ScriptSection } from "./script.ts";
import { transcribeAudio, type Transcript } from "./transcribe.ts";

const VIDEO_DIR = join(import.meta.dirname, "..");
const SCRIPT_FILE = join(VIDEO_DIR, "script.md");
const AUDIO_DIR = join(VIDEO_DIR, "public/audio");
const TRANSCRIPTS_DIR = join(VIDEO_DIR, "transcripts");
const GENERATED_DIR = join(VIDEO_DIR, "src/generated");
const AUDIO_EXTENSIONS = [".wav", ".m4a", ".mp3", ".aac"];
/** The run view's API path for the grid; the trace scene's path is `/api/runs/<scenario>/<council>/<trial>`. */
const GRID_URL = "/api/runs";
/** Scenes whose heading names a trial, e.g. `trace:<scenario>/<council>/<trial>`. */
const RUN_SCENES = new Set(["trace", "inbox"]);

const findAudio = (id: string) => readdirSync(AUDIO_DIR).find((file) => AUDIO_EXTENSIONS.some((ext) => file === `${id}${ext}`)) ?? null;

/** Reuses the saved transcript unless the audio is newer. */
const getTranscript = async (id: string, audioFile: string): Promise<Transcript> => {
  const audioPath = join(AUDIO_DIR, audioFile);
  const transcriptPath = join(TRANSCRIPTS_DIR, `${id}.json`);
  if (existsSync(transcriptPath) && statSync(transcriptPath).mtimeMs >= statSync(audioPath).mtimeMs) {
    return JSON.parse(readFileSync(transcriptPath, "utf8")) as Transcript;
  }
  console.log(`Transcribing ${audioFile}…`);
  const transcript = await transcribeAudio(id, audioPath);
  writeFileSync(transcriptPath, `${JSON.stringify(transcript, null, 2)}\n`);
  return transcript;
};

const toTimelineSection = async (section: ScriptSection): Promise<TimelineSection> => {
  const audioFile = findAudio(section.id);
  const transcript = audioFile ? await getTranscript(section.id, audioFile) : null;
  const durationMs = transcript?.durationMs ?? estimateDurationMs(section);
  const { cues, unmatched } = locateCues(section, transcript?.words ?? null, durationMs);
  if (unmatched.length > 0) console.warn(`${section.id}: cues ${unmatched.join(", ")} not heard as scripted; placed by word position.`);
  const { id, scene, arg, text } = section;
  return { id, scene, arg, text, audio: audioFile && `audio/${audioFile}`, durationMs, cues };
};

const parseTrialPath = (path: string) => {
  const [scenario, council, trial] = path.split("/");
  if (!scenario || !council || !Number.isInteger(Number(trial))) throw new Error(`Trace path "${path}" isn't <scenario>/<council>/<trial>.`);
  return { scenario, council, trial: Number(trial) };
};

/** Keyed by the URL run-view's hooks poll, so the video's polling shim serves them unchanged. */
const buildSnapshot = async (sections: ScriptSection[]) => {
  const snapshot: Record<string, unknown> = { [GRID_URL]: await getGrid() };
  for (const { id, scene, arg } of sections) {
    if (!RUN_SCENES.has(scene)) continue;
    if (!arg) throw new Error(`${id}: the ${scene} scene needs a trial, e.g. "## ${id} ${scene}:<scenario>/<council>/<trial>".`);
    const { scenario, council, trial } = parseTrialPath(arg);
    const detail = await getRunDetail(scenario, council, trial);
    if (!detail?.run) throw new Error(`${id}: no trial at runs/${arg}.`);
    snapshot[`${GRID_URL}/${arg}`] = detail;
  }
  return snapshot;
};

const writeJson = (file: string, data: unknown) => writeFileSync(join(GENERATED_DIR, file), `${JSON.stringify(data)}\n`);

const sections = parseScript(readFileSync(SCRIPT_FILE, "utf8"));
const timeline: Timeline = { sections: [] };
for (const section of sections) timeline.sections.push(await toTimelineSection(section));
writeJson("timeline.json", timeline);
writeJson("snapshot.json", await buildSnapshot(sections));

const totalMs = timeline.sections.reduce((sum, section) => sum + section.durationMs, 0);
const recorded = timeline.sections.filter((section) => section.audio).length;
console.log(`${sections.length} sections, ${recorded} recorded, ${(totalMs / 1000).toFixed(1)}s.`);
