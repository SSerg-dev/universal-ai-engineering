# ADR-0022 — Draft-only Task Analyzer

Status: Proposed

The Task Analyzer accepts a bounded task description and calls one provider through a provider-neutral port. Providers receive the task and read-only reference definition bodies. They return bounded JSON with a suggested definition, goals, confidence, assumptions, evaluation ideas, unsupported needs and open decisions. This is untrusted data. Duplicate keys, unknown fields and invalid domain shapes fail validation.

The application uses the existing domain preparation contract to validate the proposed definition and compute its revision. It compares the exact ID and revision with an effect-free host review snapshot from [ADR-0021](ADR-0021-domain-host-manifest-approval.md). A match includes the trusted compatibility report and the reviewed host manifest revision. Otherwise the draft shows an explicit `NO_EXACT_PROFILE_MATCH` gap. Suggested evaluation ideas remain separate from executable evaluation bindings. A provider's declared unsupported needs remain visible. An unmatched profile or an unresolved need lowers effective confidence to low.

The response is a versioned draft that contains review data and no activation authority. It cannot supply approval, keys, execution callbacks or tool instances. Composition still requires its independent signed approval for the exact domain and host manifest. A reference match establishes structural compatibility for that snapshot. Whether it solves the operator's task remains a human judgment.

The offline adapter recognizes a small documented set of QA and documentation requests. Other descriptions produce a low-confidence proposal with an explicit gap. It provides deterministic verification and does not generalize from unsupported requests. External provider adapters and presentation over CLI, HTTP and Angular are outside 13-01.
