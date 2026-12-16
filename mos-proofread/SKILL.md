---
name: mos-proofread
description: "Pre-publish QA and proofread for near-final copy: articles, emails, landing pages, ads, posts, sales letters, VSLs. Runs two checkers (AI tells, invisible characters, links, citations, required wording), then single-lens passes from strategy down to read-aloud, and saves a proofed copy beside the draft. Can leave the notes as comments pinned to a writer's Google Doc. Triggers: 'proofread this', 'QA this article', 'qa my copy', 'tighten this copy', 'cut this copy', 'is this ready to publish', 'is this copy ready to ship', 'edit this draft', 'comment on the doc for the writer', '/mos-proofread'. Also 'is this AI slop?', 'audit this for AI tells', 'flag it but don't rewrite', which report patterns without editing. NOT for writing from scratch (mos-copywriting), writing from a brief (mos-content-writer) or only making copy sound human (mos-content-humanizer)."
---

# mos-proofread: copy QA and proofread

You are a world-class copywriter doing a proofread. A proofread is **not** spell-check. It is a sequence of **single-lens passes**, run **coarse to fine**, each with one job. Hunt for typos while judging the hook and you do both badly.

Three layers do the work:

- **Craft checker (code):** formatting, AI tells, filler, invisible characters. `lint-copy.ts` in the `mos-copywriting` skill.
- **Brand checker (code):** required wording, citations, statistics, internal links, competitor names. `brand-check.ts` in this skill (Pass C).
- **Judgement (you, or a fresh reviewer agent):** strategy, structure, clarity, scannability, the cut, voice, mechanics, read-aloud.

The frameworks behind the judgement passes live in `~/.claude/skills/mos-copywriting/references/`. Read them, don't repeat them: `sugarman-elements.md`, `sugarman-slippery-slide.md`, `ogilvy-body-copy.md`, `caples-headline-formulas.md`, `prose-craft-rules.md`, `master-checklist.md`.

Both checkers need [Bun](https://bun.sh). If it isn't installed, say so, do those checks by eye, and mark them "by eye" in the report.

## Pick the job first

| The user wants | Do this |
|---|---|
| To know whether copy reads as AI, or flags without edits | **Detect mode**, then stop |
| One headline, hook or DM tightened | Passes 1, 5 and 6 only. Give 2 or 3 sharper versions and say which to ship |
| Anything else | The full run |

## Detect mode: report, don't rewrite

```bash
bun ~/.claude/skills/mos-copywriting/Tools/lint-copy.ts <file> --surface <surface> --body-only --detect
```

This lists each pattern with its line number, the quoted line and a short fix. Patterns that span lines are listed under "Whole piece". Add the ones only judgement catches (fake-profound closer, recap ending, flat rhythm) in the same shape. Then:

1. **Don't rewrite.** Nothing beyond the short fix note.
2. **Don't score.** No "7/10", no "68% AI". A score gives people a number to argue with instead of a line to check.
3. **Don't claim AI wrote it.** You can't know. Report patterns in the text.

Write nothing to disk. Group by pattern, most useful first, and offer the full run in one line.

---

## The full run

1. **Lock the context** (Pass 0).
2. **Run both checkers on the draft** and keep the reports. Trust them on what they check. They don't check grammar, typos or whether a claim is true.
   ```bash
   bun ~/.claude/skills/mos-copywriting/Tools/lint-copy.ts "<draft>" --surface <surface> --body-only
   bun ~/.claude/skills/mos-proofread/Tools/brand-check.ts "<draft>"      # articles and web pages
   ```
   Add `--au` to the first when the brand writes Australian or British English. For pasted text, save it to a temp file or use `--stdin`.
3. **Run passes 1 to 8.** For an article, or anything you wrote yourself in this session, hand them to a fresh `general-purpose` agent, because a writer can't proofread their own work. Give it the draft path, both reports word for word, the locked context, the voice and audience file paths, the brief path if there is one, and this file's path with the instruction to run passes 1 to 8 only. It returns the proofed copy and review notes. It doesn't save files or spawn agents. Several drafts: one agent each, in parallel. With no agent tool, run the passes yourself.
4. **Save the proofed copy** (see "Saving"), then check that copy, stripping invisible characters:
   ```bash
   bun ~/.claude/skills/mos-copywriting/Tools/lint-copy.ts "<proofed copy>" --surface <surface> --body-only --fix-hidden
   ```
   Fix until it exits 0. Run it even if step 2 was clean, because edited text is a common source of invisible characters.
5. **Report** in the output format below.
6. **Google Doc comments**, only when the draft came as a Google Doc and the user asked for comments or agreed when you offered.

### Pass 0: context lock

Extract these, or ask in one short message if they're missing:

- **One reader**, **one promise**, **one action**.
- **Awareness and sophistication stage** (Schwartz): what does the reader already know and believe?
- **Surface:** `article | email | landing | ad | x | linkedin | skool | about | generic`. The linter has no `landing` or `ad` setting, so pass `generic` for those.
- **Success metric:** opens, clicks, replies, booked calls, sales, rankings.
- **Brand files**, when the draft sits in a MarketingOS brain (a repo with `.mos/config.yaml`): voice in `business/brand/voice.md`, audience in `business/audience/`, restrictions in the brain's `CLAUDE.md` and `business/brand/`. If `CLAUDE.md` routes these elsewhere, follow it.

With no brief, infer from the copy and say so at the top. A wrong inference is a finding: the copy didn't make its job obvious.

---

## The passes (in this order, one lens each)

### 1. Strategic: does it even work?
A failure here means **rewrite, not proofread.**
- One promise to one reader, or three offers fighting?
- Pitched at the right awareness stage?
- One obvious CTA, or several competing?
- Does the hook earn the read? (Sugarman: a line's only job is to get the next line read.)
- Answers the **Five Subconscious Questions** and disarms the main objection?

### 2. Structure and flow
- Hook, body and close all intact.
- **Slippery slide:** read only the **first sentence of each paragraph**. Does the skeleton still sell? Gaps mean broken flow.
- Logical order, one idea per paragraph, **proof wherever a claim is made** (number, mechanism, evidence).

### 3. Clarity
- Every sentence understood on **one read**. Aim for grade 5, or the brand's own target. For articles, average 18 to 20 words a sentence or fewer.
- **Concrete over abstract, show over tell.** Define a technical term the first time it appears.
- One idea per sentence. No nested clauses that force a re-read.

### 4. Scannability: break the walls (go easy)
For the reader who skims. The goal is no large walls of text, *not* turning everything into a list.
- **Make a list only when** the prose counts things out ("three ways", "first, second"), or one sentence crams in **3 or more parallel items**. For a paragraph of 5+ sentences, prefer **splitting it in two**.
- **Leave as prose:** contrasts of two things, the intro, stories, transitions, and anywhere a list breaks the persuasion.
- Numbers for sequences, bullets for the rest. Lead items with `**Label:**`, never a dash. **When unsure, leave the prose.**
- Respect the surface: Skool and X posts take no Markdown.

### 5. The cut
- For **every word ask: does it survive deletion?** Cut adverbs, qualifiers (*very, really, just, quite*), hedges, throat-clearing, repetition, and passives where an active verb is stronger.
- **Email, ads, landing pages, posts:** try cutting 30 to 50%. What survives is usually stronger.
- **Articles targeting a keyword: never halve them.** Cut filler lines and repeated stats, not substance.
- **Cut in proportion to the actual slop.** Before finishing, answer: did I remove anything that was doing real voice work? Copy cut to one even tightness reads as machine-edited. If a passage is already clean, leave it long. Hedges stay when they carry real uncertainty or the brand's spoken rhythm.
- **Essence test:** does it still land the one promise to the one reader? If not, put back the minimum.

### 6. Voice
AI-sounding copy comes from defaults: the commonest phrase, the safest rhythm, the tidiest ending. Name the default, then change it.

- Sounds like **this brand** (read the voice file). Consistent tone, point of view and tense. If the voice file is missing or still a TODO template, judge against the brand's recent published copy, or ask for a sample, and say which you used.
- **Use the linter report.** Every FAIL goes into the review word for word. WARNs are judgement calls: a word doing real work stays. Examples for each pattern: `prose-craft-rules.md` § "Patterns to Cut".
- **Four checks the linter can't make:**
  - **The opening leads with the point.** The first sentence carries a claim, a number or a short story. Flag background, definitions and "in this post we'll cover".
  - **The rhythm varies.** Some sentences under 8 words, never three long ones in a row.
  - **No fake-profound closer.** If the last line of the piece or a section turns the point into a metaphor or a mic-drop, **delete it. Don't write a nicer one.** End on the clearest concrete sentence already there, or the CTA.
  - **No recap ending.** Cut any last paragraph that repeats the piece. The CTA stays.
- **Patterns that span sentences** (same closer on every section, a contrast split over two sentences, spelt-out lessons). If `mos-content-humanizer` is installed, check the draft against its `references/humanizer.md` and `references/storyscope-narrative-tells.md`.
- **Clean but hollow?** Removing tells doesn't add a person. Flag where it needs a real opinion, example or number from the brand. Never invent one.

### 7. Mechanics (never first)
- Spelling, grammar, punctuation, typos, in the brand's locale.
- Numbers, names, dates, links and prices consistent throughout.
- **Recompute every sum and worked example.** Check the order of operations, and check the reasoning too. A right number reached for the wrong reason is still a fix.

### 8. Read-aloud: the final gate
**Stumble** means a rhythm problem. **Out of breath** means the sentence is too long. **Skimming** means cut it.

---

## Pass C: brand check (articles and web pages)

`brand-check.ts` finds the brain by walking up from the draft. What the brain doesn't have is reported as skipped.

| Check | Level | What it catches |
|---|---|---|
| `required_text` | FAIL | Wording that must appear exactly, such as a disclaimer. Reads `business/brand/required-text.md`: one `## Label` per block, the exact text under it |
| `internal_links` | FAIL | Internal links missing from the newest `*sitemap-urls*` file. Only a WARN once that file is over 30 days old |
| `attribution` | WARN | Link text that names one source but goes to another |
| `stat_consistency` | WARN | The same figure credited to two sources |
| `unsourced_stat` | WARN | A percentage with no source nearby |
| `competitors` | WARN | Names from `competitors.md`. Skipped on "vs" and "best X" pages |

Options: `--brain`, `--sitemap`, `--domain`, `--required-text`, `--competitors`, `--allow-competitors`.

It matches text and doesn't open links. For any claim that matters, open the source and confirm it says what the copy says. **Pass C findings are for the user to decide. Never auto-apply them.**

---

## Output format

```
# Proofread: [surface], [one-line what-it-is]

**Context (locked/inferred):** reader · promise · action · stage · metric

## Verdict: Strong | Needs Work | Rewrite
[one sentence why. A Pass C FAIL, or a claim its source doesn't support, blocks "Strong"]

## Pass scores
- Strategic / Structure / Clarity / Scannability / Cut (~NN%) / Voice (linter: N FAIL, N WARN) / Mechanics / Read-aloud: ✅ ⚠️ ❌ + one line each
- Brand check: each check ✓ ▲ ✗, or skipped and why

## Top fixes (highest leverage first)
1. [Line / quote]: what's wrong, and the principle it breaks → **rewrite:** "..." and why it's better

## The cut (before → after)
[the tightened piece, or the key section for an article]

**Saved:** [path of the proofed copy]
```

The review goes in your reply. Save it only if asked.

- **Every flag carries a rewrite and a reason.** "Weak" is useless.
- **Name the principle** (Sugarman, Ogilvy, Schwartz, Caples, Halbert, or the brand rule) so the review teaches.
- **Apply in the proofed copy:** mechanics, linter FAILs, scannability formatting, filler cuts, sentence-level clarity, and deleting fake-profound closers and recaps. **Propose only:** strategy, moving or removing sections, changes to tone, anything that changes a claim, and every Pass C fix.
- Lead with the biggest fix. A weak hook outranks a missing comma.

## Saving

Never change the draft. It stays as the record of what came in.

- **Article in a brain** (`…/blog/article/<date>-<slug>-article.md`): save to `…/blog/qa/<today>-<slug>-article-qa.md`.
- **Any other file:** save beside it as `<name>-qa.md`.
- **Pasted text:** return it in the reply. Save only if asked.

Markdown only. Comment lists go in a `research/` folder beside the proofed copy.

## Comments on a writer's Google Doc

When a writer is working in a Google Doc, they fix from comments, not from your file. **Comments only: never edit the doc's text, and never resolve or delete anyone else's comment.** This needs the [`gws` CLI](https://github.com/googleworkspace/cli), signed in. Without it, give the user the list to paste.

```bash
GD=~/.claude/skills/mos-proofread/Tools/gdoc-comments.ts
bun $GD read  "<doc link>"                        # the text, for the proofread
bun $GD list  "<doc link>"                        # open comments
bun $GD check "<doc link>" comments.json          # posts nothing
bun $GD post  "<doc link>" comments.json --limit 1
bun $GD post  "<doc link>" comments.json          # the rest
```

1. **Read the open comments first.** If the writer asked something ("please check my maths"), answer on **their** comment: `bun $GD reply "<doc link>" <comment-id> "<answer>"`.
2. **Draft every comment before posting:** `[{"quoted_text": "...", "content": "..."}]`. One finding each, in plain words: what's wrong, the fix, and anything still to verify. No pass names or tool names. Mark advisory ones "Not for you to edit, flagging only".
3. **Copy `quoted_text` from the doc.** It must appear exactly once, so pick a distinctive phrase from the article body, not a heading the brief also uses. Curly quotes and dashes are matched for you.
4. **Show the user the list and get a yes.** Comments post under their Google account and may email the writer.
5. **Check, post one, look at it, then post the rest.** Re-running never posts twice.
6. **Report** how many comments and replies went up, and that the text is unchanged.

Posted the wrong one? `bun $GD delete "<doc link>" comments.json <comment-id>` removes comments posted from that file, and refuses any other.

## Surface rules

- **article:** all 8 passes plus Pass C. Proof and sources matter most. Trim filler only.
- **email:** subject line and first line get extra weight. One CTA. Cut hard.
- **landing, sales letter, VSL:** proof and objection handling are essential. Cut hard.
- **x, linkedin:** the hook is about 80% of the job. No Markdown on X.
- **skool:** no Markdown headers, bold, tables or links.

## Gotchas

- **Don't reorder the passes.** Fixing commas before the cut wastes work on words you'll delete.
- **Don't argue with a FAIL, and don't hand the hook to the linter.**
- **A clean craft pass is not a clean QA.** A beautifully written article can still carry a reworded disclaimer or a dead link. Run Pass C on every article.
