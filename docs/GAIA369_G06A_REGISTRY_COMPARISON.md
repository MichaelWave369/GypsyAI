# GAIA369 G06a — source-separated local registry comparison

Baseline 7a7c712d3886243a93576257e1781b6d9ea56260. The installed Golden Dawn-inspired and Thoth-inspired registries are named differently but all six data sections contain the same 94 keyed records (10 sephiroth, 22 paths, 4 suits, 10 numbers, 36 decans, 12 signs). Their metadata descriptions differ. This is an exact comparison of stored project content, not an independent historical audit. Existing cross-tradition historical concordance is unchanged.

The Reading Room's Reader Review Lab now exposes the six-section comparison with per-record source values, explicit matching/different/left-only/right-only status, and duplicate-key refusal. Keys are section-specific; object ordering is ignored, array order retained. No numeric truth score, model, network, external authority, or private data. The existing approval workflow is unchanged; this panel shows only public registry entries.

Tests pin current 94 matches, test synthetic divergence and one-sided entries, and reject duplicate keys. If intentional registry edits change the baseline, update the expectation with recorded provenance rather than hiding drift. CI exact-head lint/test/build/Pages required; post-merge browser interaction check separate. Rollback: revert this additive commit.
