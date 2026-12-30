# GAIA369 G03a — local capability and review boundary

Baseline: G02 merge f42850b357feab67a506c10826bb2bfc92b16c14.
Authority: owner's approved GAIA369 roadmap and existing Mothership v0.1 envelope. The canonical PhiTrust Universal R10 implementation/schema is not available to this integration pass; no compatibility claim is made, and no broker is activated. G03 external integration is deferred rather than guessed.

| Requirement | Implementation | Verification |
|---|---|---|
| G03-01 | Five advertised readers; no permission conferred by discovery | capability test |
| G03-02 | Only same-process inspect-local recipient/action; exact reader and full SHA-256 of serialized resource | negative scope and mutation tests |
| G03-03 | explicit confirmation; one use; five-minute local clock; revoke; fail closed | approval, expiry, revoke and replay tests |
| G03-04 | bounded snapshot; no network, model, persistence or external authority | diff and size tests |

This local preview helper is not authentication, a security sandbox, signature, trusted time, independent provenance verification or a PhiTrust grant. Caller has original source data; local consent is an operator attestation. SHA-256 identifies exact JSON bytes, not an authenticated cross-language canonical artifact. Expiration/revocation clear the retained string on calls; no promise of secure erasure or memory clearing by timer is made. No actual user data tested. Existing UI, storage, model, reader schema and runtime paths stay intact. No dependency changes.

Future G03b: acquire pinned canonical PhiTrust specification and qualified evaluator plus authenticated broker identity, grant, replay, expiry, revocation, and runtime authorization evidence before connecting any service. G04 external memory remains blocked until actual authority and continuity contracts are available. Local UI work can proceed independently with synthetic public inputs and authority NONE.

Gate: exact-head CI lint, tests, Next build, Pages build, unchanged baseline before merge. Rollback: revert additive commit.
