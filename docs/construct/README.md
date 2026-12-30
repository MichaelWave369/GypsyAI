# GAIA369 G05a · ΦConstruct reader training capsules

Baseline: 3bd6f627071b16b5cb5dba86cf8fff2808da9d91. Owner-authorized GAIA369 continuation. Five portable, versioned, inert lessons use the installed ΦConstruct `phi.program/1` contract. Each has two independent practice branches and a distinct transfer question. All case inputs are synthetic or public registry observations; no owner data, private prompts, external resources or live credentials are embedded.

| Reader | Loadable lesson |
|---|---|
| Astrology | [gaia-astro-v1.json](gaia-astro-v1.json) |
| Tarot | [gaia-tarot-v1.json](gaia-tarot-v1.json) |
| Hermetic | [gaia-hermetic-v1.json](gaia-hermetic-v1.json) |
| Gene Keys | [gaia-genekeys-v1.json](gaia-genekeys-v1.json) |
| Lineage | [gaia-lineage-v1.json](gaia-lineage-v1.json) |

Download one file and load it with your existing ΦConstruct program loader (or ask “Load the Construct with [filename]”). In a local installation, use `node scripts/program.js check PROGRAM.json` from the ΦConstruct skill and then `start`, `card`, `answer` and `view` for practice. The files include the answer keys: use the learner-facing card for a blind attempt. The [catalog](catalog.json) maps all five actual reader IDs to source entrypoints and training files. This catalog is GAIA metadata, not a normative extension of the Construct contract.

## Implementation and verification

- Local installed ΦConstruct program runtime: all five parses passed; all three choices on every practice branch, both sibling orders, all three transfer choices, early/repeated transitions, and learner-card answer omission checked. No learner attempts preserved.
- Exercised real reader source contracts by inspection, not live invocation; the existing repository's reader tests cover the underlying functions. The added CI test checks catalog coverage against actual reader capabilities, source entrypoints, exact top-level/branch fields and shape, distinct choices, and branch/transfer IDs.
- No application UI, reader logic, persistence, dependencies, model or permission change; external authority NONE. These are training artifacts, **not executable reader plugins**, an authenticated trust grant, or live cross-repository ΦConstruct integration. The canonical external PhiTrust and TMC contracts remain unavailable.
- Rollback: revert G05a. GitHub Actions exact candidate head must pass lint, tests, Next and Pages builds before merge.
