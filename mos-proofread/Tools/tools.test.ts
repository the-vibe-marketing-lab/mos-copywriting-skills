// Run from the repo root: bun test
import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { findPassage } from "./gdoc-comments.ts";

const LINT = join(import.meta.dir, "../../mos-copywriting/Tools/lint-copy.ts");
const BRAND = join(import.meta.dir, "brand-check.ts");
const today = new Date().toISOString().slice(0, 10);

function brain(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "mos-proofread-"));
  for (const [name, text] of Object.entries({ ".mos/config.yaml": "{}", ...files })) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}
function run(tool: string, text: string, flags: string[] = [], files: Record<string, string> = {}, name = "content/a-article.md") {
  const path = join(brain({ ...files, [name]: text }), name);
  const r = Bun.spawnSync(["bun", tool, path, ...flags, "--json"]);
  const out = r.stdout.toString();
  const json = out.trimStart().startsWith("{") ? JSON.parse(out) : undefined;
  return { code: r.exitCode, out, path, status: (n: string) => json?.checks.find((c: any) => c.name === n)?.status, detail: (n: string) => json?.checks.find((c: any) => c.name === n)?.detail };
}

test("lint: each pattern fires, including with curly apostrophes", () => {
  const r = run(LINT, "Here’s the thing. Studies show you should delve in, highlighting growth.\n\nThe best part: it learns.\n", ["--surface", "article"]);
  expect(r.code).toBe(1);
  for (const n of ["throat_clearing", "weasel_attribution"]) expect(r.status(n)).toBe("FAIL");
  for (const n of ["ai_tells", "puff_participle", "colon_reveal"]) expect(r.status(n)).toBe("WARN");
});
test("lint: one em dash passes an email and fails an article", () => {
  const text = "You should test it first — because tests catch mistakes.\n";
  expect(run(LINT, text, ["--surface", "email"]).status("em_dash")).toBe("PASS");
  expect(run(LINT, text, ["--surface", "article"]).status("em_dash")).toBe("FAIL");
});
test("lint: an article can't ship with [[wikilinks]]", () => {
  expect(run(LINT, "See [[business/notes.md]].\n", ["--surface", "article"]).status("internal_notes")).toBe("FAIL");
});
test("lint: spoken scripts skip the written-only patterns", () => {
  const r = run(LINT, "Here's the thing. You need this because it works.\n", ["--surface", "spoken"]);
  expect(r.code).toBe(0);
  expect(r.status("throat_clearing")).toBeUndefined();
});
test("lint: US spelling only matters with --au, and size is not a slip", () => {
  const text = "You can optimize the size of your [color](https://x.com/color) chart.\n";
  expect(run(LINT, text).status("au_spelling")).toBeUndefined();
  expect(run(LINT, text, ["--au"]).detail("au_spelling")).toStartWith("optimize, color (");
});
test("lint: --detect reports original line numbers and never fails", () => {
  const r = run(LINT, "---\r\ntitle: x\r\n---\r\n\r\nFine.\r\n\r\nStudies show it.\r\n", ["--detect", "--body-only"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("weasel_attribution, line 7");
});
test("lint: --fix-hidden strips a zero-width space and keeps a family emoji", () => {
  const r = run(LINT, "You ze\u200bro 👨‍👩‍👧 because.\n", ["--fix-hidden"]);
  expect(readFileSync(r.path, "utf8")).toBe("You zero 👨‍👩‍👧 because.\n");
});

const sitemap = { [`content/research/${today}-site-sitemap-urls.md`]: "https://acme.com/\nhttps://acme.com/guides/pricing/\nhttps://acme.com/blog/\n" };
test("brand: checks internal links by exact path, absolute or relative", () => {
  expect(run(BRAND, "[a](https://www.acme.com/guides/pricing) [b](/blog/)", [], sitemap).status("internal_links")).toBe("PASS");
  const bad = run(BRAND, "[a](https://acme.com/pricing/)", [], sitemap);
  expect(bad.status("internal_links")).toBe("FAIL");
  expect(bad.code).toBe(1);
});
test("brand: an old sitemap warns instead of failing", () => {
  expect(run(BRAND, "[a](/nope/)", [], { "content/2020-01-01-sitemap-urls.md": "https://acme.com/" }).status("internal_links")).toBe("WARN");
});
test("brand: required text must match word for word", () => {
  const files = { "business/brand/required-text.md": "# Required text\n\n## Disclaimer\n\nThis is general information only and is not advice.\n" };
  expect(run(BRAND, "Hi.\n\n*This is general information only\nand is not advice.*", [], files).status("required_text")).toBe("PASS");
  expect(run(BRAND, "This is general information only and isn't advice.", [], files).detail("required_text")).toContain("should continue \"is not advice.\"");
  expect(run(BRAND, "Nothing here.", [], files).detail("required_text")).toContain("is missing");
});
test("brand: link text naming a different source is flagged", () => {
  expect(run(BRAND, "[Deloitte's survey](https://www.gartner.com/x)").status("attribution")).toBe("WARN");
  expect(run(BRAND, "[Deloitte's survey](https://www.deloitte.com/x) and [Australian Bureau of Statistics data](https://www.abs.gov.au/x)").status("attribution")).toBe("PASS");
});
test("brand: statistics", () => {
  expect(run(BRAND, "About 43% of buyers leave.").status("unsourced_stat")).toBe("WARN");
  expect(run(BRAND, "About 43% of buyers leave, [per Baymard](https://baymard.com/x).").status("unsourced_stat")).toBe("PASS");
  expect(run(BRAND, "It is 94.4% [a](https://a.com/x).\n\nIt is 94.4% [b](https://b.com/x).").status("stat_consistency")).toBe("WARN");
});
test("brand: competitor names warn, except on comparison pages", () => {
  const files = { "business/competitors/main-competitors/competitors.md": "## 1. Globex\n\n## 2. Competitor name\n" };
  expect(run(BRAND, "Try Globex.", [], files).status("competitors")).toBe("WARN");
  expect(run(BRAND, "Try Globex.", [], files, "content/acme-vs-globex-article.md").status("competitors")).toBe("SKIP");
});
test("brand: an empty brain skips what it can't check and passes", () => {
  const r = run(BRAND, "Hello.");
  expect(r.code).toBe(0);
  for (const n of ["required_text", "internal_links", "competitors"]) expect(r.status(n)).toBe("SKIP");
});

test("gdoc: finds a passage past an emoji, across runs, and counts repeats", () => {
  const run = (content: string, startIndex: number) => ({ startIndex, textRun: { content } });
  const doc = { tabs: [{ tabProperties: { tabId: "t" }, documentTab: { body: { content: [
    { paragraph: { elements: [run("👍 It’s ", 1), run("here — now. now.\n", 9)] } },
  ] } } }] };
  expect(findPassage(doc, "It's here - now")).toEqual([{ tabId: "t", startIndex: 4, endIndex: 19 }]);
  expect(findPassage(doc, "now.").length).toBe(2);
  expect(findPassage(doc, "gone")).toEqual([]);
});
