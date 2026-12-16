#!/usr/bin/env bun
/**
 * gdoc-comments.ts: leave proofreading notes on a Google Doc as comments pinned to the text.
 * Comments only. It never edits the document.
 *
 *   bun gdoc-comments.ts read   <doc>                        # the doc's text, as the API sees it
 *   bun gdoc-comments.ts list   <doc>                        # open comments, with ids
 *   bun gdoc-comments.ts check  <doc> <comments.json>        # is every passage in the doc exactly once?
 *   bun gdoc-comments.ts post   <doc> <comments.json> [--limit 1]
 *   bun gdoc-comments.ts reply  <doc> <comment-id> <text>
 *   bun gdoc-comments.ts delete <doc> <comments.json> <comment-id>   # only comments this file posted
 *
 * comments.json: [{"quoted_text": "copied from the doc", "content": "the note"}]
 * Posted ids are saved next to it in <name>.posted.json, so a re-run never posts twice.
 *
 * Needs the `gws` CLI (github.com/googleworkspace/cli), signed in with Docs and Drive access.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

interface Note { quoted_text: string; content: string; }
interface Posted extends Note { doc: string; id: string; }
interface Range { tabId?: string; startIndex: number; endIndex: number; }
interface Char { ch: string; index: number; }

class UserError extends Error {}

async function gws(path: string[], params: object, body?: object): Promise<any> {
  if (!Bun.which("gws")) throw new UserError("The gws CLI isn't installed, so nothing was sent to Google. Give the user the comment list instead.");
  const cmd = ["gws", ...path, "--params", JSON.stringify(params), ...(body ? ["--json", JSON.stringify(body)] : [])];
  // gws saves an empty reply as download.html in its working folder, so give it one to throw away.
  const cwd = mkdtempSync(join(tmpdir(), "gdoc-comments-"));
  const run = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text(), run.exited]);
  rmSync(cwd, { recursive: true, force: true });
  const start = out.indexOf("{");
  const data = start >= 0 ? JSON.parse(out.slice(start)) : {};
  if (code !== 0 || data.error) throw new UserError(`Google refused ${path.join(" ")}: ${data.error?.message ?? (err.trim() || `exit ${code}`)}`);
  return data;
}

// ---- finding a passage -----------------------------------------------------
function collect(content: any[] = [], out: Char[] = []): Char[] {
  for (const el of content) {
    for (const part of el.paragraph?.elements ?? []) {
      let index = part.startIndex ?? 0;
      for (const ch of part.textRun?.content ?? "") { out.push({ ch, index }); index += ch.length; }
    }
    for (const row of el.table?.tableRows ?? []) for (const cell of row.tableCells ?? []) collect(cell.content, out);
    if (el.tableOfContents) collect(el.tableOfContents.content, out);
  }
  return out;
}
const tabsOf = (tabs: any[] = []): any[] => tabs.flatMap(t => [t, ...tabsOf(t.childTabs)]);
/** One character in, one character out, so positions still line up with the doc. */
const SAME: Record<string, string> = { "\u00a0": " ", "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", "\u000b": "\n" };
const normalise = (chars: string[]) => chars.map(c => SAME[c] ?? c);

/** Every place the passage appears, across all tabs. */
export function findPassage(doc: any, passage: string): Range[] {
  const needle = normalise(Array.from(passage.trim()));
  if (!needle.length) return [];
  return tabsOf(doc.tabs).flatMap(tab => {
    const chars = collect(tab.documentTab?.body?.content);
    const hay = normalise(chars.map(c => c.ch));
    const found: Range[] = [];
    for (let i = 0; i + needle.length <= hay.length; i++) {
      if (!needle.every((c, k) => hay[i + k] === c)) continue;
      const last = chars[i + needle.length - 1];
      found.push({ tabId: tab.tabProperties?.tabId, startIndex: chars[i].index, endIndex: last.index + last.ch.length });
    }
    return found;
  });
}
export const docText = (doc: any): string =>
  tabsOf(doc.tabs).map(t => collect(t.documentTab?.body?.content).map(c => c.ch).join("")).join("\n");

// ---- commands --------------------------------------------------------------
const docId = (s: string) => s.match(/\/d\/([\w-]+)/)?.[1] ?? s;
const getDoc = (id: string) => gws(["docs", "documents", "get"], { documentId: id, includeTabsContent: true });
const logPath = (file: string) => file.replace(/\.json$/, "") + ".posted.json";
const readLog = (file: string): Posted[] => existsSync(logPath(file)) ? JSON.parse(readFileSync(logPath(file), "utf8")) : [];
const writeLog = (file: string, log: Posted[]) => writeFileSync(logPath(file), JSON.stringify(log, null, 2) + "\n");

function readNotes(file: string): Note[] {
  const notes = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(notes) || !notes.every(n => n?.quoted_text?.trim() && n?.content?.trim()))
    throw new UserError(`${file} must be a list of {"quoted_text", "content"}, both filled in.`);
  return notes;
}
/** Notes not posted yet. Throws unless each passage appears exactly once. */
async function ready(id: string, file: string): Promise<Note[]> {
  const log = readLog(file);
  const todo = readNotes(file).filter(n => !log.some(p => p.doc === id && p.quoted_text === n.quoted_text && p.content === n.content));
  const doc = await getDoc(id);
  const bad = todo.flatMap(n => {
    const hits = findPassage(doc, n.quoted_text).length;
    return hits === 1 ? [] : [`  ${hits ? `appears ${hits} times, use a longer passage` : "not in the doc, copy it again"}: "${n.quoted_text.slice(0, 90)}"`];
  });
  if (bad.length) throw new UserError(`Nothing posted. ${bad.length} of ${todo.length} passage(s) can't be pinned:\n${bad.join("\n")}`);
  return todo;
}
async function postOne(id: string, note: Note): Promise<string> {
  // Fetched again each time: the writer may be typing, and positions move.
  const doc = await getDoc(id);
  const [range, ...extra] = findPassage(doc, note.quoted_text);
  if (!range || extra.length) throw new UserError(`The doc changed while posting. Stopped at: "${note.quoted_text.slice(0, 90)}"`);
  const res = await gws(["docs", "documents", "batchUpdate"], { documentId: id }, {
    requests: [{ insertComment: { content: note.content, range } }],
    ...(doc.revisionId ? { writeControl: { requiredRevisionId: doc.revisionId } } : {}),
  });
  const commentId = res.replies?.[0]?.insertComment?.commentThread?.commentId;
  if (!commentId) throw new UserError(`Google did not save the comment on: "${note.quoted_text.slice(0, 90)}"`);
  return commentId;
}

const commands: Record<string, { needs: number; run: (id: string, a: string[]) => Promise<void> }> = {
  read: { needs: 0, run: async id => console.log(docText(await getDoc(id))) },
  list: { needs: 0, run: async id => {
    const open: any[] = [];
    let pageToken: string | undefined;
    do {
      const page = await gws(["drive", "comments", "list"], {
        fileId: id, pageSize: 100, ...(pageToken ? { pageToken } : {}),
        fields: "nextPageToken,comments(id,content,resolved,author(displayName),quotedFileContent(value),replies(content,author(displayName)))",
      });
      open.push(...(page.comments ?? []).filter((c: any) => !c.resolved));
      pageToken = page.nextPageToken;
    } while (pageToken);
    console.log(JSON.stringify(open, null, 2));
  } },
  check: { needs: 1, run: async (id, [file]) => console.log(`${(await ready(id, file)).length} comment(s) ready. Each passage appears once. Nothing posted.`) },
  post: { needs: 1, run: async (id, [file, ...rest]) => {
    const at = rest.indexOf("--limit");
    const limit = at < 0 ? Infinity : Number(rest[at + 1]);
    if (!(limit > 0)) throw new UserError("--limit needs a number above 0.");
    const todo = await ready(id, file);
    const log = readLog(file);
    for (const note of todo.slice(0, limit)) {
      log.push({ ...note, doc: id, id: await postOne(id, note) });
      writeLog(file, log);
      console.log(`posted ${log[log.length - 1].id} on "${note.quoted_text.slice(0, 70)}"`);
    }
    console.log(`${Math.min(limit, todo.length)} posted, ${Math.max(0, todo.length - limit)} left. The doc's text is unchanged.`);
  } },
  reply: { needs: 2, run: async (id, [commentId, text]) => {
    await gws(["drive", "replies", "create"], { fileId: id, commentId, fields: "id" }, { content: text });
    console.log(`replied to ${commentId}`);
  } },
  delete: { needs: 2, run: async (id, [file, commentId]) => {
    const log = readLog(file);
    if (!log.some(p => p.doc === id && p.id === commentId)) throw new UserError(`${commentId} isn't in ${logPath(file)}. Only comments posted from that file can be deleted.`);
    await gws(["drive", "comments", "delete"], { fileId: id, commentId });
    writeLog(file, log.filter(p => p.id !== commentId));
    console.log(`deleted ${commentId}`);
  } },
};

if (import.meta.main) {
  const [name, doc, ...rest] = process.argv.slice(2);
  const command = commands[name];
  if (!command || !doc || rest.length < command.needs) {
    console.error("Usage: gdoc-comments.ts read|list|check|post|reply|delete <doc> [...]. See the top of this file.");
    process.exit(2);
  }
  try { await command.run(docId(doc), rest); } catch (e) {
    if (!(e instanceof UserError)) throw e;
    console.error(e.message);
    process.exit(1);
  }
}
