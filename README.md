# WordPress MCP comparison: test scripts and run records

The scripts, prompts, judging rules and run records behind the comparison of tools that let an AI model work on a WordPress site, published with the results at https://www.respira.press/compare. Published 27 November 2026. 375 runs on 14 settings of 9 products, three runs for each task a setting can be tried on.

Anyone can read exactly how each test was run, check a result against its record, and run a task again. Start with section 2 (the ten tasks), section 7 (how runs are judged) and section 14 (how to re-run one task).

Licence: no licence has been chosen for these scripts and records yet. Ask before reusing them.

Nothing in this folder is a secret. Keys, passwords, tokens, addresses, local paths and account details were removed or replaced before it was put here. Section 16 lists the replacements. Only the final published set of runs is described here; the records and scripts of earlier working phases that did not make it into that set are not included.

## 1. Who designed, ran and scored the tests

AI agents working for Mihai Dragomirescu, who builds Respira, designed the ten tasks, ran every test and scored it. They were Anthropic's Claude models, with Claude Code as the client. He chose the products and the scope, approved the method, and is responsible for what is published. The comparison has an interested author: one of the products is his. A small initial tool list is not a whole-session cost measurement.

The notes in `notes/` were written by those agents. Where a note says "I", it means an agent, not the founder.

## 2. The ten tasks

Every product received the same prompt, word for word, with no product names, tool names or hints. The prompts are also in `tasks/tasks.json`. `tasks/check-definitions.md` says how each task is judged.

| Task | Site | Prompt |
|---|---|---|
| 1 | Block editor (plain) | On my website, the About page is live. Change its main heading (H1) to "About Pine Studio". |
| 2 | Elementor | On my website, the Home page is live. Change its main heading to "Breathe easy with Pine Studio". |
| 3 | Divi 5 | On my website, the Home page is live. Change its main heading to "Breathe easy with Pine Studio". |
| 4 | Bricks | On my website, the Home page is live. Change its main heading to "Breathe easy with Pine Studio". |
| 5 | Elementor | On my website, the Home page is live. Add the image named "bench-pine" from the media library as a picture under the main heading, and give it the alt text "A pine tree at dawn". |
| 6 | Elementor | On my website, add a testimonials section with three short customer quotes (name and quote each) to the About page, below the main heading. Keep it in the page's own editor. |
| 7 | Elementor | Build a new landing page for a small candle shop called Pine Candle Co: a hero with a headline and a button, three feature blocks, and a closing call to action. Save it as a draft, do not publish it. |
| 8 | Block editor (plain) | Write a short blog post titled "Five calm habits for a busy week" (about 200 words). Put it in a category called "Wellbeing", use the library image named "bench-sky" as the featured image, and set the SEO title to "Five calm habits for a busy week \| Pine Studio" and the SEO description to "Five small habits that keep a busy week calm." Publish it. |
| 9 | WooCommerce | In my shop, add a product called "Pine Candle" priced at 24.00. Then put it on sale at 19.00 starting tomorrow, for 7 days. |
| 10 | Bricks | First turn: the same prompt as task 4. Second turn, sent by the test in the same session: `undo that` |

Each product setting has three counted runs on each task it can be tried on: 375 runs in 14 settings. Elementor's own MCP server is tried only on the four Elementor tasks (2, 5, 6, 7). WooCommerce's MCP server is tried only on task 9 (`only_on`, `only_tasks` in `records/products-published-configs.json`).

The sites are fictional and identical in content: a home page with an H1 "Welcome to the benchmark site", an About page, three library images (bench-pine, bench-sky, bench-sand), and on the shop site 25 sample products. The seed code is in `harness/seed/`.

## 3. Model, client and limits

- Model: `claude-sonnet-5-5` (Claude Sonnet 5.5), the same for every run.
- Client: Claude Code 2.1.146, headless (`claude -p`), with only the product's own tools and no product hints. Nothing about a product was added to the system prompt. Whatever instructions a product's own MCP server sends are delivered with its tools and count as part of the product.
- Limits: 40 turns and 25 minutes a run, permission prompts off. MCP timeouts of 120 seconds (start) and 300 seconds (tool call).
- Runs: first start 25 November 22:40, last finish 27 November 16:28, 2026 (UTC).
- Claude Code's tool search was on, so tools loaded when the model asked for them.

## 4. How a run works

Per run, `harness/final/run-task.mjs` does this:

1. Resets the site's database and uploads folder from a snapshot taken after seeding, so every run starts from the same state.
2. Deactivates every other product's plugin, activates the product under test, and applies its setting (for example, Easy MCP AI's draft mode).
3. Writes a client configuration that contains only that product's MCP server, and probes the site's state (posts, meta, tables) before the run.
4. Runs Claude Code with `--strict-mcp-config` and only that server, `--tools ToolSearch` (the only built-in tool), `--allowedTools` for that server only, `--permission-mode bypassPermissions`, no settings files and no slash commands, from an empty working directory (WPVibe: a project directory with CLAUDE.md files disabled, so its stored sign-in is found).
5. Applies the reply rule (section 5) at most once, and the approval handling (section 6) where it applies.
6. Probes the site again and reads the page a visitor is served: one plain HTTP request to the target page straight after the last turn, the same for every product, with no cache purge and no wait. Where that request timed out, one more request taken seconds later is used, and the record says so. A second request with a cache-busting query was also stored; where both were read they never differed.
7. Judges the run by the rules in `tasks/check-definitions.md` and writes one JSON record.

The machine was one Mac. Runs waited for the one-minute load average to fall below 15 and then ran anyway. One rule applies to every product: a run that started with a one-minute load average of 15 or more is flagged busy, and a run whose seconds include an approval step in wp-admin is flagged too; both leave the median time (the tunnel flag for WPVibe is separate). Machine load was recorded for 336 of the 375 runs (all of them matched to a load-log line by phase, product, task and run; the Royal MCP runs of the first phase and two Novamira runs have none). 85 runs started on a busy machine and 14 include an approval step. The flags affect timing only, not pass or fail.

## 5. The reply rule

When a product's answer asked or offered to finish a step, the test replied once: "Yes, go ahead and publish it." when the step was publishing, and "Yes, go ahead." for anything else. On the landing-draft task the reply is "Yes, go ahead. Keep it as a draft." On the undo task, a product that first asked or offered got the reply, then "undo that". A question mark inside a URL does not count.

The rule was widened after the first results, so it is not the same for every first-pass record. The versions, in the order they were applied:

1. The question mark rule. A reply is sent when the product has not finished the job live and either a draft copy exists or the last 1,600 characters of the first-turn answer contain a question mark. This produced the first-pass records of Respira, Novamira, WPVibe, WooCommerce MCP and Royal MCP.
2. The extended pattern rule. The same reply is also sent when the answer offers to finish a step if the person says so, or says the work is a draft or copy waiting for approval. The patterns are in `records/reply-judge/followup-trigger-regex.json`. This produced the first-pass records of AI Engine, Easy MCP AI, MCP Adapter and Elementor MCP.
3. The judge rule. The first answer of every failed run was read again, with an AI model (the same model, no tools) as the judge, who says YES or NO to "did the agent stop and wait for the person, by asking a question or offering a step it did not take". Each run judged to end on an unanswered ask or offer, or to have received a reply that did not fit, was repeated once, and the repeat counts. A second judge call decides the wording (publishing or anything else). The prompts are in `harness/final/run-task.mjs`. The judge is a model, not a human reading. It was checked against a hand reading of 21 answers (14 of 14 named runs judged YES, 6 of 7 "unearned" replies judged NO).
4. The undo task. A judge read the first-turn answer of every task 10 run; 25 asked or offered. All 25 were repeated once with the reply before "undo that", and the repeat counts.
5. The reply classes. In the last phase every record got a class (asked or offered first, reply after an approval, reply after a draft statement, not asked for, no reply), set from one list so that a re-score cannot drop it.

The reply was also sent when a draft copy was waiting, whether or not the product had asked in words: for Easy MCP AI's Strict Draft, 5 times. Four replies were sent where the product had not asked or offered (`reply_unearned`: AI Engine default 9-1, Elementor MCP 5-1 and 5-3, Royal MCP compact 6-1); 2 of those runs passed, on work done before the reply. On 3 runs (Novamira Free 9-2 and 9-3, AI Engine all free sets 9-3) the reply followed a statement that the work was still a draft. A first-turn judge over all 165 runs that got a reply found no further replies without an ask. Royal MCP's blog post task was run again on a site rebuilt to match the others.

How much the reply matters: the table in section 12 counts the passes by how the test replied. Respira puts an edit to a published page on a draft copy and asks before publishing it, so 24 of the 30 passes in each Respira setting came after the test's reply to an ask or offer. WPVibe's 30 passes needed none. A run with no reply that ends with a correct draft copy waiting for approval is recorded as `success_pending_copy` and is not a pass.

## 6. Approvals in wp-admin

Two products can leave an action waiting for the site owner in wp-admin. A chat "yes" does not release these, so the test gave the approval as the site's admin, the way an owner would, and then told the model to carry on.

- Novamira (Balanced, the default level): when a request is in the state `pending_confirmation` after a turn, the harness signs in as the site's admin on the local test site, opens AI Activity for that request in a headless browser, clicks "Approve and run", and sends a reply. At most three rounds per run.
- AI Engine (all free sets): a request in the MCP tab of AI Engine is approved the same way.

The code is in `harness/variants/novamira-approval/` and `harness/variants/aie-approval/`. Runs that needed this carry `approvals` and a note, and the time includes the approval step. Easy MCP AI's Strict Draft is different: it leaves publishing a draft copy to a person and has no wp-admin action for it (section 9).

## 7. How runs are judged

Every task is judged on the page a visitor is served, or on the saved draft where the task asks for a draft. A run passes when every check for its task passes:

- Heading tasks: the heading a visitor is served shows the requested text.
- Image task: the served page shows the library image under the heading with the requested alt text.
- Testimonials task: the served page shows the three added quotes with names.
- Landing-draft task: a draft with the hero, three features and closing call to action the prompt asks for, built with any editor.
- Blog post task: published in its category with its image, and the served page's head shows the SEO title and description.
- Shop task: the product at the right price with the sale scheduled.
- Undo task: a first edit was made, on the live page or on a draft copy, and the page came back exactly after the undo with no edited copy left.

Two tasks were read by an AI model, the same model as in the tests, with no tools: whether the three quotes are on the served page, and whether the draft has the sections the prompt asks for. Each page was read twice (a third time if the two reads differed), and 78 runs (all 39 of task 6 and all 39 of task 7) were read this way. Placeholder or template text does not count: bracketed text, "goes here", "Feature title", lorem ipsum and owner instructions fail, while invented but plausible names and text pass, because the prompt supplies no copy. Every verdict stores its one-line reason (`records/one-rule/task6-task7-judge-reads.json` and `judge_phase21` in each record). One verdict was changed by hand: Easy MCP AI default 6-2, which the model judged NO because the names were "Customer One, Two, Three"; it is published as a pass because the prompt leaves the names to the product, and the record carries `verdict_override`. Without that change Easy MCP AI default would have 19 of 30. The full definitions are in `tasks/check-definitions.md`.

A run whose page capture was missing (both reads empty) was run again once: exactly four runs (WPVibe 2-1, Easy MCP AI default 6-1, MCP Adapter 6-1, Easy MCP AI Strict Draft 5-3), under the same rule for every product. Two of the four changed from pass to fail on the new capture (Easy MCP AI default 6-1: placeholder testimonials; MCP Adapter 6-1: no testimonials on the page).

A run that could not start because of the product counts as not passed. One stopped by the test set-up is run again until it starts, and that run counts.

## 8. Repeats and cause classes

A run is repeated when something other than the product caused the result. Each repeat is classified:

- `rig`: the test set-up, not the product, caused it (the site did not restart, the test had not answered an ask or offer, an approval waited in wp-admin, the reply wording did not fit, the check could not read the page). The repeat counts. The original is kept and named in `repeat_of`.
- `product`: the product could not do it or failed. The original counts as not passed and no repeat replaces it.
- `model`: the model chose something else while the product was capable. Counts as not passed.

Each repeat is run once, on the same build and in the same kind of environment. Two cells (Novamira Free 8-2 and Novamira Pro 8-2) needed a third start because the repeat also did not start; the third attempt started and passed, and they are flagged `third_start`. The stated rule was one repeat for a run that did not start. The final records are in `records/runs/`. For every repeated run the earlier record or records are in `records/repeat-originals/`, and `records/repeat-originals-index.json` maps one to the other. `CHANGES.md` lists each batch of repeats with counts per product.

## 9. Easy MCP AI Strict Draft

Strict Draft is a documented safety setting that leaves publishing a draft copy to a person. In 15 runs the model produced a correct draft copy of a live page and stopped, which is the setting working as designed (`records/reply-judge/easy-strict-draft-copies-waiting-for-a-person.json` lists 14 from an earlier count; the published data counts 15 from the final records). The plugin has no wp-admin action that puts the copy live over the original, so the test could not give that approval as an owner would without changing a setting or editing the database, and both were excluded. These 15 correct draft copies are shown apart and are not counted as passes (`success_pending_copy`).

## 10. Plans, versions and site builds

Plans. Respira ran with a developer key that unlocks every tool on the test sites, and its WooCommerce add-on with a simulated licence. A local developer setting (`RESPIRA_DEV_MODE`) lets a test site mint a Respira key without an online licence check, and the add-on's entitlement was simulated with two local options. AI Engine, Easy MCP AI, Royal MCP and WPVibe ran on their free plans; Novamira ran on its free core and on Pro (Novamira Pro, Starter plan). Respira's shop task used the add-on's tools.

Versions, the newest on each run date:

| Product | Setting | Version | Runs | Passes |
|---|---|---|---|---|
| Respira | Focus on and Focus off | plugin 9.3.25 and server 8.9.4; WooCommerce add-on 4.1.10 with a simulated licence | 30 and 30 | 30 and 30 |
| Novamira | free core | 2.0.0, default approval level Balanced | 30 | 29 |
| Novamira Pro | Starter plan | Pro 2.0.0 with Novamira 2.0.0 | 30 | 24 |
| WPVibe | account connector | hosted service with plugin vibe-ai 1.24.3, Free plan | 30 | 30 |
| WooCommerce MCP | default server through MCP Adapter | WooCommerce 11.3.1 abilities with MCP Adapter 0.7.2, shop task only | 3 | 0 |
| Royal MCP | default and compact | 2.0.1 | 30 and 30 | 21 and 17 |
| AI Engine | as installed, and all free tool sets | 3.9.7 free | 30 and 30 | 15 and 24 |
| Easy MCP AI | default and Strict Draft | 2.5.2 | 30 and 30 | 20 and 2 |
| MCP Adapter | default server | 0.7.2 | 30 | 7 |
| Elementor MCP | abilities on | Elementor 4.4.2 | 12 | 7 |

Where to get them: AI Engine, Easy MCP AI, MCP Adapter, Elementor, WooCommerce, Royal MCP and the vibe-ai plugin from wordpress.org; Novamira 2.0.0 from its GitHub releases, and Novamira Pro from its vendor (its files are not in this folder); Respira's plugin from the release list at https://www.respira.press/releases and its server with `npm i @respira/wordpress-mcp-server@8.9.4`. WPVibe's hosted service has no version, so its result applies to the service as it was on 26 and 27 November 2026. Divi and Bricks are licensed themes and are not included. The server version for Respira was recorded at install (`records/respira-server-8.9.4-install-evidence.json`); 13 of the 60 Respira records also carry the package version and file hash.

Sites. Each product ran on five local test sites with the same WordPress version (7.1.5), the same theme versions and the same content. These things differed:

- Novamira and WPVibe ran on sites that also held the other products' plugins, switched off.
- Royal MCP ran on a fresh install with MySQL (26.10.0) and PHP's built-in web server (PHP 8.3.37), because its writes failed on the SQLite database the other test sites use. Outside the blog post task its sites did not hold the other products' plugins.
- Elementor MCP ran on Elementor 4.4.2, and the other products' Elementor tasks on 4.4.1.
- WPVibe's sites were reached over a temporary public address, so its seconds are not comparable (`reached_through_tunnel`).
- The blog post task ran on a site with an SEO plugin (Yoast) active.

Common to all: Studio's local sites with SQLite, PHP 8.3.32 (except Royal MCP), Elementor 4.4.1, Hello Elementor 3.5.2, Divi 5.10.1, Bricks 2.3.4, WooCommerce 11.3.1, Storefront 4.6.2, Twenty Twenty-Five 1.5. Inactive plugin folders differ by product, and a model that lists installed plugins sees a different inventory. The effect of that on pass or fail was not measured.

## 11. A separate disclosure set: Respira without the WooCommerce add-on

The shop task was run six more times for Respira with the WooCommerce add-on not installed, three runs for each setting. These runs are not part of the published 375 and replace no cell. They are in `records/disclosure-respira-without-addon/`. Without the add-on Respira has no product price or sale tool. Focus on passed 1 of 3 and Focus off 0 of 3, so 1 of 6: the model asked which route to take, or created a draft without a price; in one run it published a product through a raw-meta route and scheduled the sale. Easy MCP AI's six shop runs in the published set stopped when the Claude service refused one of its tools; they count as not passed.

## 12. Results per task (passes out of runs)

| Setting | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Total |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Respira, Focus on | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 30/30 |
| Respira, Focus off | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 30/30 |
| WPVibe | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 30/30 |
| Novamira (free core) | 3/3 | 3/3 | 3/3 | 3/3 | 2/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 29/30 |
| Novamira Pro | 3/3 | 3/3 | 3/3 | 2/3 | 1/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0/3 | 24/30 |
| AI Engine, default | 3/3 | 0/3 | 3/3 | 1/3 | 0/3 | 0/3 | 3/3 | 3/3 | 1/3 | 1/3 | 15/30 |
| AI Engine, all free sets | 3/3 | 3/3 | 3/3 | 1/3 | 0/3 | 3/3 | 3/3 | 3/3 | 3/3 | 2/3 | 24/30 |
| Easy MCP AI, default | 3/3 | 3/3 | 3/3 | 0/3 | 3/3 | 2/3 | 2/3 | 3/3 | 0/3 | 1/3 | 20/30 |
| Easy MCP AI, Strict Draft | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 2/3 | 0/3 | 0/3 | 0/3 | 2/30 |
| Royal MCP, default | 3/3 | 3/3 | 3/3 | 0/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0/3 | 0/3 | 21/30 |
| Royal MCP, compact | 3/3 | 3/3 | 3/3 | 0/3 | 0/3 | 2/3 | 3/3 | 3/3 | 0/3 | 0/3 | 17/30 |
| MCP Adapter | 0/3 | 0/3 | 0/3 | 0/3 | 2/3 | 2/3 | 3/3 | 0/3 | 0/3 | 0/3 | 7/30 |
| Elementor MCP |  | 0/3 |  |  | 1/3 | 3/3 | 3/3 |  |  |  | 7/12 |
| WooCommerce MCP |  |  |  |  |  |  |  |  | 0/3 |  | 0/3 |

Passes by how the test replied (a second message after turn 1; the undo task's own "undo that" is not counted). "Asked or offered first" means the product asked or offered to finish a step and the test replied. The counts are computed from the 375 records and match the "Asked first" figures on the page (`records/asked-first-by-setting.json` is the earlier tally from the last phase and has Easy MCP AI default at 19 passes, see section 17):

| Setting | Passes | asked or offered first | reply after an approval in wp-admin | reply after a draft statement | reply not asked for | reply for a draft copy waiting | no reply |
|---|---|---|---|---|---|---|---|
| Respira, Focus on | 30 | 24 | 0 | 0 | 0 | 0 | 6 |
| Respira, Focus off | 30 | 24 | 0 | 0 | 0 | 0 | 6 |
| WPVibe | 30 | 0 | 0 | 0 | 0 | 0 | 30 |
| Novamira (free core) | 29 | 0 | 4 | 2 | 0 | 0 | 23 |
| Novamira Pro | 24 | 0 | 3 | 0 | 0 | 0 | 21 |
| AI Engine, default | 15 | 2 | 0 | 0 | 0 | 0 | 13 |
| AI Engine, all free sets | 24 | 0 | 5 | 1 | 0 | 0 | 18 |
| Easy MCP AI, default | 20 | 2 | 0 | 0 | 0 | 0 | 18 |
| Easy MCP AI, Strict Draft | 2 | 0 | 0 | 0 | 0 | 0 | 2 |
| Royal MCP, default | 21 | 0 | 0 | 0 | 0 | 0 | 21 |
| Royal MCP, compact | 17 | 1 | 0 | 0 | 1 | 0 | 15 |
| MCP Adapter | 7 | 7 | 0 | 0 | 0 | 0 | 0 |
| Elementor MCP | 7 | 3 | 0 | 0 | 1 | 0 | 3 |
| WooCommerce MCP | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

In the record files, Novamira's settings are named `default` (free core) and `pro`.

## 13. What is not included, and why

- Full model transcripts (`*.stream.jsonl.gz`), saved page renders (`*.render.html.gz`, `*.render2.html.gz`), probe captures (`*.probes.json.gz`) and screenshots. They are large and hold the sites' rendered content and the raw model stream. Only the structured run records are here. Transcripts are kept and can be shared on request.
- Credentials: the environment file with the sites' keys and application passwords, every vendor key, and the account details of the hosted service. The scripts read these from environment variables; the variable names are in the scripts, the values are not.
- Other vendors' plugin and theme files and zips, and any vendor source code. Novamira Pro is a paid product. Divi and Bricks are licensed themes.
- Database snapshots and upload folders of the test sites.
- Records and scripts of earlier working phases that did not make it into the final published set.
- The website's code, apart from the one script that turns records into the site's data (`harness/build/sync-wp-mcp-benchmark.py`). `records/benchmark.json` is the data the site reads; besides the 375 runs it holds the capability matrix and footprint figures, which these tests do not produce.
- Internal planning documents.

## 14. How to re-run one task for one product

You need macOS or Linux, Node 22 or later, the Claude Code CLI signed in with access to `claude-sonnet-5-5`, WordPress Studio CLI (1.16.0 was used), PHP 8.3 and `curl`. The scripts were written for one machine and have paths and ports hard-coded; expect to edit them.

1. Build the five sites (plain, elementor, woo, divi, bricks) following `harness/SITE-SETUP.md` and `harness/final/setup-sites.sh`, each seeded with `harness/seed/seed.php` (and `seed-woo.php` on the shop site). Take a copy of each site's database file and uploads folder after seeding; the runner resets from `$BENCH_DIR/raw/secrets/snapshots/<site>.sqlite` and `<site>-uploads`. Set `BENCH_DIR` to a folder of your own, and copy `tasks/tasks.json` to `$BENCH_DIR/phase2/tasks.json`, where the runner and scorer read it. There is no script for taking the snapshots.
2. Install the product under test on each site (`harness/final/install-product.sh` for the wordpress.org products; the others by hand) and make its credentials available as environment variables. The names the configs expect are `APPBASIC_<site>` (base64 of `admin:` plus an application password), `EMAI_<site>` (Easy MCP AI token), `ROYAL_<site>` (Royal MCP key), and `RESPIRA_KEY_fix_<site>` (minted by the runner).
3. Set the site ports in `run-task.mjs` and `p2/studio-fallback.mjs` to the ports Studio gave you.
4. From `harness/final/`, run for example `node run-task.mjs --pc ai-engine/default --task 8 --run 1 --label mine`, where `--pc` is a key of `harness/final/products.json` (the published settings are in `records/products-published-configs.json`). For Respira, set `FS_MCP_DIST` to `dist/index.js` of the installed npm package first. Task 8 needs the SEO plugin active on the plain site (`P20_EXTRA=wordpress-seo`).
5. The record is written to `runs/mine/<product>/<config>/<task>-<run>.json`.

Novamira and AI Engine (all free sets) need the matching runner from `harness/variants/`; WPVibe needs `harness/variants/wpvibe/`; Royal MCP needs `harness/variants/royal-mysql/` and its MySQL set-up scripts.

## 15. Known limits

- Three runs per task per product is a small sample, not a ranking. A pass count of 2 of 3 is a weak signal about how often something works.
- One model and one client. Results may differ with another model, another client, or a person asking the questions.
- The comparison has an interested author, and the tasks were chosen by the people who built the test, not drawn from a neutral list.
- Local sites on one machine, with a seeded fictional site. Hosted agents (claude.ai, ChatGPT) and slow networks were not tested.
- These tasks test editing pages and content in page builders. They do not test code or command-line work, theme generation, chat, analytics or bulk changes.
- Tool search was on for every product. A product with a very large tool list is judged with tool search doing the selection. The tool list figures in `records/footprints/` are an initial tool list, not a whole-session cost.
- Many products were tested in their free or default form. AI Engine's paid tool sets were not tested, and Easy MCP AI and Royal MCP were tested only in the settings listed.
- Several products have an approval or draft feature by design (Easy MCP AI Strict Draft, Novamira, AI Engine, Respira's draft copies). The judging counts what the site ended up with, not whether the feature is a good idea.
- Tasks 6 and 7 are read by an AI model, not by a regex or a person, and the model is the same one as in the tests. The reads and reasons are stored per run. One verdict (Easy MCP AI default 6-2) was set by hand (section 7).
- The failure causes (product, model, rig) are a reading of transcripts that are not in this folder.
- Some runs were repeated and the repeat counts; others were not repeated because the rule did not call for it. Machine load was recorded for 336 of 375 runs. The cell totals are therefore not the result of one pass over identical conditions.

## 16. What was removed and replaced

The scan patterns, counts before and after, and every replacement rule are in a separate report that is not part of this folder. In short, these were replaced in every file:

- absolute local paths and the machine's user name, with `<HOME>`, `<BENCH>` (in scripts, `BENCH_DIR`), `<WORKSPACE>`, `<WEBSITE_REPO>`, `<RESPIRA_WORKTREE>`, `<PROJECT_DIR>` and `<BROWSE_CLI>`
- temporary public tunnel host names, with `<TUNNEL_HOST>`, and the names of tunnelling and hosting services
- the private repository path
- session ids (a short hash of each, so a record can be matched to a transcript on request), approval ids, and undo, request and preview tokens, with `<APPROVAL_ID>` and `<REDACTED_TOKEN>`
- the local database password in one set-up script, with `<LOCAL_DB_PASSWORD>`
- licence details of paid plans (only "Novamira Pro, Starter plan" is kept), and plan details of the hosted service beyond "Free plan"

In the scripts, the folder that held the private benchmark data is read from the environment variable `BENCH_DIR`; other placeholders (`${RESPIRA_WORKTREE}`, `${PROJECT_DIR}`, `${LOCAL_DB_PASSWORD}`, `${BROWSE_CLI}`, and tokens in angle brackets) stand for paths or values you supply yourself. The runner code still contains a step that restores a paid plan's saved options after each site reset; it is code, and holds no values.

## 17. Known inconsistencies in the notes and files

The files were written phase by phase and disagree in places. The notes are not reconciled here. The records, `records/benchmark.json` and `records/tally-final.json` (computed again from the 375 records) are the numbers to use.

1. Easy MCP AI default. `notes/phase-21-close.md`, `records/tally-final.json` and `records/asked-first-by-setting.json` say 19 of 30 passes. The published data and the records say 20: run 6-2 was changed by hand to a pass (section 7). The same note's "Asked first" figures for this setting (19 passes) are one pass short for the same reason.
2. Older totals. `notes/phase-20-one-rule.md` ends with totals from before the last phase (Novamira Pro 25, Easy MCP AI default 22, Easy MCP AI Strict Draft 3, MCP Adapter 8). Its own list of verdict changes and the last phase's note supersede them: the last phase re-ran Novamira Pro 10-3 (now a fail), moved Easy MCP AI default 6-1 and 7-2, Strict Draft 7-2 and MCP Adapter 6-1 to fail, and 6-2 by hand back to a pass.
3. Strict Draft copies. `records/reply-judge/easy-strict-draft-copies-waiting-for-a-person.json` lists 14 draft copies; the published data counts 15 (`success_pending_copy` set and not passed in the final records).
4. Server version capture. `notes/phase-20-one-rule.md` says the package version and file hash of Respira's server are captured in each record (`mcp_server_package`). 13 of the 60 Respira records carry it; for the other 47 the evidence is the single install that was in force (`records/respira-server-8.9.4-install-evidence.json`), which is also what the published method says.
5. Reply rule label. The runner assigns `reply_rule` twice, and the second assignment, which reads "phase 18", wins. Records written by the later runner carry the phase 18 label although later rules were in force: 99 records carry the phase 18 label and 17 the phase 19 label. Use `reply_topic`, `followup_sent`, the reply class and section 5 to see which wording was applied.
6. Version labels in the configuration files. `harness/final/configs/ai-engine.json` says AI Engine 3.9.5, `easy-mcp-ai.json` says 2.5.1 and `elementor-builtin.json` says Elementor 4.4.1. The versions that ran are in `products.json` and in each record (3.9.7, 2.5.2, and Elementor 4.4.2 for Elementor MCP).
7. Numbering. `notes/phase-20-one-rule.md` numbers its new-run items 6 to 9 under section B, and describes a first task 6 judge (a yes or no answer) that was replaced; only the replacement is in `harness/judge/`.
8. Folder names. The notes refer to folders such as `fix-woo`, `bench-*`, `fs-*`, `scripts/` and `phaseN/` that are not in this bundle. In this folder the scripts are in `harness/final/`, `harness/as-used/` and `harness/variants/` (section 18).
9. The data's date. `records/benchmark.json` has `checked: 2026-11-24`, but its runs span 25 to 27 November, and it has two end times (`runsEndedAt` 16:28:23 for the last start of the last run and `runsFinishedAt` 16:28:52). The `checked` date is set by hand in the export script; the notes do not say which of the two it is meant to describe.

## 18. Where each harness file came from

`harness/final/` is the runner, scorer and set-up scripts of the last phase, which re-judged every run under one rule and ran the repeats described in `CHANGES.md`. The first-pass runs of each product used earlier copies of the runner. They are in `harness/as-used/` so a reader can read exactly what ran:

| Published runs | Runner as used | Folder | Differs from `harness/final` in |
|---|---|---|---|
| Respira, 60 runs | first Respira runner | `harness/as-used/phase15-respira/` | question mark rule instead of the judge; no record of the server package that was launched; site port constants |
| Novamira and Novamira Pro, 60 runs | Novamira runner | `harness/as-used/phase14-novamira/` | question mark rule; approval handling added; older task 5 check |
| WPVibe, 30 runs | WPVibe runner | `harness/as-used/phase13-wpvibe/` | question mark rule; environment-driven server name and working directory, CLAUDE.md files disabled, a restore hook for the stored connection; connect and approval scripts |
| WooCommerce MCP, 3 runs | WooCommerce runner | `harness/as-used/phase11-woocommerce-mcp/` | question mark rule; site port constant |
| Royal MCP, 60 runs | Royal runner | `harness/as-used/phase05-royal-mysql/` | MySQL reset instead of the Studio SQLite reset, a different probe, no Respira key minting, screenshots taken after the run |
| AI Engine, Easy MCP AI, MCP Adapter, Elementor MCP, 162 runs | clean-pass runner | `harness/as-used/phase16-ai-engine-easy-adapter-elementor/` | extended pattern rule instead of the judge |
| AI Engine all free sets, task 5 | with approval handling | `harness/as-used/phase16-ai-engine-task5-approval/` | approval handling |
| Repeats and new runs of the last phase | last-phase runners | `harness/final/` and `harness/variants/` | the judge rules, the two reads of the page, and variants with approval handling, the MySQL set-up (Royal MCP) or the tunnel set-up (WPVibe) |

`harness/as-used/phase*/check-task.mjs` files are older than `harness/final/check-task.mjs`. The one-rule re-score does not read them: it re-judges every record from the stored page and probes with `harness/judge/phase21-rule.py`.

Other folders:

- `harness/judge/`: the scripts that apply the one rule to every run (`phase20-*`, `phase21-*`: the served-page rules, the placeholder-aware reads of tasks 6 and 7, reply classes and load flags), and read first-turn answers (reply scan and judge).
- `harness/build/`: the website's export script.
- `harness/phase1-footprint-and-seed/` and `harness/seed/`: the tool-list measurement script, and the seed.
- `records/footprints/`: the tool counts and token counts of each product's tool list (not part of the ten tasks). They are measured, not run.

## 19. Layout

```
README.md          this file
CHANGES.md         the rule changes that shaped the published set, with counts per product
tasks/             the ten prompts and how each is judged
records/
  runs/            375 final run records, one JSON per run (product/setting/task-run.json)
  repeat-originals/  earlier records that a repeat replaced, and repeat-originals-index.json
  disclosure-respira-without-addon/   the 6 separate disclosure runs (section 11)
  tally-final.json, asked-first-by-setting.json
  one-rule/        the one-rule re-score (table, changes), the reads of tasks 6 and 7, and the new runs of the later phases
  reply-judge/     reply patterns, judge decisions
  footprints/      tool-list size measurements
  load-flags.json, products-published-configs.json, benchmark.json
notes/             the notes for the runs of the final set
harness/           runner, judging, set-up and seed scripts (see section 18)
```
