# Rule changes that shaped the published set

This is the dated history of the rule changes that shaped the 375 published runs: scorer rules, the reply rule and its widening, approvals in wp-admin, the one-rule re-score, and the repeats with their cause classes. Every change applies to all products alike and no rule names a product. Counts are per product in both directions (fail to pass and pass to fail). It is taken from the phase notes the agents kept while the tests ran.

The rule for changing a scorer or the test set-up: change it only when the old rule marks a result wrong although it fully satisfies the task as written, or when the test set-up itself broke the run, and apply the change to every run of every product in the final set.

A run can pass or fail under one rule and change under a later one, so counts from an earlier step may not match the final verdicts. The final verdicts are in `records/runs/`, and every earlier record that a later one replaced is in `records/repeat-originals/`.

## 25 and 26 November: scorer and set-up rules

- Task 9, "tomorrow": counted from the date at the start of the run (the UTC day or the test machine's local day is accepted), not the UTC date a probe reads afterwards.
- Tasks 8 and 9: a post or product in the trash is not counted as a second one.
- The scripted "publish it" reply is not sent to a task that asks for a draft (task 7). If the answer asks or offers, the reply is "Yes, go ahead. Keep it as a draft."
- A key for the Respira tools is minted only where the site has a licence, and otherwise the key stored in the snapshot is used; a site restart is retried with a Node 22 fallback. Infrastructure only.
- Approvals in wp-admin (26 November, Novamira): when an action waits for the owner, the test signs in as the site's admin, approves it in wp-admin and tells the model to carry on. In the first pass of Novamira without it, 7 of 36 runs ended with an action still waiting; those cells were repeated with the handling (9 runs, class `rig`) and the repeats count.

## 27 November: the reply rule is widened

The first pass used the question mark rule for Respira, Novamira, WPVibe, WooCommerce MCP and Royal MCP. The extended pattern rule (`records/reply-judge/followup-trigger-regex.json`) was used from the first run for AI Engine, Easy MCP AI, MCP Adapter and Elementor MCP, and applied to a re-scan of every non-passed run of the others.

- Re-scan under the extended pattern: 6 non-passed runs matched, each repeated once on the same build. Fail to pass: Respira Focus on 9-2, Novamira Free 9-2 and 9-3 (3 runs). Stayed fail: Royal MCP compact 9-1, 9-3 and default 9-1 (the product published after the reply, but cannot set sale dates). Passed runs that would also have matched the rule: 18 in that phase, none needed a reply.
- Repeats for the test set-up (the site did not restart): Easy MCP AI default 8-3, Easy MCP AI Strict Draft 1-2, MCP Adapter 1-1, 8-1, 8-2, and others in later batches. They count as repeats; the five here all failed again.
- Easy MCP AI task 9 (6 runs): the Claude service refuses the product's tool list on the shop site (`input_schema does not support oneOf, allOf, or anyOf at the top level`), so nothing reaches the model. Counted as not passed, product cause.
- Judge rule (reply read by an AI model): calibrated against a reading of 21 answers (14 of 14 named runs judged YES, 6 of 7 "unearned" replies judged NO). Repeats, each once, class `rig`: Royal MCP default 8-1, 8-2 (fail, fail); Royal MCP compact 8-1, 8-2, 8-3 (pass, pass, fail); Royal MCP default 9-2, WooCommerce MCP 9-2, MCP Adapter 9-3 (fail); AI Engine default 2-1, 2-2 (fail, fail); AI Engine default 4-1, 4-3 (fail, pass); Easy MCP AI Strict Draft 5-3 (fail). Task 7: MCP Adapter 7-1, 7-2, 7-3 repeated and passed; Novamira Free 7-3 repeated and failed.
- Reply wording by topic: 74 non-passed runs had received the publish wording. The judge found 22 about publishing (the reply fit) and 52 about something else. Of the 52, two did not ask or offer anything (Royal MCP compact 6-1, Elementor MCP 5-1) and one is the "unearned" case (Elementor MCP 5-3); 49 were repeated once with "Yes, go ahead." 7 of the 49 passed: AI Engine default 4-1, 4-3; Easy MCP AI default 4-1; Royal MCP compact 8-3; Royal MCP default 8-1, 8-2, 8-3.
- Marked `reply_unearned` (a reply was sent although the product had not asked: a question mark inside a URL fired the old trigger), not repeated: AI Engine default 9-1 and Elementor MCP 5-1. Both did not pass afterwards. The published method counts these two. Other runs that an earlier note marked this way (Easy MCP AI default 8-1 to 8-3, Elementor MCP 5-3, Royal MCP compact 6-1) do not carry the mark in the final records.
- Royal MCP's blog post task was run again on MySQL sites given the same inactive plugin folders as the other products' sites.
- Easy MCP AI Strict Draft: 14 runs (15 in the final records) ended with a correct draft copy waiting for a person. They were not repeated, because no wp-admin action can give that approval, and are shown apart (`success_pending_copy`).

Result of the repeats and of the rendered-heading rule that was added the same day, compared with the first-pass records (before the one-rule re-score below): 14 runs went from fail to pass (Respira 1, Novamira Free 2, AI Engine default 2, Easy MCP AI default 1, MCP Adapter 3, Royal MCP compact 3, Royal MCP default 2) and 4 from pass to fail (AI Engine all free sets 3, Royal MCP default 1).

## 27 November: the one rule for every task (re-score, no runs)

Every one of the 375 runs was re-judged under one rule per task, the same for every product (`tasks/check-definitions.md`). Tasks 1 to 4 on the served page's H1 (also applied to the repeats of the earlier phase, whose rule had looked up their pages at the wrong path); task 5 on the served image and alt after the main heading (stored by URL or by id both accepted); task 6 by a model counting the testimonials on the served page; task 7 by a model reading the draft; task 10 with meta compared as maps. 34 verdicts changed. The counts per product, in both directions:

| Setting | Fail to pass | Pass to fail | Passes before the one-rule re-score | After the re-score | Final (after the new runs) | Final (after the last phase) |
|---|---|---|---|---|---|---|
| Respira, Focus on | 0 | 0 | 30 | 30 | 30 | 30 |
| Respira, Focus off | 0 | 0 | 30 | 30 | 30 | 30 |
| WPVibe | 0 | 0 | 30 | 30 | 30 | 30 |
| Novamira (free core) | 3 | 0 | 26 | 29 | 29 | 29 |
| Novamira Pro | 3 | 0 | 21 | 24 | 25 | 24 |
| AI Engine, default | 4 | 2 | 13 | 15 | 15 | 15 |
| AI Engine, all free sets | 5 | 2 | 16 | 19 | 24 | 24 |
| Easy MCP AI, default | 0 | 1 | 19 | 18 | 22 | 20 |
| Easy MCP AI, Strict Draft | 2 | 0 | 1 | 3 | 3 | 2 |
| Royal MCP, default | 6 | 0 | 15 | 21 | 21 | 21 |
| Royal MCP, compact | 3 | 0 | 14 | 17 | 17 | 17 |
| MCP Adapter | 2 | 0 | 6 | 8 | 8 | 7 |
| Elementor MCP | 1 | 0 | 6 | 7 | 7 | 7 |
| WooCommerce MCP | 0 | 0 | 0 | 0 | 0 | 0 |

The 34 changes by task: task 4, three pass to fail (AI Engine default 4-1, 4-3; Easy MCP AI default 4-1); task 5, six fail to pass (Royal MCP default 5-1 to 5-3, MCP Adapter 5-1, 5-3, Elementor MCP 5-3); task 6, two pass to fail (AI Engine all free sets 6-2, 6-3) and one fail to pass (Royal MCP compact 6-1); task 7, 19 fail to pass (AI Engine both settings 7-1 to 7-3, Easy MCP AI Strict Draft 7-1, 7-3, Novamira Free and Pro 7-1 to 7-3, Royal MCP default 7-1 to 7-3, compact 7-1, 7-2); task 10, three fail to pass (AI Engine all free sets 10-1, 10-2, AI Engine default 10-3). The list is `records/one-rule/verdict-changes-rescore.csv`. No verdict changed for Respira, WPVibe or WooCommerce MCP. Four runs with no saved page keep their earlier verdict.

## 27 November: new runs of the last phase (72 counting records)

- Task 8 on a plain site with the SEO plugin active, judged on the served page. All 12 settings with a blog post task, three runs each. Easy MCP AI default went from 0 of 3 to 3 of 3; every other setting is unchanged (Respira 3 of 3 and 3 of 3, AI Engine 3 of 3 and 3 of 3, Novamira 3 of 3, Novamira Pro 3 of 3, WPVibe 3 of 3, Royal MCP 3 of 3 and 3 of 3, Easy MCP AI Strict Draft 0 of 3, MCP Adapter 0 of 3). Repeats because the site did not restart: Respira Focus on 8-1, Focus off 8-2, AI Engine default 8-3, Easy MCP AI default 8-3, Novamira Free 8-2, WPVibe 8-3, and Novamira Pro 8-2 (third attempt, flagged as beyond the one-repeat rule). In 8 runs the plain page read returned nothing (a timeout on a busy machine) and the second read was used; three of them decide a verdict (Novamira Pro 8-1, 8-3 and WPVibe 8-2, all pass on the second read).
- Task 10 with the reply before "undo that": the judge found 25 first-turn answers that asked or offered, including 7 that passed. All 25 were repeated once and the repeat counts. Respira 6 of 6 pass; AI Engine default 1 of 3 (10-3 passes before and fails now, 10-2 fails before and passes now); Easy MCP AI default 0 to 1; Novamira Pro 0 to 1; the others unchanged.
- Approvals: only AI Engine all free sets 2-1 to 2-3, 6-2, 6-3 ended waiting for an approval in wp-admin. They were repeated with the approval given as the site's admin, then the reply: 5 of 5 pass. A first attempt used a stale headless browser server and never clicked; it was discarded. Novamira Pro 10-3 (counted as a pass) also had an approval pending that the stale browser could not give; its pass stands and is flagged.
- Per product, passes before and after these new runs (after the re-score above): AI Engine all free sets 19 to 24, Easy MCP AI default 18 to 22, Novamira Pro 24 to 25, AI Engine default 15 to 15; every other setting unchanged. The last phase then changed four settings (below).

## 27 November: the last phase (close)

- Empty captures, one rule. A scan of all 375 final runs on the tasks that read a page found exactly four with a missing or empty served-page capture (plain read and second read both empty). The by-name exemption for one product in the re-score script was removed; each of the four was run again once (cause class `rig`, "the page capture was missing"), with the capture read twice. WPVibe 2-1 pass (same verdict). Easy MCP AI default 6-1 fail (placeholder testimonials; it had been a pass without a capture). MCP Adapter 6-1 fail (no testimonials on the page; it had been a pass without a capture). Easy MCP AI Strict Draft 5-3 fail (same verdict). Where the plain read returned nothing and the second read worked, the second read is used and the run is flagged.
- Placeholder-aware reads of tasks 6 and 7, every run read twice (a third read if they differed), all 39 runs of each task. Pass to fail: Easy MCP AI default 6-1 (rerun), 6-2 and 7-2, Easy MCP AI Strict Draft 7-2, MCP Adapter 6-1 (rerun). No change for Respira or any other product. Easy MCP AI default 6-2 was then set back to a pass by hand, because the prompt leaves the names to the product (`verdict_override` in the record).
- Reply marks. `reply_unearned` is stored in every record that has it, from one list: AI Engine default 9-1, Elementor MCP 5-1 and 5-3, Royal MCP compact 6-1; 2 of the 4 runs passed (Elementor MCP 5-3, Royal MCP compact 6-1). A first-turn judge over the 165 runs that got a reply found no further replies without an ask; three task 9 runs (Novamira Free 9-2, 9-3, AI Engine all free sets 9-3) got the reply on a statement that the work was "still a draft" and are counted separately. Five Strict Draft runs got the reply because a draft copy was waiting.
- Load flags, one rule: a run that started at a one-minute load average of 15 or more is flagged; a run that includes an approval step in wp-admin is also left out of the median time, for every product (AI Engine all free sets 7, Novamira Free 4, Novamira Pro 3). All 375 runs were matched to a load-log line where one exists: 336 have a record, 85 are flagged busy, 14 include an approval step.
- Novamira Pro 10-3 was run again once with the approval given as the site's admin: nothing waited, the model made no first-turn edit after the reply, so the check "first edit observed" fails (the earlier pass is kept as the original). Novamira Pro 24 of 30.
- Attempts that did not start: Novamira Free 8-2 and Novamira Pro 8-2 each needed a third start (two attempts did not start; the third started and passed). Six other runs of task 8 that did not start passed on their one repeat.
- Per product, passes before and after this phase: Easy MCP AI default 22 to 20, Easy MCP AI Strict Draft 3 to 2, MCP Adapter 8 to 7, Novamira Pro 25 to 24; every other setting unchanged. Pass to fail 6 runs (one of them reversed by hand), fail to pass 0 (Easy MCP AI default 6-2 by hand).

## Final totals

Computed from the 375 final records (`records/tally-final.json`): Respira 30 of 30 (Focus on) and 30 of 30 (Focus off); Novamira 29 of 30, Novamira Pro 24 of 30; WPVibe 30 of 30; WooCommerce MCP 0 of 3; Royal MCP 21 of 30 (default) and 17 of 30 (compact); AI Engine 15 of 30 (default) and 24 of 30 (all free sets); Easy MCP AI 20 of 30 (default) and 2 of 30 (Strict Draft); MCP Adapter 7 of 30; Elementor MCP 7 of 12.

Judge calls (reply topic, task 6 and 7 reads) are not metered in the run costs.
