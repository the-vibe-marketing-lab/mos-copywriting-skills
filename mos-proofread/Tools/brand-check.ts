#!/usr/bin/env bun
/**
 * brand-check.ts: the facts-and-links half of mos-proofread (Pass C).
 *
 * lint-copy.ts checks how the copy reads. This checks what a craft proofread misses:
 * required wording, citations that point somewhere else, uncited statistics, internal
 * links that don't exist, and competitor names.
 *
 * It finds the MarketingOS brain by walking up from the article to `.mos/config.yaml`.
 * Anything the brain doesn't have is reported as skipped, never guessed. It flags; it never edits.
 *
 * Usage:
 *   bun brand-check.ts <article.md> [--brain <dir>] [--sitemap <file>] [--domain <host>]
 *                      [--required-text <file>] [--competitors <file>] [--allow-competitors] [--json]
 *
 * Exit 0 = no FAILs, 1 = at least one FAIL, 2 = bad arguments.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

type Status = "PASS" | "FAIL" | "WARN" | "SKIP";
interface Check { name: string; status: Status; detail: string; }
interface Link { anchor: string; url: string; host: string; path: string; }

const VALUE_FLAGS = ["--brain", "--sitemap", "--domain", "--required-text", "--competitors"];
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const article = args.find((a, i) => !a.startsWith("--") && !VALUE_FLAGS.includes(args[i - 1]));

if (!article || !existsSync(article)) { console.error("Provide an existing article .md path"); process.exit(2); }
for (const f of VALUE_FLAGS.filter(f => f !== "--domain")) {
  const v = opt(f);
  if (flag(f) && (!v || !existsSync(v))) { console.error(`${f}: not found: ${v ?? "(no value)"}`); process.exit(2); }
}

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const checks: Check[] = [];
const add = (name: string, status: Status, detail: string) => checks.push({ name, status, detail });
const list = (items: string[]) => [...new Set(items)].join("; ");

function findBrain(from: string): string | undefined {
  for (let dir = resolve(dirname(from)); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".mos", "config.yaml"))) return dir;
    if (dir === dirname(dir)) return undefined;
  }
}
const brain = opt("--brain") ?? findBrain(article);
const inBrain = (path: string) => {
  const full = brain && join(brain, path);
  return full && existsSync(full) ? full : undefined;
};

// Body only: no frontmatter, no code blocks.
const body = read(article).replace(/^\uFEFF?---\n[\s\S]*?\n---\n/, "").replace(/^```[\s\S]*?^```/gm, "");

const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, "");
const cleanPath = (p: string) => decodeURI(p).replace(/\/+$/, "") || "/";
function parseUrl(url: string): { host: string; path: string } | undefined {
  try { const u = new URL(url); return { host: bareHost(u.host), path: cleanPath(u.pathname) }; } catch { return undefined; }
}
const LINK = /(?<!!)\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const linksIn = (text: string): Link[] => [...text.matchAll(LINK)].flatMap(([, anchor, url]) => {
  if (url.startsWith("/")) return [{ anchor, url, host: "", path: cleanPath(url.split(/[?#]/)[0]) }];
  const u = /^https?:/.test(url) ? parseUrl(url) : undefined;
  return u ? [{ anchor, url, ...u }] : [];
});
const links = linksIn(body);

// ---- sitemap ---------------------------------------------------------------
/** Date in the file name (2026-10-21 or 21-10-2026), else when the file last changed. */
function fileDate(path: string): number {
  const name = basename(path);
  const iso = name.match(/(\d{4})-(\d{2})-(\d{2})/);
  const dmy = name.match(/(\d{2})-(\d{2})-(\d{4})/);
  if (iso) return Date.parse(iso[0]);
  if (dmy) return Date.parse(`${dmy[3]}-${dmy[2]}-${dmy[1]}`);
  return statSync(path).mtimeMs;
}
function newestSitemap(): string | undefined {
  if (!brain) return undefined;
  const glob = new Bun.Glob("{content,business,campaigns,reference}/**/*sitemap-urls*.{md,txt}");
  return [...glob.scanSync({ cwd: brain, absolute: true })].sort((a, b) => fileDate(b) - fileDate(a))[0];
}
const sitemap = opt("--sitemap") ?? newestSitemap();
const sitemapUrls = sitemap
  ? (read(sitemap).match(/https?:\/\/[^\s)<>"'`|]+/g) ?? []).map(parseUrl).filter(u => u !== undefined)
  : [];
function commonest(hosts: string[]): string | undefined {
  const count = new Map<string, number>();
  for (const h of hosts) count.set(h, (count.get(h) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
}
const domainFlag = opt("--domain");
const domain = domainFlag ? bareHost(domainFlag.replace(/^https?:\/\//, "").replace(/\/.*$/, "")) : commonest(sitemapUrls.map(u => u.host));
const isInternal = (l: Link) => l.host === "" || (!!domain && (l.host === domain || l.host.endsWith(`.${domain}`)));

// ---- C1. required wording --------------------------------------------------
const plain = (s: string) => s.replace(/[*_>`]/g, "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
function checkRequiredText() {
  const file = opt("--required-text") ?? inBrain("business/brand/required-text.md");
  if (!file) return add("required_text", "SKIP", "no business/brand/required-text.md in this brain");
  const blocks = read(file).split(/^## /m).slice(1).map(b => {
    const [label, ...rest] = b.split("\n");
    return { label: label.trim(), text: plain(rest.join("\n")) };
  }).filter(b => b.text);
  if (!blocks.length) return add("required_text", "WARN", `${basename(file)} has no "## Label" sections, so nothing was checked`);
  const copy = `${plain(body)} `;
  const problems = blocks.filter(b => !copy.includes(b.text)).map(b => {
    const words = b.text.split(" ");
    let n = words.length;
    while (n > 0 && !copy.includes(`${words.slice(0, n).join(" ")} `)) n--;
    return n < Math.min(4, words.length)
      ? `"${b.label}" is missing`
      : `"${b.label}" stops matching after "${words.slice(Math.max(0, n - 4), n).join(" ")}" (should continue "${words.slice(n, n + 6).join(" ")}")`;
  });
  add("required_text", problems.length ? "FAIL" : "PASS",
    problems.length ? `${list(problems)}; must match ${basename(file)} word for word` : `${blocks.length} required block(s) match word for word`);
}

// ---- C2. link text names one source, link goes to another ------------------
const NAME = String.raw`\b([A-Z][\w&-]+(?:\s+(?:(?:of|and|for|the)\s+)*[A-Z][\w&-]+){0,4})`;
const SMALL_WORDS = new Set(["of", "and", "for", "the"]);
function namedSources(anchor: string): string[] {
  const a = anchor.replace(/’/g, "'");
  const owners = [...a.matchAll(new RegExp(`${NAME}'s?(?=\\s|$)`, "g"))].map(m => m[1]);
  const publishers = [...a.matchAll(new RegExp(`${NAME}\\s+(?:data|report|study|survey|research|figures|statistics)\\b`, "g"))].map(m => m[1]);
  return [...owners, ...publishers].map(s => s.replace(/^(?:The|This|Our|Your|Their|A|An|See|Read)\s+/, "")).filter(s => !/^(?:The|This|Our|Your|Their|A|An|See|Read)$/.test(s));
}
function hostMatches(source: string, host: string): boolean {
  const words = source.toLowerCase().split(/\s+/).map(w => w.replace(/[^a-z0-9]/g, "")).filter(w => w && !SMALL_WORDS.has(w));
  const h = host.replace(/[^a-z0-9]/g, "");
  const initials = words.map(w => w[0]).join("");
  return words.some(w => w.length >= 3 && h.includes(w)) || (initials.length >= 2 && host.split(".").includes(initials));
}
function checkAttribution() {
  const wrong = links.filter(l => !isInternal(l)).flatMap(l =>
    namedSources(l.anchor).filter(s => !hostMatches(s, l.host)).map(s => `"${l.anchor.slice(0, 60)}" names ${s} but links to ${l.host}`));
  add("attribution", wrong.length ? "WARN" : "PASS", wrong.length ? `${list(wrong)}; open the page and confirm it is the source` : "named sources match where their links go");
}

// ---- C3 + C4. statistics ---------------------------------------------------
const sentences = body.replace(/^#{1,6}\s.*$/gm, "").split(/(?<=[.!?])\s+|\n+/).filter(s => s.trim());
const noUrls = (s: string) => s.replace(/\]\([^)]*\)/g, "]");
const STAT = /\b\d+(?:\.\d+)?%|\$\d[\d,]*(?:\.\d+)?(?:\s?(?:million|billion|[mbk])\b)?|\b\d{1,3}(?:,\d{3})+\b/gi;
function checkSameStat() {
  const sources = new Map<string, Set<string>>();
  for (const s of sentences) {
    const hosts = new Set(linksIn(s).filter(l => !isInternal(l)).map(l => l.host));
    if (hosts.size !== 1) continue;
    for (const [stat] of noUrls(s).matchAll(STAT)) {
      if (/^\d{1,2}0%$/.test(stat)) continue;             // 50% legitimately turns up in unrelated facts
      const key = stat.toLowerCase().replace(/\s/g, "");
      sources.set(key, new Set([...(sources.get(key) ?? []), ...hosts]));
    }
  }
  const split = [...sources].filter(([, h]) => h.size > 1).map(([k, h]) => `${k} cited to ${[...h].join(" and ")}`);
  add("stat_consistency", split.length ? "WARN" : "PASS", split.length ? `${list(split)}; confirm which one published it` : "no figure credited to two sources");
}
function checkUnsourced() {
  const bare = sentences.flatMap((s, i) => {
    const nearby = [sentences[i - 1], s, sentences[i + 1]].filter(Boolean).join(" ");
    const cited = linksIn(nearby).some(l => !isInternal(l)) || /\baccording to\b|\bpublished by\b/i.test(nearby);
    return cited ? [] : noUrls(s).match(/\b\d+(?:\.\d+)?%/g) ?? [];
  });
  add("unsourced_stat", bare.length ? "WARN" : "PASS", bare.length ? `no source nearby for ${list(bare)}; link the source, or say it is your own data` : /\d%/.test(noUrls(body)) ? "percentages have a source nearby" : "no percentages to check; other claims need checking by hand");
}

// ---- C5. internal links ----------------------------------------------------
function checkInternalLinks() {
  if (!sitemap || !domain) return add("internal_links", "SKIP", "no *sitemap-urls* file found; pass --sitemap <file>");
  const internal = links.filter(isInternal);
  const known = new Set(sitemapUrls.map(u => `${u.host}${u.path}`));
  const missing = internal.filter(l => !known.has(`${l.host || domain}${l.path}`)).map(l => l.url);
  const days = Math.floor((Date.now() - fileDate(sitemap)) / 86_400_000);
  const stale = days > 30;
  const age = stale ? `; that list is ${days} days old, so refresh it before trusting this` : "";
  if (!missing.length) return add("internal_links", "PASS", `${internal.length} internal link(s) found in ${basename(sitemap)}`);
  add("internal_links", stale ? "WARN" : "FAIL", `not in ${basename(sitemap)}: ${list(missing)}${age}`);
}

// ---- C6. competitor names --------------------------------------------------
function checkCompetitors() {
  const comparison = /(?:^|[-/])(?:vs|best|alternatives?)(?=[-/.]|$)/i.test(basename(article!)) || /vs-content/.test(resolve(article!));
  if (flag("--allow-competitors") || comparison) return add("competitors", "SKIP", "comparison page, so competitor names are expected");
  const file = opt("--competitors") ?? inBrain("business/competitors/main-competitors/competitors.md");
  if (!file) return add("competitors", "SKIP", "no competitors.md in this brain");
  const names = [...read(file).matchAll(/^##\s+\d+\.\s+(.+)$/gm)]
    .map(m => m[1].replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_]/g, "").split(/\s+[-–—(|:]/)[0].trim())
    .filter(n => n.length > 1 && !/^competitor name$/i.test(n));
  if (!names.length) return add("competitors", "SKIP", `no "## 1. Name" entries in ${basename(file)}`);
  const copy = noUrls(body);
  const hits = names.filter(n => new RegExp(`(?<!\\w)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`).test(copy));
  add("competitors", hits.length ? "WARN" : "PASS", hits.length ? `names ${list(hits)}; confirm that is deliberate` : `none of ${names.length} listed competitor(s) named`);
}

checkRequiredText();
checkAttribution();
checkSameStat();
checkUnsourced();
checkInternalLinks();
checkCompetitors();

const fails = checks.filter(c => c.status === "FAIL").length;
const warns = checks.filter(c => c.status === "WARN").length;
if (flag("--json")) {
  console.log(JSON.stringify({ brain: brain ?? null, domain: domain ?? null, pass: !fails, fails, warns, checks }, null, 2));
} else {
  const icon = { PASS: "✓", WARN: "▲", FAIL: "✗", SKIP: "·" };
  console.log(`\n  brand-check: ${brain ? basename(brain) : "no MarketingOS brain found"}${domain ? ` (${domain})` : ""}`);
  for (const c of checks) console.log(`  ${icon[c.status]} ${c.name.padEnd(18)} ${c.status === "SKIP" ? "skipped: " : ""}${c.detail}`);
  console.log(`  ${fails ? "FAIL" : "PASS"}: ${fails} fail, ${warns} warn\n`);
}
process.exit(fails ? 1 : 0);
