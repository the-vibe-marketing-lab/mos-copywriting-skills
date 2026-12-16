// hidden-chars.ts: finds and strips invisible Unicode without damaging text that needs it.
//
// Ported from guillaumemeyer/watermarks-remover (MIT, see THIRD_PARTY_NOTICES.md).
// Context-sensitive on purpose: emoji joiners, Persian and Indic joiners, flag tag
// sequences and right-to-left marks are kept, because deleting them corrupts the copy.

const HC_STRIP = new Set<number>([
  0x00AD, 0x034F, 0x061C, 0x115F, 0x1160, 0x17B4, 0x17B5,
  0x180B, 0x180C, 0x180D, 0x180E,
  0x200B, 0x200C, 0x200D, 0x200E, 0x200F,
  0x202A, 0x202B, 0x202C, 0x202D, 0x202E,
  0x2060, 0x2061, 0x2062, 0x2063, 0x2064,
  0x2066, 0x2067, 0x2068, 0x2069,
  0x206A, 0x206B, 0x206C, 0x206D, 0x206E, 0x206F,
  0xFE00, 0xFE01, 0xFE02, 0xFE03, 0xFE04, 0xFE05, 0xFE06, 0xFE07,
  0xFE08, 0xFE09, 0xFE0A, 0xFE0B, 0xFE0C, 0xFE0D, 0xFE0E, 0xFE0F,
  0xFEFF, 0xFFF9, 0xFFFA, 0xFFFB,
]);
const HC_SPACE = new Map<number, string>([
  [0x00A0, " "], [0x1680, " "], [0x2000, " "], [0x2001, " "], [0x2002, " "],
  [0x2003, " "], [0x2004, " "], [0x2005, " "], [0x2006, " "], [0x2007, " "],
  [0x2008, " "], [0x2009, " "], [0x200A, " "], [0x202F, " "], [0x205F, " "],
  [0x3000, " "],
]);
const HC_NAMES: Record<number, string> = {
  0x00A0: "NO-BREAK SPACE", 0x00AD: "SOFT HYPHEN", 0x034F: "COMBINING GRAPHEME JOINER",
  0x1680: "OGHAM SPACE MARK", 0x2000: "EN QUAD", 0x2001: "EM QUAD", 0x2002: "EN SPACE",
  0x2003: "EM SPACE", 0x2007: "FIGURE SPACE", 0x2008: "PUNCTUATION SPACE",
  0x2009: "THIN SPACE", 0x200A: "HAIR SPACE", 0x202F: "NARROW NO-BREAK SPACE",
  0x205F: "MEDIUM MATHEMATICAL SPACE", 0x3000: "IDEOGRAPHIC SPACE",
  0x200B: "ZERO WIDTH SPACE", 0x200C: "ZERO WIDTH NON-JOINER",
  0x200D: "ZERO WIDTH JOINER", 0x2060: "WORD JOINER", 0x2061: "FUNCTION APPLICATION",
  0x2062: "INVISIBLE TIMES", 0x2063: "INVISIBLE SEPARATOR", 0x2064: "INVISIBLE PLUS",
  0xFEFF: "ZERO WIDTH NO-BREAK SPACE / BOM",
  0x200E: "LEFT-TO-RIGHT MARK", 0x200F: "RIGHT-TO-LEFT MARK",
  0xFFF9: "INTERLINEAR ANNOTATION ANCHOR",
};
export const hcHex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
export const hcLabel = (cp: number) => HC_NAMES[cp] ? `${hcHex(cp)} ${HC_NAMES[cp]}` : hcHex(cp);

const HC_PRESERVABLE_BIDI = new Set([0x061C, 0x200E, 0x200F, 0x2066, 0x2067, 0x2068, 0x2069]);
const HC_BIDI = new Set([0x061C, 0x200E, 0x200F, 0x202A, 0x202B, 0x202C, 0x202D, 0x202E, 0x2066, 0x2067, 0x2068, 0x2069]);
const HC_ZW_FAMILY = new Set([0x200B, 0x200C, 0x200D, 0x2060, 0xFEFF, 0x180E]);
const HC_EMOJI_GLUE = new Set([0x200D, 0xFE0E, 0xFE0F]);
const HC_SCRIPT_JOINERS = new Set([0x200C, 0x200D]);
const HC_ORTHO_CF = new Set([0x0600, 0x0601, 0x0602, 0x0603, 0x0604, 0x0605, 0x06DD, 0x070F, 0x08E2, 0x110BD, 0x110CD]);
const HC_MONGOLIAN_FVS = new Set([0x180B, 0x180C, 0x180D]);
const HC_KHMER_VOWELS = new Set([0x17B4, 0x17B5]);
const HC_HANGUL_FILLERS = new Set([0x115F, 0x1160]);
const HC_SCRIPT_GLUE = new Set([...HC_MONGOLIAN_FVS, ...HC_KHMER_VOWELS, ...HC_HANGUL_FILLERS]);

const hcPrivateUse = (cp: number) => (cp >= 0xE000 && cp <= 0xF8FF) || (cp >= 0xF0000 && cp <= 0xFFFFD) || (cp >= 0x100000 && cp <= 0x10FFFD);
const hcVsSupp = (cp: number) => cp >= 0xE0100 && cp <= 0xE01EF;
const hcIsTagChar = (cp: number) => cp >= 0xE0020 && cp <= 0xE007F;
const hcIsStripCp = (cp: number) => HC_STRIP.has(cp) || hcVsSupp(cp) || (cp >= 0xE0001 && cp <= 0xE007F) || hcPrivateUse(cp);
const hcIsVariationSelector = (cp: number) => hcVsSupp(cp) || (cp >= 0xFE00 && cp <= 0xFE0F) || (cp >= 0x180B && cp <= 0x180D);
const hcIsCjk = (cp: number) => (cp >= 0x3400 && cp <= 0x4DBF) || (cp >= 0x4E00 && cp <= 0x9FFF) || (cp >= 0xF900 && cp <= 0xFAFF) || (cp >= 0x20000 && cp <= 0x323AF);
const hcCat = (cp: number, re: RegExp) => re.test(String.fromCodePoint(cp));
const hcIsLetterOrMark = (cp: number) => hcCat(cp, /\p{L}|\p{M}/u);
const hcIsCf = (cp: number) => hcCat(cp, /\p{Cf}/u);

function hcKind(cp: number): string {
  if (cp >= 0xE0001 && cp <= 0xE007F) return "tag_chars";
  if (hcIsVariationSelector(cp)) return "variation_selector";
  if (HC_BIDI.has(cp)) return "bidi";
  if (HC_ZW_FAMILY.has(cp)) return "zwj_family";
  if (hcPrivateUse(cp)) return "private_use";
  return "strip";
}

function hcIsEmojiBase(cp: number): boolean {
  if (cp >= 0x1F000 && cp <= 0x1FAFF) return true;
  if (cp >= 0x2190 && cp <= 0x25FF) return true;
  if (cp >= 0x2600 && cp <= 0x27BF) return true;
  if (cp >= 0x2B00 && cp <= 0x2BFF) return true;
  if ([0x00A9, 0x00AE, 0x2122, 0x3030, 0x303D, 0x3297, 0x3299].includes(cp)) return true;
  return cp === 0x0023 || cp === 0x002A || (cp >= 0x0030 && cp <= 0x0039);
}

function hcJoiningScript(cp: number): string | null {
  const ranges: [number, number, string][] = [
    [0x0600, 0x08FF, "arabic"], [0x0900, 0x0DFF, "indic"],
    [0x0F00, 0x109F, "south-asian"], [0x1780, 0x17FF, "khmer"], [0x1800, 0x18AF, "mongolian"],
  ];
  for (const [a, b, n] of ranges) if (cp >= a && cp <= b && hcIsLetterOrMark(cp)) return n;
  return null;
}

const hcIsGlue = (cp: number) =>
  HC_EMOJI_GLUE.has(cp) || hcIsVariationSelector(cp) || HC_SCRIPT_JOINERS.has(cp) || hcIsTagChar(cp) || HC_SCRIPT_GLUE.has(cp);

/** Indices inside a COMPLETE subdivision-flag tag sequence (🏴 + tags + U+E007F). */
function hcValidFlagTags(cps: number[]): Set<number> {
  const valid = new Set<number>();
  let i = 0;
  while (i < cps.length) {
    if (cps[i] !== 0x1F3F4) { i++; continue; }
    let j = i + 1;
    while (j < cps.length && cps[j] >= 0xE0020 && cps[j] <= 0xE007E) j++;
    if (j > i + 1 && j < cps.length && cps[j] === 0xE007F) { for (let k = i + 1; k <= j; k++) valid.add(k); i = j + 1; }
    else i++;
  }
  return valid;
}

/** Indices in complete LRE/RLE ... PDF pairs. Overrides (LRO/RLO) never qualify. */
function hcValidBidiEmbeddings(cps: number[]): Set<number> {
  const valid = new Set<number>();
  const stack: [number, number][] = [];
  cps.forEach((cp, index) => {
    if ([0x202A, 0x202B, 0x202D, 0x202E].includes(cp)) stack.push([cp, index]);
    else if (cp === 0x202C) {
      const top = stack.pop();
      if (!top) return;
      if (top[0] === 0x202A || top[0] === 0x202B) { valid.add(top[1]); valid.add(index); }
    }
  });
  return valid;
}

interface HcDecision { cp: number; action: "keep" | "strip" | "replace"; out: string; kind: string | null; }

/** Classify every codepoint. `kind === null` means clean/ordinary text. */
export function hcDecideAll(cps: number[], normalizeSpaces = true): HcDecision[] {
  const flagTags = hcValidFlagTags(cps);
  const bidiPairs = hcValidBidiEmbeddings(cps);
  const out: HcDecision[] = [];
  let prevKept: number | null = null;
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    const prevIn = i > 0 ? cps[i - 1] : null;
    const nextIn = i + 1 < cps.length ? cps[i + 1] : null;
    const d = hcDecide(cp, prevKept, prevIn, nextIn, flagTags.has(i), bidiPairs.has(i), normalizeSpaces);
    out.push(d);
    // Glue does not advance the "previous kept" base, so ZWJ chains and flag
    // runs stay bound to the emoji that opened them.
    if (d.action !== "strip" && !hcIsGlue(cp)) prevKept = d.out ? d.out.codePointAt(0)! : prevKept;
  }
  return out;
}

function hcDecide(
  cp: number, prevKept: number | null, prevIn: number | null, nextIn: number | null,
  validFlagTag: boolean, validBidiEmbedding: boolean, normalizeSpaces: boolean,
): HcDecision {
  const keep = (): HcDecision => ({ cp, action: "keep", out: String.fromCodePoint(cp), kind: null });
  // Bidi: preserved (see divergence note above).
  if (validBidiEmbedding) return keep();
  if (HC_PRESERVABLE_BIDI.has(cp)) return keep();
  if (prevIn !== null) {
    if (hcVsSupp(cp) && hcIsCjk(prevIn)) return keep();
    if (cp >= 0x180B && cp <= 0x180D && prevIn >= 0x1800 && prevIn <= 0x18AF) return keep();
    if (cp >= 0xFE00 && cp <= 0xFE0D && hcIsCjk(prevIn)) return keep();
  }
  if (HC_EMOJI_GLUE.has(cp)) {
    if ((cp === 0xFE0E || cp === 0xFE0F) && prevIn !== null && hcIsEmojiBase(prevIn)) return keep();
    if (cp === 0x200D && prevKept !== null && nextIn !== null && hcIsEmojiBase(prevKept) && hcIsEmojiBase(nextIn)) return keep();
  }
  if (HC_SCRIPT_JOINERS.has(cp) && prevIn !== null && nextIn !== null) {
    const a = hcJoiningScript(prevIn), b = hcJoiningScript(nextIn);
    if (a !== null && a === b) return keep();
  }
  if (hcIsTagChar(cp) && validFlagTag) return keep();
  if (HC_MONGOLIAN_FVS.has(cp) && prevKept !== null && prevKept >= 0x1800 && prevKept <= 0x18AF && hcIsLetterOrMark(prevKept)) return keep();
  if (HC_KHMER_VOWELS.has(cp) && prevKept !== null && prevKept >= 0x1780 && prevKept <= 0x17FF && hcIsLetterOrMark(prevKept)) return keep();
  if (HC_HANGUL_FILLERS.has(cp) && prevKept !== null && ((prevKept >= 0x1100 && prevKept <= 0x11FF) || (prevKept >= 0xA960 && prevKept <= 0xA97C) || (prevKept >= 0xD7B0 && prevKept <= 0xD7C6))) return keep();
  if (HC_ORTHO_CF.has(cp)) return keep();

  if (hcIsStripCp(cp)) return { cp, action: "strip", out: "", kind: hcKind(cp) };
  if (normalizeSpaces && HC_SPACE.has(cp)) return { cp, action: "replace", out: HC_SPACE.get(cp)!, kind: "space" };
  if (hcIsCf(cp) && !HC_SPACE.has(cp)) return { cp, action: "strip", out: "", kind: "other_cf" };
  return keep();
}

/** Clean a whole document. Returns the cleaned text plus counts. */
export function hcClean(s: string): { out: string; removed: number; replaced: number } {
  const decisions = hcDecideAll(Array.from(s).map(c => c.codePointAt(0)!));
  let removed = 0, replaced = 0, buf = "";
  for (const d of decisions) {
    if (d.action === "strip") { removed++; continue; }
    if (d.action === "replace") replaced++;
    buf += d.out;
  }
  return { out: buf, removed, replaced };
}

