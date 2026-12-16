# Humanizer: rules for marketing copy

How `/mos-copywriting` uses [`humanizer.md`](humanizer.md), the unedited [blader/humanizer](https://github.com/blader/humanizer) v5.0.0 (commit `a7d8ee0`, MIT, licence in [`humanizer-LICENSE.txt`](humanizer-LICENSE.txt)).

Humanizer is written for any kind of prose. Sales copy does some things on purpose that look like AI habits, so where the two files disagree, **this file wins**.

## Order of authority

1. Exact wording the business must keep: disclaimers, legal text, `business/brand/required-text.md`
2. The brief: offer, price, guarantee, CTA, format and length limits
3. The brand's voice file. This is the "writing sample" Humanizer asks for
4. `prose-craft-rules.md` for copy people read, or `spoken-script-rules.md` for scripts read aloud
5. `humanizer.md`

## Never add a fact

Humanizer's "How to edit", step 2, lets you add a fact you know to be true even when the draft doesn't mention it. **Don't.** In marketing copy that becomes an unsupported claim. If a line needs a detail that isn't in the brief, the research or the business files, simplify the line or leave `[Needs detail: what's missing]` for the user.

## Keep these, even when a pattern matches

| Humanizer pattern | Keep it when |
|---|---|
| §1 Not X but Y | It corrects something the reader really believes, or says who the offer is not for |
| §2 One-line closers | The line is the CTA, the P.S. or the guarantee |
| §4 Staged run-up | It's a specific curiosity line and the next sentence pays it off. Stock phrases like "Here's the thing" always go |
| §5 Arguing with no one | The objection comes from the research or the brief. Answering it is the job |
| §6 Forced triads | All three items are real parts of the offer |
| §9 Stacked qualifiers | The qualifier is an earnings, health or results disclaimer |
| §13 Inflated significance | The scene comes from a real customer or from the research |
| §16 Sales language | It's the offer, the price, the deadline or the CTA. Cut empty praise around it |
| §17 Borrowed authority | It's a named source, a real testimonial or a real client |

Testimonials and customer quotes stay word for word.

**Em dashes:** follow the house rule (at most one, zero preferred), not §8.

**Headlines, subject lines and ads:** fragments are fine. Recheck character limits after editing.

**Scripts read aloud:** repetition, fragments, questions you answer yourself and verbal signposts are deliberate. Skip §2, §4, §6, §7 and §8 unless the line is an empty slogan.

## The pass

1. Read `humanizer.md` in full, the prose or spoken rules from the list above, then the whole draft.
2. Fix the passages that need it. Leave strong lines alone.
3. Compare with the draft you started from. Every number, name, price, quote, real claim, link and CTA must still be there and mean the same thing. Empty praise and unnamed "experts" aren't claims, so they can go.
4. List any claim already in the draft that the brief, research and business files don't support. Don't quietly keep or delete it: the user decides.
5. Note what changed in two or three short lines for the user, plus any unsupported claims. If nothing needed changing, say so.

## Updating

Replace `humanizer.md` and `humanizer-LICENSE.txt` with the files from a newer upstream commit. Never edit `humanizer.md` by hand. Then read the diff, check the section numbers above still match, and update the version and commit at the top of this file.
