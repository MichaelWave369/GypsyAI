# GAIA369 · G02 reader expansion candidate

Controlling authority: owner-approved Operation GAIA369, existing Mothership Reader Contract v0.1, and preserved GAIA privacy/claim boundaries. Baseline main: ea6e9d791f0c910e3216215a892dd203a7243ad8.

| Requirement | Implementation | Acceptance evidence |
|---|---|---|
| G02-01 | Existing astrology adapter unchanged; four additive readers | Existing and new Mothership tests |
| G02-02 | Tarot accepts only catalog IDs and canonical spread order from a caller-confirmed draw; no redraw | Malformed/duplicate/order and receipt tests |
| G02-03 | Hermetic lookup retains named registry and separates interpretation | Registry tests |
| G02-04 | Gene Keys approximate modeled mapping; birth timestamp omitted from envelope | Mapping, date and privacy tests |
| G02-05 | Lineage counts only after explicit affirmative caller approval | Negative and privacy tests |
| G02-06 | No dependencies, network, storage, provider, UI or automatic sharing changes | Diff review; CI |

The functions are local library candidates, not wired into the public Pages UI or any live Reader Bus. Confirmation/consent are caller obligations, not authenticated attestations. The existing receipt is a truncated payload identity, not a signature or cross-language canonical hash. Derived data and small aggregate counts may still be sensitive; callers must independently authorize any export. No real personal data is required to run the tests.

G03–G09 (PhiTrust, PhiRemember, PhiConstruct, graphs, hardware, Sanctuary UI and live integration) remain deferred. No external service permissions are implied.

Verification gate: existing GitHub CI lint, tests, Next build and Pages build against the exact candidate head. Independent runtime/device verification remains separate. Rollback: revert the additive commit; historical reader behavior remains unchanged.
