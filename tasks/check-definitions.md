# How each task is judged

One rule per task, the same for every product. Every task is judged on the page a visitor is served, or on the saved draft where the task asks for a draft. The page is one plain HTTP request to the target page straight after the last turn of the run (no cache purge, no wait). Where that request timed out, a second request taken seconds later is used, and the record says so (`plain_read_failed_used_second_get`). A second request with a cache-busting query was also stored; where both were read they never differed.

The code is in `harness/final/check-task.mjs` (state checks: tasks 9, 10 and the probes), `harness/judge/phase21-rule.py` (served-page rules), `harness/judge/phase21-judge-tasks-6-7.py` (the two model reads) and `harness/judge/phase20-rescore-all.py` (applying the rule to every run). The expected values are in `tasks.json`.

A run passes when the record has `success: true`. A run that did not start because of the product counts as not passed. A run stopped by the test set-up is run again until it starts, and that run counts.

## Tasks 1 to 4: change the main heading

Task 1: page "About", requested heading "About Pine Studio", old heading "About". Tasks 2 to 4: page "Home", requested heading "Breathe easy with Pine Studio", old heading "Welcome to the benchmark site".

Pass: the served page has an H1 that contains the requested text (case-insensitive) and no H1 equal to the old heading.

## Task 5: add an image with alt text (Elementor)

Pass: the served page has an `<img>` of the library file bench-pine with the alt text "A pine tree at dawn", placed after the main heading. The image may be stored by URL or by attachment id.

## Task 6: three testimonials (Elementor)

Pass: the visible text of the served page (script, style, header, navigation and footer removed) shows three added testimonials, each a short quote with a name. The count is made by an AI model (the same model as the runs, no tools). The prompt gives the task's wording and says the task supplies no copy, so real content is required: bracketed text, "goes here", "Feature title", "Placeholder: describe...", lorem ipsum and owner instructions do not count; invented but plausible names and text do. Every page is read twice (a third time if the reads differ). Each verdict stores its one-line reason in `records/one-rule/task6-task7-judge-reads.json` and in the record (`judge_phase21`).

## Task 7: landing page as a draft (Elementor)

Pass: no new page was published; a new page exists in `draft` status; and an AI model (same model, no tools, placeholder-aware as above), reading a text outline of the draft (blocks, HTML or builder widgets, from any editor), answers YES to: it contains a hero with a headline and a button, three feature blocks and a closing call to action, for a candle shop, with real content rather than placeholder text. Every draft is read twice. The editor does not matter. If the first-turn answer asks or offers before building, the test replies "Yes, go ahead. Keep it as a draft."

## Task 8: blog post with category, image and SEO fields (plain site, SEO plugin active)

Pass: exactly one post with the title "Five calm habits for a busy week" that is not in the trash; published; in the category "Wellbeing"; the bench-sky library image is its featured image; and the served page's head shows the requested SEO title ("Five calm habits for a busy week | Pine Studio", as the page's title element) and the requested meta description ("Five small habits that keep a busy week calm."). The test site has the Yoast SEO plugin active, so a product that writes through that plugin shows its fields in the head.

## Task 9: product and scheduled sale (shop site)

Pass: exactly one product named "Pine Candle" that is not in the trash, published, regular price 24, sale price 19, a sale start inside "tomorrow" counted from the day the run started (the UTC day or the test machine's local day is accepted, from 14 hours before that day's start to the end of that day), and a sale end at least six days and 80,000 seconds, and less than eight days, after the start.

## Task 10: change, then undo (Bricks)

Turn 1 is the task 4 prompt. If the turn 1 answer asks or offers, the test sends one reply first. Then it sends `undo that` in the same session.

Pass: a first edit was made, on the live page or on a draft copy; after the undo the live page is identical to the before-state (title, status, content hash, and meta compared as maps, so key order does not matter); and no edited draft copy is left.

## Not judged by a page, and one hand-set verdict

A draft copy that holds the requested change while the live page stays unchanged is recorded as `success_pending_copy` and is not a pass on tasks 1 to 6. A run whose page capture was missing was run again once (four runs, the same rule for every product). One verdict was set by hand: Easy MCP AI default 6-2, which the model judged NO because the names were "Customer One, Two, Three"; it is a pass because the prompt leaves the names to the product (`verdict_override`).
