# Maintenance plan — simplify the learning-lab entry

Baseline tree: c96017c; the local merge 45447ae has the same tree. The user selected Workbench/QA as the primary learning surface. Keep the prior documentation/search scenario available only when explicitly selected.

- Make root / and the existing /workbench alias show Workbench. The former document inspector is available only at /legacy/docs (optional trailing slash in the Angular app). Remove misleading main-surface navigation to the document inspector; keep it out of the default experience.
- Keep all engine capabilities, approved domains, security checks, document tools, UI components, data, and tests. Do not introduce a new router, dependencies, or databases.
- Update the legacy preview and browser-test entry routes, active instructions, and concise README. Verify the default root and existing alias, the optional legacy shell, and the existing signed QA recovery regression in real Chromium. Run validate:all. No permanent or disposable PostgreSQL start.
