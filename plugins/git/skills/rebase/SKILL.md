---
name: rebase
description: Rebases a git branch onto a new base, or restacks branches that build on each other, carefully and verifiably. Backup branch first, conflicts resolved by intent so nothing is lost, the result proven against the old state with diffs, then a gated force-with-lease push and backup cleanup. Use whenever the user asks to rebase, put a branch on top of another, update or sync a feature branch with development or main, repair a branch after its base was rebased or merged, resolve rebase conflicts, or restack dependent branches, even if they do not say "carefully" or "safely". Not for a plain fast-forward pull or an ordinary merge.
---

A rebase rewrites commits. "Nothing got lost" is only true if you can prove it, so every step either keeps a way back or produces evidence. A conflict-free replay proves nothing about correctness, and a green build proves little. Report evidence (commands and what they showed), never impressions.

## 0. Rules that hold on any harness

These restate what many harnesses already enforce, so they also hold where none does.

- Keep a way back: no history rewrite without a backup branch (step 2).
- Prefer the safer variant of every destructive command: `--force-with-lease`, never bare `--force`; never `git reset --hard` or `git checkout --` over work you have not looked at.
- Look before you overwrite or delete a branch or file: show what it points at first.
- Rewriting or deleting remote state is outward-facing and hard to reverse. Push and backup deletion are gated (step 6); approval given for one branch or one earlier task does not carry over to the next.
- Never skip hooks (`--no-verify`) or signing. Never add your own attribution to commits. Keep original commit messages, authors and dates; follow the repo's commit conventions for any commit you must create.
- Never stash, commit or revert the user's uncommitted work unprompted.
- Where an interactive editor is unavailable (most agent harnesses), make git non-interactive: `GIT_EDITOR=true`, and `GIT_SEQUENCE_EDITOR=true` when you use `rebase -i --autosquash`. Never hand-edit a todo list you cannot see.
- When two readings of the request or two valid resolutions exist, name them and ask. Do not pick silently.

## 1. Scope the job (read only)

1. `git status`: stop and ask if the tree is dirty or a rebase, merge or cherry-pick is in progress.
2. `git fetch --prune`. Resolve the target to its freshest ref. If the target is a local branch behind its upstream (`git rev-list --count <target>..origin/<target>`), rebase onto the upstream ref, say so, and leave the stale local branch alone unless asked.
3. Record the old tip (`git rev-parse <branch>`) and the old base (`git merge-base <branch> <new-base>`, or the parent branch's old tip when stacked, see below).
4. Inventory what will be replayed: `git log --graph --oneline <new-base>..<branch>`.
   - Merge commits: `git show --cc <merge>`. A non-empty combined diff is manual resolution work ("evil merge") that is silently dropped by a linear replay and also by `--rebase-merges`, which re-creates the merge automatically. Plan to reproduce that content explicitly (step 4.5) and prove it with step 5.
   - Commits already upstream: `git cherry -v <new-base> <branch>`. Lines with `-` are patch-equivalent to something in the base and get skipped. List them to the user.
5. Stacked branches. If the branch contains old copies of commits that its parent branch has since rewritten (same subjects, other hashes), a plain rebase would replay those stale copies. Find the boundary, the last commit that belongs to the parent (match subjects against the parent, its reflog or its backup), and use `--onto` with it as the old base.
6. Dependents: `git branch -a --contains <old-tip>` lists branches built on this one. They need restacking after this branch. Record every old tip and boundary now, because after the rewrite the old hashes are reachable only through backups. Work bottom-up, one branch at a time, each fully verified before the next.

## 2. Back up

Per branch to be rewritten: check the name is free, then `git branch backup/<branch>-pre-rebase <old-tip>`. Tell the user the old tip hash. This is the baseline for every check below. Never reuse or overwrite an existing backup branch.

## 3. Run the rebase

- Plain: `git rebase <new-base>`
- Stacked or to drop a stale base: `git rebase --onto <new-base> <old-base> <branch>`
- Keep merge topology: add `--rebase-merges`. Default linearization drops merge commits. Either is fine only when the user wants that shape and step 1.4 shows the merges carry no manual edits, or you reproduce those edits yourself.

## 4. Resolve conflicts without losing anything

Resolve per commit, then `git add` and `GIT_EDITOR=true git rebase --continue`. For each conflict:

1. Find the intent of both sides: what upstream changed and why (`git log -p <new-base> -- <file>`, commit messages), and what the replayed commit (`git show REBASE_HEAD`) is for. Read the surrounding code, not just the markers.
2. Decide the outcome.
   - One side fully supersedes the other: take it, and say which and why.
   - Independent intents: combine them in one coherent result. Keep both sides' comments, tests and guard conditions.
   - Truly contradictory: stop, show both versions and what each preserves, and ask. Recommend one.
   - Generated files and lockfiles: regenerate with the tool, do not merge by hand.
3. Re-check the merged region for semantic fit. Text that merges cleanly can still be wrong when both sides touched related logic (renamed parameter, changed contract, moved responsibility). Auto-merged hunks near conflicts deserve the same reading.
4. Zero markers left (`git grep -n -E '^(<<<<<<<|=======|>>>>>>>)'`) and `git diff --check` clean.
5. Reproduce what the replay cannot carry: manual edits from dropped merge commits, and changes that exist only because the new base differs (for example a signature the base changed). Put each inside the commit it makes correct (for a merge edit, the last replayed commit touching that file): `git commit --fixup=<sha>`, then `GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash <new-base>`, so no intermediate commit is wrong on its new base. If no commit fits, or it is genuinely new work, make a separate commit.

## 5. Verify with evidence

Let `ob`/`ot` be old base and old tip (use the backup branch for `ot`), `nb`/`nt` the new base and new tip. Run these and report what each showed. Commands are bash; in PowerShell write the two sides to temp files and compare.

1. Nothing lost, nothing extra, whole tree: the files that differ between old and new tip must be a subset of the files the base changed.
   `git diff --name-only ot nt` against `git diff --name-only ob nb`
2. The branch's own change is preserved: compare `git diff ob ot` with `git diff nb nt` after stripping `index` and `@@` lines. Identical means the same change was transplanted. Any difference must be exactly your conflict resolutions; explain each hunk.
3. The base's change is present: `git diff ot nt` should equal `git diff ob nb` (same stripping). Identical when the replay was clean; otherwise the difference is exactly your resolutions.
4. Per commit: `git range-diff ob..ot nb..nt`. `=` unchanged, `!` changed (explain each), `<` dropped and `>` added (justify each: patch already upstream, merge commit dropped and its content reproduced, now empty). Range-diff ignores merge commits, so cover those via step 1.4.
5. Byte-identical where it matters: every file the branch touched that the base did not must have the same blob: `git rev-parse ot:<path> nt:<path>`. Whole-file diffs with no logic change signal a line-ending or encoding slip; fix it, do not ship it.
6. Ancestry: `git merge-base --is-ancestor <new-base> <branch>`, and every commit you meant to keep is present: `git log --oneline nb..nt` against the inventory from step 1.
7. Mechanical: no conflict markers, `git diff --check`, and the repo's own build and tests for the touched projects. Say what ran and the counts.
8. Interaction gaps: name the code where upstream and branch both changed related behavior and whether a test covers it. If none does, report the gap and offer a test. Mutation-check a new test (break the code, see it fail, restore) when cheap.

Any check that fails or cannot be run is reported as such. Do not summarize it away.

## 6. Report, then publish only as authorized

Report: branch, new base, backup name and old tip, commits dropped and why, each conflict and how it was resolved (which side, combined, or asked), the evidence from step 5, remaining gaps.

Then stop, unless the request already authorizes the push. Never push in the same breath as an unanswered question.

- Pushing: `git fetch`, compare `origin/<branch>` to the recorded old tip. If the remote holds commits you have not seen, stop and ask. Then `git push --force-with-lease origin <branch>`, and confirm local and remote are in sync. Warn first if others may have based work on the remote branch.
- Backup cleanup, only after the push and with the user's yes: `git branch -D backup/<branch>-pre-rebase` (it is unmerged, so `-D`), and state the old tip hash once more so it can be recovered via reflog.
- Do not touch the stale local copy of the target, other branches, or tags unless asked.

## 7. Way back

Mid-rebase: `git rebase --abort`. After: the backup branch is the truth. Restoring it overwrites the branch, so show the user what would change and get a yes first. `git reflog` is the fallback if the backup is gone.
