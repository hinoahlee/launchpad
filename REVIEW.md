# Review

Review the diff against [docs/conventions.md](docs/conventions.md): its rules, and its "Recipe: add a feature" for new
or changed routes, tables and pages. A broken rule is a blocker.

Look hardest at what no check can catch: a route without its guard, a query not scoped to the caller, a missing test
for a denied case, and a migration that breaks the release still running.

Skip what `pnpm verify:ci` already reports.
