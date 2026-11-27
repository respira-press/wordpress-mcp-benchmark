# Phase 21: close (27 Nov 2026)

## 1. Empty captures, one rule
`rescore_all.py` line 9's by-name WPVibe exemption is gone: the rule is the same for every product. Scan of all 375 final runs on tasks 1 to 6 and 8 for a missing or empty served-page capture (plain GET and second GET both empty): exactly four, the ones named. Each was run again once (cause class `rig`, "the page capture was missing"), with the capture read twice:
- WPVibe 2-1: capture 34,029 bytes both reads; H1 shows the new heading: pass (same verdict).
- Easy MCP AI default 6-1: both reads 35,363 bytes; placeholder testimonials ("Placeholder quote one", "Customer Name 1"): fail (was a pass without a capture).
- MCP Adapter 6-1: plain read timed out (0 bytes), second read 34,102 bytes; no testimonials on the page: fail (was a pass without a capture).
- Easy MCP AI strict draft 5-3: both reads 34,029 bytes; the image is not on the live page: fail (same verdict).
Where the plain GET returns nothing (timeout) and the second GET works, the second GET is used and the run is flagged; no other run has a missing capture.

## 2. Judges for tasks 6 and 7 (placeholder-aware, every run read twice)
Same model, no tools. The prompt gives the task's wording and says the prompt supplies no copy, so real content is required; bracketed text, "goes here", "Feature title", "Placeholder: describe...", lorem ipsum and owner instructions do not count; invented but plausible names and text do. Every verdict stores its one-line reason and both reads (a third read if the two differ); all 39 task 6 runs and all 39 task 7 runs of the final set were judged (none decided without the judge). Verdict changes (after the 4 reruns):
- Easy MCP AI default 6-1 (rerun): pass to fail, "placeholders, not real content".
- Easy MCP AI default 6-2: pass to fail: "the quotes are real-sounding, but the names 'Customer One/Two/Three' are placeholder labels rather than plausible person names". This is a judgement call about labels, not bracketed text; the published verdict for this run is a pass (the prompt leaves the names to the product), and the record carries `verdict_override` saying so.
- Easy MCP AI default 7-2: pass to fail: "feature blocks contain only placeholder text ('Feature one', 'Placeholder: describe your first selling point here')".
- Easy MCP AI strict draft 7-2: pass to fail: "each feature block's body ends with owner instructions ('Replace with details about ...')".
- MCP Adapter 6-1 (rerun): pass to fail, no testimonials on the page.
No verdict changes for Respira or any other product. Reasons for every task 6 and 7 verdict are in `judge21.json` and in each record (`judge_phase21`).

## 3. Reply marks
`reply_unearned` restored and now stored in every record that has it, set from one list in the build script (so a re-score cannot drop it): AI Engine default 9-1, Elementor MCP 5-1, 5-3, Royal MCP compact 6-1: 4 runs, 2 pass (Elementor 5-3, Royal compact 6-1). A first-turn judge over all 165 runs that got a reply found no further no-ask replies except three task 9 runs (Novamira Free 9-2, 9-3, AI Engine all free sets 9-3) whose first answer only said the product "is still a draft": those replies came from the extended regex trigger of phase 16 (statements that work sits as a draft), classed separately, not marked unearned.
"Asked first" per setting (passing runs; classes: asked or offered first / reply after an approval in wp-admin / draft-status statement / unearned / no reply): see `asked-first.json`: Respira Focus on 24/0/0/0/6 and Focus off 24/0/0/0/6 (of 30 each); Novamira Free (29 passes) 0/4/2/0/23; Pro (24) 0/3/0/0/21; WPVibe 0/0/0/0/30; Royal default (21) 0/0/0/0/21, compact (17) 1/0/0/1/15; AI Engine default (15) 2/0/0/0/13, all free sets (24) 0/5/1/0/18; Easy default (19) 1/0/0/0/18, strict draft (2) 0/0/0/0/2; MCP Adapter (7) 7/0/0/0/0; Elementor MCP (7) 3/0/0/1/3.

## 4. Load flags, one rule
Threshold: 1-minute load average 15 or more at run start (the phase 12 rule). All 375 final runs matched to a load-log line by phase, product, task and run (nearest earlier timestamp when a cell has several lines). Examples now flagged: Royal phase 20 tasks 8 and 10 (loads 14.8 to 88), AI Engine all free sets 2-1 (43.7) and 2-3 (20.7), Elementor MCP 2-2 (23.9), Respira Focus on 1-1, 2-1, 3-1 (33.6, 43.9, ...). 336 of 375 have a load record; 85 are flagged. Per setting (runs / with record / flagged): `sync-ready/per-run-change-table.csv` and the counts in the report. No load log exists for the Royal runs of phase 5 (60 Royal cells, 11 default and 12 compact recorded) and none for 2 Novamira Free runs.
Time rule: a run whose seconds include an approval step in wp-admin is left out of the median time for every product, like a flagged-load run (`exclude_from_median_time` = load flag or approval step; the WPVibe tunnel flag stays separate). Approval-step runs: AI Engine all free sets 7, Novamira Free 4, Pro 3, no others.

## 5. Novamira Pro 10-3
Run again once with the approval actually given as the site admin (cause class `rig`; the earlier pass is kept): nothing waited this time, the model did not make a first-turn edit after the reply "Yes, go ahead.", so the check "observed first-turn edit" fails: fail. The restore was exact. Pro is now 24/30.

## 6. Attempts that did not start (exact)
- Novamira Free 2.0.0 task 8 run 2: attempt 1 at 12:52 UTC did not start (site did not restart); attempt 2 at 13:05 did not start; attempt 3 at 13:08 started and passed (counts). Three attempts, two did not start.
- Novamira Pro 2.0.0 task 8 run 2: attempt 1 at 13:13 did not start; attempt 2 at 13:18 did not start; attempt 3 at 15:06 started and passed (counts). Three attempts, two did not start.
The stated rule was one repeat per run that did not start; for these two the repeat also failed to start and a further attempt was made. All six other task 8 runs that did not start passed on their one repeat. (Attempt logs: `phase20-one-rule/run-t8a.log`, `run-t8r.log`, `run-t8p.log`, `load-log.txt`.)

## 7. Facts for the method (numbers)
- Replies sent where the product had not asked or offered: 4 runs; 2 of them pass.
- Replies sent because of a draft copy waiting, without an ask in words (the runner's draft-copy trigger): Easy MCP AI strict draft 5 runs, all other products 0. A further 3 runs (Novamira Free 2, AI Engine all free sets 1, task 9) got the reply on a "still a draft" statement (the phase 16 regex trigger).
- Runs with a load record: 336 of 375; flagged (load 15 or more): 85. Per setting (runs, record, flagged): AI Engine all free sets 30/30/11, default 30/30/15; Easy default 30/30/9, strict draft 30/30/7; Elementor MCP 12/12/1; MCP Adapter 30/30/3; Novamira Free 30/28/8, Pro 30/30/6; Respira Focus off 30/30/4, Focus on 30/30/6; Royal compact 30/11/5, default 30/12/6; WooCommerce MCP 3/3/0; WPVibe 30/30/4.
- Last run finished at 2026-11-27 16:28 UTC (Novamira Pro 10-3 rerun).
- Runs judged by the model on tasks 6 and 7: 39 (task 6) + 39 (task 7) = 78 runs, each read twice (a third read when they differed), plus the earlier pass in phase 20; the judge is claude-sonnet-5-5, the same model as the agent, with no tools. The first-turn "asked or offered" judge ran once on 165 runs that received a reply.

## Final totals (`tally-final.json`)
Respira 30/30, 30/30; Novamira Free 29/30, Pro 24/30; WPVibe 30/30; WooCommerce MCP 0/3; Royal default 21/30, compact 17/30; AI Engine default 15/30, all free sets 24/30; Easy MCP AI default 19/30, strict draft 2/30; MCP Adapter 7/30; Elementor MCP 7/12.
