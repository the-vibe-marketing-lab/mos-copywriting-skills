// ai-patterns.ts: phrase lists and sentence shapes that read as machine-written.
// The human-readable version, with examples, is references/prose-craft-rules.md
// § "Patterns to Cut". Keep the two in step.
//
// Sentence-shape checks adapted from petergyang/no-ai-slop (MIT, see THIRD_PARTY_NOTICES.md).

export interface PhrasePattern {
  name: string;
  status: "FAIL" | "WARN";
  phrases: string[];
  fix: string;
  wholeWord?: boolean;
}

// Articles only: copy that talks about how it was researched instead of helping the reader.
export const SEO_MACHINERY: PhrasePattern = {
  name: "seo_machinery",
  status: "FAIL",
  phrases: [
    "based on our research of the top-ranking", "the competitors we looked at",
    "competitors we reviewed", "no competitor article", "other articles don't cover",
    "unlike most articles", "few guides explain", "most guides don't", "other guides fail to",
    "every write-up on this topic", "the pages i analysed", "the pages we analysed", "top-ranking pages we",
  ],
  fix: "state the insight directly; never mention the competitor research",
};

export const PHRASE_PATTERNS: PhrasePattern[] = [
  {
    name: "opener_cliche", status: "FAIL",
    phrases: [
      "let's dive in", "lets dive in", "let's unpack", "lets unpack", "buckle up",
      "without further ado", "gone are the days", "here's the kicker", "in conclusion",
      "the possibilities are endless", "in the ever-evolving", "in today's fast-paced",
      "navigate the world of", "in the age of", "it's worth noting",
    ],
    fix: "delete the phrase and make the point",
  },
  {
    name: "ai_tells", status: "WARN", wholeWord: true,
    phrases: [
      "delve", "leverage", "harness", "tapestry", "realm", "robust", "seamless", "empower",
      "crucial", "essential", "vital", "moreover", "furthermore", "additionally", "notably",
      "ultimately", "elevate", "underscore", "testament", "elevating", "foster", "facilitate",
      "streamline", "utilise", "utilize", "multifaceted", "meticulous", "intricate",
      "paramount", "transformative", "embark", "beacon",
    ],
    fix: "swap for a plain word unless this one is doing real work",
  },
  {
    name: "weak_phrase", status: "WARN",
    phrases: [
      "at its core", "the reality is", "the truth is", "in terms of", "with regard to",
      "going forward", "the bottom line", "picture this", "in this article",
    ],
    fix: "cut it when it delays the point; keep it if it is how the brand really talks",
  },
  {
    name: "weasel_attribution", status: "FAIL",
    phrases: [
      "experts agree", "studies show", "research suggests", "industry reports suggest",
      "widely regarded as", "it is widely believed", "many experts believe",
    ],
    fix: "name the source and link it, or cut the claim",
  },
  {
    name: "faux_insight", status: "FAIL",
    phrases: [
      "what most people get wrong", "what nobody tells you", "the part everyone misses", "the part nobody mentions",
      "here's what most people miss", "this is the part most people skip",
      "what everyone gets wrong", "most people don't realise", "most people don't realize",
    ],
    fix: "cut the setup and let the claim stand on its own",
  },
  {
    name: "throat_clearing", status: "FAIL",
    phrases: [
      "here's the thing", "let me be clear", "here's what i mean", "the uncomfortable truth is",
      "i'll be honest with you", "let's be honest", "here's the reality",
    ],
    fix: "cut it and state the point",
  },
  {
    name: "importance_puffery", status: "FAIL",
    phrases: [
      "stands as a testament", "marks a pivotal moment", "plays a vital role",
      "solidifies its position", "underscores its significance", "marks a turning point",
      "is a testament to", "cements its position",
    ],
    fix: "state the fact and let the reader judge whether it matters",
  },
];

export interface ShapePattern { name: string; re: RegExp; fix: string; }

export const SHAPE_PATTERNS: ShapePattern[] = [
  {
    name: "puff_participle",
    re: /,\s+(highlighting|underscoring|underlining|reflecting|showcasing|demonstrating|emphasising|emphasizing|signalling|signaling|cementing|solidifying)\b/i,
    fix: "replace with the actual consequence for the reader",
  },
  {
    name: "fake_strong_verb",
    re: /\b(serves|acts|functions)\s+as\s+(a|an|the)\s+(\w+\s+){0,2}(hub|solution|platform|resource|gateway|tool|framework|foundation|cornerstone|destination)\b/i,
    fix: "use \"is\" or \"has\" and say what it does",
  },
];

// "The best part: it learns." Skips list intros, labels, URLs and anything with a series in it.
const LIST_INTRO = /\b(following|these|below|are|include|includes|including|need|needs|steps|reasons|things|options|types|ways|means|factors|benefits|criteria|documents|questions)\s*$/i;

export function colonReveal(line: string): string | null {
  if (/\*\*[^*]+\*\*\s*:/.test(line) || /\*\*[^*]+:\*\*/.test(line)) return null;
  const m = line.match(/(?:^|[.!?]\s+)([A-Z][A-Za-z0-9 ,'’-]{2,55}):\s+([a-z][^\n]*)/);
  if (!m) return null;
  const clause = m[2].split(/[.!?]/)[0];
  if (/https?$/i.test(m[1]) || LIST_INTRO.test(m[1]) || clause.includes(",")) return null;
  return `${m[1]}: ${clause.slice(0, 40)}`;
}

// Only checked with --au.
export const US_SPELLING =
  /\b(?:\w+iz(?:e|es|ed|ing|ation|ations)|color(?:s|ed|ing|ful)?|behavior(?:s|al)?|favor(?:s|ed|ite|able)?|honor(?:s|ed|able)?|labor|center(?:s|ed)?|fiber|liters?|defense|offense|gray|inquiry)\b/gi;
export const US_SPELLING_OK = /^(?:(?:re|down|up|over|under)?siz(?:e|es|ed|ing)|priz(?:e|es|ed|ing)|seiz(?:e|es|ed|ing)|capsiz(?:e|es|ed|ing))$/i;
