---
name: rebase
description: Rebases a git branch onto a new base, restacks dependent branches, or rewrites branch history, carefully and verifiably: backup branch first, conflicts resolved by intent, the result proven against the old state with diffs, then a gated force-with-lease push pinned to an observed SHA. Use whenever the user asks to rebase, put a branch on top of another, update or sync a feature branch with main or development, repair a branch after its base was rebased or squash-merged, resolve rebase conflicts, restack, or reorder, drop, squash or reword commits, even if they do not say "carefully". Not for a plain fast-forward pull or an ordinary merge.
---

A rebase rewrites commits. "Nothing got lost" is only true if you can prove it, so every step either keeps a way back or produces evidence. A conflict-free replay proves nothing about correctness, and a green build proves little. Report evidence (commands and what they showed), never impressions.

## Proportionality

Match the effort to the job. The backup (step 2) and the gated push (step 7) are never skipped.

- Clean replay of one branch onto its target (no conflicts, no drops, no merge commits, no dependents): steps 0 to 3, then checks 2, 3, 4, 6 and 7 of step 6, then step 7. Move to the next row the moment a conflict, a dropped commit or a dependent shows up.
- Any conflict or resolution: also steps 4 and 5 and checks 1, 5, 8 and 9 (read `references/verification-details.md` for 8 and 9).
- Stacked or dependent branches, a rebased or squash-merged parent, merge commits in the range: read `references/stacked-and-merges.md` at step 1.4, before planning.
- Dropping specific commits (by choice, or because `git cherry` shows them already upstream), or reorder, split, squash or reword: read `references/history-edits.md` for the todo recipes. Without a new base it replaces steps 1.4, 3 and 4 only; the backup (step 2) and the checks still apply. A lone reword or fixup of the tip commit needs only the backup and the tree check (`git diff <before> <after>` is empty).

## 0. Rules that hold on any harness

These restate what many harnesses already enforce, so they also hold where none does.

- Keep a way back: no history rewrite without a backup branch (step 2). Never `git reset --hard` or `git checkout --` over work you have not looked at. Look before you overwrite or delete a branch or file: show what it points at first.
- Rewriting or deleting remote state is outward-facing and hard to reverse. Push and backup deletion are gated (step 7); approval given for one branch or one earlier task does not carry over to the next. Never bare `--force`. Never push a backup ref (a bulk push such as `git push --all` or `--mirror` would).
- Never skip hooks (`--no-verify`) or signing. A rebase re-creates commits, so original signatures are lost and replayed commits are signed only if signing is configured: say so when the originals were signed. Never add your own attribution to commits. Keep original commit messages, authors and dates, except messages the user approved rewording (step 5); follow the repo's commit conventions for any commit you must create.
- Never stash, commit or revert the user's uncommitted work unprompted, automatic stashing included (`--no-autostash`, step 3).
- Never skip a replayed commit to get past a conflict; a skip needs the proof of step 4.2.
- Where an interactive editor is unavailable (most agent harnesses), make git non-interactive: `GIT_EDITOR=true`, and `GIT_SEQUENCE_EDITOR=true` when you use `rebase -i --autosquash`. Never hand-edit a todo list you cannot see.
- When two readings of the request or two valid resolutions exist, name them and ask. Do not pick silently.
- Commands here are bash. In PowerShell set environment variables with `$env:NAME = '...'` instead of the inline `NAME=... git` form, and write the two sides of a diff comparison to temp files.

## 1. Scope the job (read only)

1. `git status`: stop and ask if the tree is dirty or a rebase, merge or cherry-pick is in progress. `git worktree list`: if the branch or a dependent is checked out in another worktree, stop and ask.
2. `git fetch` the remote that holds the target and the branch (not necessarily `origin`; see `branch.<name>.remote`), without `--prune`: pruning deletes remote-tracking refs, and a deleted parent's old tip may exist nowhere else. Resolve the target to its freshest ref: if a local target is behind its upstream (`git rev-list --count <target>..<remote>/<target>`), rebase onto the upstream ref, say so, and leave the stale local branch alone unless asked. If the local target has unpushed commits or diverged from its upstream, ask which one is meant. Record the new base as a SHA, because later fetches move refs. Compare the local tip with its remote counterpart (`git rev-list --left-right --count <branch>...<remote>/<branch>`): the reflog is local and does not show remote rewrites. Unexpected divergence: stop and ask. A branch with no remote counterpart was never pushed: say so (step 7 then needs a plain push, not a lease).
3. Record the old tip (`git rev-parse <branch>`) and the old base (`git merge-base <branch> <new-base>`; for a stacked branch the boundary of `references/stacked-and-merges.md`, not simply the parent's old tip). When resuming earlier work on this branch, compare the current tip with the one you recorded or reported. If they differ, stop and explain the difference from `git reflog show --date=iso <branch>` before going on. Reflogs expire, so an unexplained difference is itself worth reporting.
4. Inventory: `git log --graph --decorate --oneline <new-base>..<branch>` (any other branch shown inside the range is a parent or dependent), and `git cherry -v <new-base> <branch>` (`-` lines are patch-equivalent to something in the base and get skipped; list them to the user). What the base brings: `git log --format='%h %an %s%n%b' <old-base>..<new-base>`, restricted to the paths the branch touches (`-- $(git diff --name-only <old-base> <branch>)`, skipped when that list is empty or has unusual paths) when the range is large. Messages and squash bodies carry intent and announced plans (a follow-up PR, a moved responsibility): read them before resolving conflicts and mention the relevant ones in the report.
   Read `references/stacked-and-merges.md` now if any holds: merge commits in the range; commits in the range that are not this branch's own (a parent's, same subjects); `git branch -a --contains <old-tip>` lists other branches; the user mentions a stack, a rebased parent or a squash merge. `git cherry` cannot see a squash merge; that file covers it.

## 2. Back up

Per branch to be rewritten, and per branch whose ref lies inside the range (step 1.4 decorations; `rebase.updateRefs` could otherwise move it, see step 3): check the name is free, then `git branch backup/<branch>-pre-rebase <old-tip>`. Tell the user the old tip hash. This is the baseline for every check below. Never reuse or overwrite an existing backup branch: when one exists from an earlier run, add a counter (`-pre-rebase-2`) and leave the old one alone.

## 3. Run the rebase

Start every rebase as `git -c rebase.updateRefs=false rebase --no-autostash ...` (the `--no-autostash` part not on `--continue`, `--skip` or `--abort`, which reject it). Otherwise a `rebase.autoStash` config stashes and restores the user's work silently, and `rebase.updateRefs` silently moves every other branch that points into the range, with no backup. Always name the `<branch>`, so a different checked-out branch or a detached HEAD is never rewritten by mistake.

- Plain: `git -c rebase.updateRefs=false rebase --no-autostash <new-base> <branch>`
- Stacked or to drop a stale base: `git -c rebase.updateRefs=false rebase --no-autostash --onto <new-base> <old-base> <branch>`

## 4. Resolve conflicts without losing anything

Resolve per commit, then `git add` and `GIT_EDITOR=true git rebase --continue`. In a rebase `--ours` is the new base (what you are building on) and `--theirs` is the commit being replayed, the reverse of a merge: check which side you take before using `git checkout --ours/--theirs`. For each conflict:

1. Find the intent of both sides: what upstream changed and why (`git log -p <new-base> -- <file>`, commit messages), and what the replayed commit (`git show REBASE_HEAD`) is for. Read the surrounding code, not just the markers.
2. Decide the outcome.
   - One side fully supersedes the other: take it, and say which and why.
   - Independent intents: combine them in one coherent result. Keep both sides' comments, tests and guard conditions.
   - Truly contradictory: stop, show both versions and what each preserves, and ask. Recommend one.
   - Generated files and lockfiles: regenerate with the tool, do not merge by hand.
   - A commit whose purpose the base now fulfils: first confirm the base covers every hunk, tests and comments included. Then take the base's version of the files and let the commit shrink, or skip it, rather than keeping two implementations. Whatever the base does not cover stays.
3. Re-check the merged region for semantic fit. Text that merges cleanly can still be wrong when both sides touched related logic (renamed parameter, changed contract, moved responsibility). Auto-merged hunks near conflicts deserve the same reading.
4. Zero markers left (`git grep -n -E '^(<<<<<<<|>>>>>>>)'`) and `git diff --check` clean (it also catches `=======` lines). With `rerere` enabled a recorded resolution may be applied without markers: read what it produced like any other resolution.
5. Once the replay is done, reproduce what it cannot carry: changes that exist only because the new base differs (for example a signature the base changed), and manual edits from dropped merge commits. Put each inside the commit it makes correct (for a merge edit, the last replayed commit touching that file): `git commit --fixup=<sha>`, then `GIT_SEQUENCE_EDITOR=true git -c rebase.updateRefs=false rebase --no-autostash -i --autosquash <new-base> <branch>` (add `--rebase-merges` when the branch keeps merge commits, or this second rebase flattens them), so no intermediate commit is wrong on its new base. If no commit fits, or it is genuinely new work, make a separate commit. Do not bury substantial new behavior inside a replayed commit that someone else authored: a resolution makes the commit work on the new base, it does not extend what the author wrote.

## 5. Keep commit messages true

Once the rebase is complete, run `git range-diff ob..ot nb..nt` (check 6.4; `ob`, `ot`, `nb`, `nt` as defined in step 6). A commit message is a claim about its diff, and a rebase changes diffs (code moved to the base, a commit shrank or grew). Compare the message of every commit that is `!` there (or a same-subject `<`/`>` pair, see check 6.4), and of every commit you resolved, with `git show --stat <new-commit>`.

- Where a message no longer matches, propose the rewording: what the commit now does, claims that moved to the base dropped, still-true rationale kept. Apply it only on a yes, because the message is the author's statement; commits you authored in this job need no approval. Never reword `=` commits. Keep the author.
- Reword with the non-interactive recipe in `references/history-edits.md`, then prove the tree did not change: `git diff <before> <after>` is empty. Rewording changes every later hash, so run step 6 on the final tip.
- When a commit is dropped because the base supersedes it, check that its body has no rationale that exists nowhere else; if it has, say so in the report.

## 6. Verify with evidence

Let `ob`/`ot` be old base and old tip (use the backup branch for `ot`; for a stacked branch `ob` is the boundary of `references/stacked-and-merges.md`), `nb`/`nt` the new base (the SHA recorded in step 1.2) and new tip. With dependents, run every check for every branch, plus the stack-wide check in that file. Run these and report what each showed. Checks 2 and 3, and the whole-tree part of check 1, assume a faithful transplant. When commits were dropped, superseded by the base or reworked on purpose, they differ by design: say so, and rely on the branch scope part of check 1 and on checks 4 to 9 (9 in particular) instead of forcing them to zero.

1. Scope, file level.
   - Whole tree: `git diff --name-only ot nt` must be a subset of `git diff --name-only ob nb`.
   - Branch scope, always valid: `git diff --name-only nb nt` must be a subset of `git diff --name-only ob ot`. An extra file is base content that leaked into the branch (or a resolution you must justify); a missing file is a lost change unless its commit was dropped on purpose or the base now provides it. State the result for every extra and missing file.
2. The branch's own change is preserved: compare `git diff -U0 ob ot` with `git diff -U0 nb nt` after stripping `index` and `@@` lines (`-U0` drops context lines, which differ whenever the base touched nearby code). Any difference must be exactly your conflict resolutions; explain each hunk.
3. The base's change is present: `git diff -U0 ot nt` against `git diff -U0 ob nb` (same stripping). The difference is exactly your resolutions.
4. Per commit: `git range-diff ob..ot nb..nt`. `=` unchanged, `!` changed (explain each), `<` dropped and `>` added (justify each: patch already upstream, merge commit dropped and its content reproduced, now empty). A commit whose diff changed a lot in conflict resolution can show as a `<` plus a `>` with the same subject instead of `!`: pair them by subject and treat the pair as `!`. Range-diff ignores merge commits, so cover those via `references/stacked-and-merges.md`.
5. Byte-identical where it matters: every file the branch touched that the base did not (`git diff --name-only ob ot` minus `git diff --name-only ob nb`) must be unchanged between old and new tip: `git diff --exit-code ot nt -- <those paths>` (unlike comparing blob hashes, this handles deleted, added and mode-changed files). Whole-file diffs with no logic change signal a line-ending or encoding slip; fix it, do not ship it.
6. Ancestry: `git merge-base --is-ancestor <new-base> <branch>`, and every commit you meant to keep is present: `git log --oneline nb..nt` against the inventory from step 1.
7. Mechanical: no conflict markers, `git diff --check`, and the repo's own build and tests for the touched projects. Say what ran and the counts.
8. Interaction gaps: name the code where upstream and branch both changed related behavior and whether a test covers it. If none does, report the gap and offer a test; mutation-check a new test when cheap (`references/verification-details.md`).
9. Line audit, including files both sides touched: every removed line of `git diff -U0 ot nt` must be one the base also removes (`git diff -U0 ob nb`) or something you can explain (moved to the base, replaced by, intentionally gone); every added line must be in the base's diff or one of your documented resolutions. Whatever you cannot explain is a loss (or an extra) until proven otherwise. A set-comparison command to find the candidates is in `references/verification-details.md`.
10. Messages: list the commits you reworded and why (step 5), or say none needed.

Any check that fails or cannot be run is reported as such. Do not summarize it away.

## 7. Report, then publish only as authorized

Report: branch, new base, backup name and old tip, commits dropped and why, each conflict and how it was resolved (which side, combined, or asked), messages reworded, the evidence from step 6, remaining gaps.

Then stop, unless the request already authorizes the push. Never push in the same breath as an unanswered question.

- Pushing: `git fetch <remote>`, compare `<remote>/<branch>` to the recorded old tip; if the remote holds commits you have not seen, stop and ask. Then `git push --force-with-lease=<branch>:<observed-sha> <remote> <branch>`, pinned to the SHA you inspected: a bare lease compares against the local remote-tracking ref, which a background fetch may have refreshed unseen. If rejected, fetch, review the new remote commits and ask the user; never just refresh the expected SHA. Confirm local and remote are in sync afterwards. Warn first if others may have based work on the branch. A branch that was never pushed needs no force: a plain push, once authorized.
- If the user pushes themselves, do not assume it happened: `git fetch` and confirm `<remote>/<branch>` equals the local tip before treating the work as published.
- Backup cleanup, only after the push (or the user's confirmation that it is not needed) and with the user's yes: list every `backup/*` branch this job created with what it points at, then `git branch -D` the ones the user approves (they are unmerged, so `-D`), and state each old tip hash once more so it can be recovered via reflog.
- Do not touch the stale local copy of the target, other branches, or tags unless asked.

## 8. Way back

Mid-rebase: `git rebase --abort`. After: the backup branch is the truth. Restoring it overwrites the branch, so show the user what would change and get a yes first. `git reflog` is the fallback if the backup is gone.
