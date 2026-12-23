<!--
How to write this PR (for people and agents alike). These comments don't render.

Title: `type: what changed`, lowercase, imperative, under ~70 characters.
  Types: feat, fix, perf, refactor, docs, test, ci, chore.
  We squash-merge, so the title becomes the commit message on main.

Body:
- Write for a teammate skimming on their phone: short bullets, plain words.
- Say what changed and why. Don't narrate how the work was done or list every file.
- Fill in the sections that apply and delete the rest. Never leave a heading empty.
- Only claim checks that were actually run, and say what wasn't tested.
- Put long background (research, alternatives, data) in a <details> block.
-->

## Summary

<!-- 1–3 sentences: the problem or goal, and the user-visible effect. Link the issue if there is one: Closes #123 -->

## Implementation

<!-- Bullets: what changed and where. Name a file or component only when it helps a reviewer find it. -->

-

## Testing

<!-- What was run or checked, and the result. e.g. `make backend_tests` passes; new test covers X;
     `make layout-tests` for UI changes; checked on a phone. Before/after evidence for fixes. -->

-

## Screenshots

<!-- UI changes only; delete otherwise.

Use gh cli v2.99+ which adds support for --attach to directly attach images to PR descriptions.

| Before | After |
|---|---|
| | |
-->

## Deploy notes

<!-- Migrations, new env vars or config, manual steps, anything risky on release. Delete if none. -->

## Release note

<!-- One sentence a pool member would understand, or "None" for internal changes.
     Used to compile release notes later. -->
