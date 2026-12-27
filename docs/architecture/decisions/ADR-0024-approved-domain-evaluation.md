# ADR-0024 — Bind evaluation evidence to approved domain and host revisions

- Status: Proposed
- Requirement: DOM-03

Approved-domain composition may resolve one host-owned evaluation suite declared in the domain definition. The host preflights the binding ID and capability, validates the complete case set and includes its digest and the evaluator version in the signed manifest. Profiles with no suite keep their existing manifest. No request, model or blueprint can supply a suite or grant evaluation authority.

`uaos eval` with an approved profile uses the same composed agent and journals as ordinary runs. The first suite checks the offline QA profile. Its versioned report contains the domain ID, definition revision, manifest revision, suite identity and per-case run IDs and verdicts. The publisher verifies these bindings against the active profile before writing into the revision-scoped directory using the existing no-overwrite storage protocol. Reports exclude raw questions and answers. A failed check produces a failed gate. The runner and publisher check cancellation before publication.

Setup changes to a definition, manifest, suite or evaluator version require fresh operator approval. The existing iteration-selected evaluation format and behavior remain available. Profiles without a declared suite cannot run the approved-domain evaluation command.
