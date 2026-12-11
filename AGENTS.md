## Branch and pull request continuity

Before changing code, inspect the existing branches and open pull requests for the task. Reuse the relevant active branch and pull request for follow-up, repair, reconciliation, and overlapping work.

Do not create a new branch or pull request merely because a task is ambiguous, underspecified, or arrives in a new conversation. Investigate first. If the intended branch or scope remains materially ambiguous, ask the maintainer before creating a branch or pull request. A request to investigate, review, reconcile, or fix does not by itself authorize a separate pull request.

Preserve existing work during reconciliation. Keep preview branch selection and source loading functional, and keep experimental work separate from production unless its inclusion is explicitly requested. Do not delete branches or discard unique commits as routine cleanup.

## Squash-only publication merges

Merge pull requests into main by squash merge only, after explicit maintainer approval and all required checks for the current head. Use the connector's `merge_method: "squash"` with expected head SHA, or `gh pr merge --squash --match-head-commit <sha>`. Do not use the GitHub default, merge commits or rebase-and-merge for PR publication. If squash is unavailable or fails, report the blocker; do not fall back to another merge method. Verify the merged commit has one parent. Apply this rule to agents, scheduled tasks and manual workflow-driven merges. This does not prohibit reconciliation of main into a working branch or authorised generated-output commits; never rewrite published main to clean up old merge history. Configure GitHub repository settings to allow squash merges only.

## Functional regression tests

Blocking tests must protect an observable functional, accessibility, security, data-integrity, canonical publication or governance requirement. Test actual navigation, valid destinations, keyboard/assistive access, readable and usable responsive content, evidence/assessment semantics, recovery behaviour and data contracts. Do not freeze editorial wording, subject-line text, exact counts of presentation items, CSS class names, typography, spacing, animation timing, artwork, border radii, grid columns or similar design decisions merely because a previous implementation used them. Prefer rendered browser behaviour and semantic identifiers over source snapshots. Where an exact value is a genuine canonical data or public contract requirement, document why. Component-specific styling checks may be non-blocking review guidance; do not introduce new brittle design gates. The shared design-system contract below remains a blocking requirement. Retain meaningful existing functional checks when refactoring.

## Shared design-system consistency

CAM's shared palette and typography are intentional cross-site contracts, not discretionary component styling. Retain the palette/theme validator and the canonical font-family tokens. New or revised public UI must inherit approved shared theme, surface, text, accent, semantic-status and typography tokens; do not introduce ad hoc colour palettes, font families, external font imports or page-specific replacements. Semantic alignment and harm colours must preserve their distinct governed meaning and remain legible in light and dark appearance. Use the existing semantic tokens rather than inventing new status colours. Any change to the shared palette or font families requires explicit maintainer approval and a corresponding central design-system update, not a local override. Layout, spacing, font sizes, animation, border radii and editorial text may evolve within that system, subject to usability and accessibility. Do not remove shared design-system validation during component-test cleanup. Existing legacy style exceptions are not permission to add new ones.

## Public-interface and third-party authoring rules

This repository publishes material for external readers. Public pages, labels, summaries, datasets, generated reports, and other visitor-facing surfaces must be written for a third party who has no access to the authoring conversation, agent handoff, repository work plan, migration history, or maintainer context.

Agents must:

* present substantive governance content directly and in plain public-facing language;
* treat repository workflow, agent coordination, migration state, branch management, validation tasking, reconciliation instructions, and maintainer TODOs as internal implementation material rather than public copy;
* not expose agent handoffs, internal work-package language, "next action" instructions, branch-state narration, migration notes, validator instructions, temporary implementation tasking, or conversational shorthand on public pages merely because those values exist in upstream records or metadata;
* distinguish legitimate public provenance from internal workflow. Evidence provenance, publication state, implementation status, source limitations, and other audit-relevant facts may be public where they help a third party assess the record, but they must be expressed as durable factual statements rather than instructions to the next maintainer or agent;
* prefer visitor-facing concepts over repository or architecture terminology where the latter is only meaningful internally;
* ensure generated reports and public record projections apply the same third-party standard as hand-authored pages; and
* remove inappropriate material from the public component or projection itself. Hiding internal content with CSS is not a sufficient repair.

When upstream data contains both substantive record content and internal routing or workflow metadata, the public interface must select and present the substantive content rather than mechanically rendering every available field.

## Static site output

The public site is served from `/docs`. When modifying UI, data-loading, or page-rendering code, agents must run the appropriate build/export/sync command and commit the resulting `/docs` changes. A PR that updates only `src/` but leaves `/docs` stale is incomplete unless the repository has been migrated away from `/docs` deployment and the PR documents that migration.

## Docs publication validation

Website work is incomplete unless the published `/docs` output is updated. This repository publishes GitHub Pages from `/docs`. After editing website source files, run the site build/export step or manually propagate the output to `/docs`, then run `python scripts/validate-docs-published-output.py`. Pull requests that change website source without updating `/docs` should fail validation.
