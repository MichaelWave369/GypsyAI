# GypsyAI Pages: TIEKAT Local Brain v0.2.1

This is the second **incremental, non-destructive** phase of the GitHub Pages migration. It reuses original TIEKAT modules from src/lib/tiekat, not a new pseudo-intelligence layer.

## Implemented

1. Browser-based TIEKAT session routing, mode framing and reflection plans in site/src/tiekatBrain.ts, using the existing core, sessionMode and routing modules.
2. Original Oracle Council mode selection (Off, Oracle Council, Deliberation Oracle, Swarm Synthesis) with existing **deterministic** Council roster and summaries. This is a **planning frame for a single Ollama call**, **not** multiple model agents. The original provider-backed adapter is a stub; it is not used in this release.
3. Manual opt-in TIEKAT memory notes using the original memory schema and localStorage key. Explicit recall keywords select at most 3 relevant notes; no automatic extraction or auto-save of user/model conversations. Memory OFF by default, per-note deletion and all-note deletion; disabling memory deletes the saved notes.
4. Ancestry consent OFF by default. Only user-explicitly attached, numerically validated aggregate counts may go to Ollama while consent is enabled; user names and living-person data remain unsupported in Pages TIEKAT. Turning consent off detaches an ancestry packet.
5. UI execution receipt after local Ollama responds: TIEKAT route, selected note count, attachment flag, Council role plan, and visible **heuristic** verification flags from the original verifier.
6. The existing GitHub Pages React static deployment, local Ollama-only request path, chat persistence toggle and deterministic tools are preserved. No server runtime, cloud keys, hosted inference, weight copies, PhiStream activation or unapproved API calls.

## Known limits / honesty

- The model is **an already-running local Ollama model**, selected by the user; the browser does not train or load weights.
- Oracle Council in this PR is **deterministic planning** plus one Ollama response. There is no true multi-agent debate or independent inference.
- TIEKAT output verification checks length and out-of-scope keyword heuristics; it does not establish factual accuracy.
- Memory is stored unencrypted in this browser's localStorage if enabled. Users choose exactly what to remember. A saved note may contain private text and can be included in future local-model calls when its keywords match.
- A user may type sensitive details into ordinary chat manually; consent gating prevents automatic ancestry dataset inclusion, not words a user chooses to submit themselves.
- The legacy TIEKAT habitats, gravity models, artifact import, council continuity and full Oracle UI still require incremental migration.
- Direct browser → localhost Ollama remains subject to browser local-access/CORS policy. This PR adds no unsafe public proxy.
- PhiStream is an **experimental research engine** and is not exposed as a production chat provider.

## Tests and acceptance gates

Run from the repository root:

~~~sh
pnpm lint
pnpm test
pnpm build
pnpm pages:build
~~~

The new tests/pages-tiekat-local-brain.test.ts covers ancestry consent OFF/ON, rejection of unexpected identifying keys, Council's deterministic source, note recall ON/OFF and heuristic verification. In addition, inspect the Pages UI with Ollama disconnected and connected. Manually verify that no local model request occurs until the Send button is pressed, history and memory are opt-in, and toggling ancestry consent OFF removes pending attachments.

After CI passes, merge the PR to deploy Pages through GitHub Actions. The older Vercel-origin data is not automatically copied to GitHub Pages because browser storage is origin-isolated.

## G07 · Model Observatory and packet-first routing

The approved packet sets the effective route and mode, otherwise the explicit session mode applies; open reflection retains keyword routing. Astrology may include the tarot vocabulary only for attached symbolic keys (not a separate drawn spread). Packets exceeding 6,000 characters or invalid JSON are rejected instead of silently truncated; complete framed context must fit the existing 8,000-character transport boundary. SourceLock compares recognizable explicit body/sign, pairwise aspects, and house cusp sign expressions against approved astrology facts. It flags unsupplied explicit body-to-house membership. It does not verify degrees, cards, nuanced prose, negation, omissions, other modalities, scientific claims, or factual truth; a no-flags result is not validation. The model answer remains visible with review hints.

A01 is a reproducible synthetic input (2000-01-01 12:00 UTC, 0°/0°, tropical), calculated by the existing approximate reader, not a person's chart. Stage and Send each run manually with note memory and ancestry off and an empty conversation; switch model and stage again. Only exact unchanged A01 invitations and packets qualify. Compare within the same provider and Council setting; stochastic inference and device conditions vary. Last 30 observation records are tab-local, containing only model/provider, route, council, benchmark classification, elapsed time, outcome and counts. No benchmark automatically contacts a runtime, no external authority is granted, and no observation is persisted or sent. Timeouts are distinguished when the transport exposes TimeoutError; other failures are errors. No model competency ranking is inferred from the counts.

The Pages astrology packet preserves all calculated placements, aspects and house cusps, with presentation-only longitude/degree/orb/cusp values rounded to two decimals and redundant legacy output sections/allowed-term copies removed. The original chart numbers remain unchanged. Oversized complete packets are still rejected rather than silently cut.

## G08–G11 release train

- G08 registry groups the rolling A01 observations by provider, model tag, Council plan, budget and detected catalog connection. Three clean replies with three recognized source claims each and no recorded failures qualify as a narrow A01 reflection candidate. It is not weight identity, general competency, a ranking or a certification. Cancellation is recorded but not counted as a reply; only the last 30 observations are held.
- G09 Ollama budgets: Standard 120s/768 tokens, Extended 240s/1536, Deep 360s/3072. User selection only; no retry or provider fallback. Response must be complete, bounded assistant text. Length-limit, timeout and cancellation outcomes are differentiated. PhiServe remains fixed 120s/256 tokens. Browser-side abort cannot guarantee daemon termination or unloading. These limits include any generation/reasoning token accounting implemented by the chosen local runtime.
- G10 independent A01 pilot: select three distinct tags from one detected Ollama catalog, review exact public packet, then explicitly authorize up to three sequential Standard requests. Readers receive identical isolated inputs; no normal conversation history, notes, ancestry, private chart, existing deterministic Council plan, tool or service access. Each receives the same source frame. Both must return with >=3 recognized source facts, zero explicit source flags and zero scope flags before integrator receives full bounded candidate text as untrusted data plus the original packet. No truncation or fallback. Integrator is also checked; flagged responses are held for review, not promoted. Tags can point at the same weights; independent HTTP requests are not statistically independent or certified factual audits. Council text and outcomes stay separate from ordinary chat and last only in tab memory. No automatic run, no PhiServe Council pilot.
- G11 Home Bridge advertises GAIA's existing local reader/service offerings as an exportable, deterministic room proposal. Room ID null, owner review required; external authority NONE. No canonical Infinite Home registry, PhiTrust, TMC or PhiStream orchestration binding has been established. The Home Bridge is a local navigation/export surface, not another inference provider or permission broker.
