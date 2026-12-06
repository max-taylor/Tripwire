/** Parses script.md and finds where each cue was spoken. Pure, so it can be tested without audio. */

export type ScriptSection = {
  id: string;
  scene: string;
  arg?: string;
  text: string;
  /** Normalized spoken words, cue markers removed. */
  words: string[];
  /** Each cue sits before the word at `wordIndex`. */
  cues: { name: string; wordIndex: number }[];
};

export type SpokenWord = { text: string; startMs: number; endMs: number };

/** `## <id> <scene>` or `## <id> <scene>:<arg>`. */
const HEADING = /^##\s+([\w-]+)\s+([\w-]+)(?::(\S+))?\s*$/;
const CUE = /\[([\w-]+)\]/g;
const CUE_TOKEN = /^\[([\w-]+)\]$/;
/** Lines starting with `>` are notes to self, not read aloud. */
const NOTE = /^\s*>/;
/** Words matched in a row to place a cue. Two avoids jumping to a common word like "the". */
const PHRASE_LENGTHS = [3, 2];
/** Speaking pace used before a section is recorded. */
const WORDS_PER_MINUTE = 150;
const UNRECORDED_TAIL_MS = 800;

export const normalizeWord = (word: string) => word.toLowerCase().replace(/[^a-z0-9]/g, "");

export const parseScript = (markdown: string): ScriptSection[] => {
  const sections: ScriptSection[] = [];
  for (const line of markdown.split("\n")) {
    const heading = line.match(HEADING);
    if (heading) {
      const [, id, scene, arg] = heading;
      sections.push({ id, scene, arg, text: "", words: [], cues: [] });
      continue;
    }
    const section = sections.at(-1);
    if (!section || NOTE.test(line) || line.startsWith("#")) continue;
    const spoken = line.replace(CUE, "").replace(/\s+/g, " ").trim();
    if (spoken) section.text = section.text ? `${section.text} ${spoken}` : spoken;
    for (const token of line.replace(CUE, " [$1] ").split(/\s+/)) {
      const cue = token.match(CUE_TOKEN);
      if (cue) section.cues.push({ name: cue[1], wordIndex: section.words.length });
      else if (normalizeWord(token)) section.words.push(normalizeWord(token));
    }
  }
  return sections;
};

export const estimateDurationMs = (section: ScriptSection) =>
  Math.round((section.words.length / WORDS_PER_MINUTE) * 60_000) + UNRECORDED_TAIL_MS;

const findPhrase = (spoken: string[], phrase: string[], from: number) => {
  for (let i = from; i + phrase.length <= spoken.length; i++) {
    if (phrase.every((word, j) => spoken[i + j] === word)) return i;
  }
  return -1;
};

/** Where a cue falls by word position alone, across the stretch that was spoken. */
const estimateCueMs = (section: ScriptSection, wordIndex: number, startMs: number, endMs: number) =>
  Math.round(startMs + (wordIndex / Math.max(section.words.length, 1)) * (endMs - startMs));

/**
 * Times each cue at the first spoken word after it, by finding the script's next words in the transcript, in order.
 * A cue whose words weren't said as written falls back to its position in the script, and is returned in `unmatched`.
 */
export const locateCues = (section: ScriptSection, spoken: SpokenWord[] | null, durationMs: number) => {
  const words = spoken?.filter((word) => normalizeWord(word.text)) ?? [];
  const spokenWords = words.map((word) => normalizeWord(word.text));
  const startMs = words[0]?.startMs ?? 0;
  const endMs = words.at(-1)?.endMs ?? durationMs;
  const cues: Record<string, number> = {};
  const unmatched: string[] = [];
  let from = 0;
  for (const { name, wordIndex } of section.cues) {
    const at = PHRASE_LENGTHS.map((length) => section.words.slice(wordIndex, wordIndex + length))
      .filter((phrase) => phrase.length > 0)
      .map((phrase) => findPhrase(spokenWords, phrase, from))
      .find((index) => index !== -1);
    if (at === undefined) {
      if (spoken) unmatched.push(name);
      cues[name] = estimateCueMs(section, wordIndex, startMs, endMs);
      continue;
    }
    from = at;
    cues[name] = words[at].startMs;
  }
  return { cues, unmatched };
};
