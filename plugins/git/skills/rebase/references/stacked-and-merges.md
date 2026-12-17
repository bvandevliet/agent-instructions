# Stacked branches, squash merges and merge commits

Read from step 1.4 of `SKILL.md` when the range holds merge commits, a parent branch's commits, or dependents, or when the base was rebased or squash-merged. It adds to steps 1, 3 and 4.5 and to the checks of step 6.

## Merge commits (step 1.4)

A merge commit can carry manual resolution work ("evil merge"). A linear replay silently drops it, and so does `--rebase-merges`, which re-creates the merge automatically. `range-diff` ignores merge commits, so this audit is the only coverage they get.

- Detect it by comparing the merge with the automatic merge of its parents (git 2.38 or newer): `git diff $(git merge-tree --write-tree <merge>^1 <merge>^2 | head -1) <merge> --`. Empty means no manual edits. Older git: `git show --cc <merge>` (noisier: it also lists content that came from the merged side).
- Reproduce a non-empty result explicitly (step 4.5, as a fixup in the last replayed commit touching that file) and prove it with step 6.
- A merge of the target (or of the parent) into the branch is different: its resolution depends on the old base, and the replay against the new base redoes that work. Do not reproduce it; ask the user whether to keep or drop such merges.
- When the branch keeps its merge commits, pass `--rebase-merges` to every rebase of the job, the autosquash rebase of step 4.5 included. Without it that rebase flattens the graph.

## Squash-merged or rewritten parent (step 1.4)

`git cherry` cannot see a squash merge: the squash is one commit with another patch-id and subject, so the branch's copies of the parent's commits show `+`. For a stacked branch, suspect one when either holds:

- The paths the parent changed show no difference, or only differences the base log explains, between `<parent-old-tip>` and `<new-base>`. Paths: `git diff --name-only <parent-base> <parent-old-tip>`, with `<parent-base>` = `git merge-base <parent> <new-base>` (not the child's old base). Difference: `git diff <parent-old-tip> <new-base> -- <those paths>`. A tree-wide diff is polluted by unrelated base activity.
- The base log (step 1.4) names the parent (subject, PR number).

The parent is then already in the base, and the branch's copies of the parent's commits are stale.

## Stacked branches: the boundary

If the branch contains old copies of commits that its parent has since rewritten or squash-merged (same subjects, other hashes, or one squash commit), a plain rebase would replay those stale copies. The boundary is the last commit reachable from the branch that belongs to the parent. It is not always the parent's old tip: if the parent was amended or rewritten after the branch was cut, the branch holds an older copy of the parent, and the parent's old tip is not even an ancestor of the branch.

- Check `git merge-base --is-ancestor <parent-old-tip> <branch>`. If true, the parent's old tip is the boundary. If false, find the last stale copy: match subjects and patches against the parent's reflog or backup (`git range-diff`, `git cherry`).
- Before rebasing, `git log --oneline <boundary>..<branch>` must list only the branch's own commits. A parent commit in that list will be replayed stale and can bring back lines the parent removed.
- Rebase with `git -c rebase.updateRefs=false rebase --no-autostash --onto <new-base> <boundary> <branch>`, and use the boundary as `ob` in step 6.

To drop specific stale commits instead (a non-contiguous set), use the drop recipe in `references/history-edits.md`.

## Dependents and the whole stack

`git branch -a --contains <old-tip>` lists branches built on this one, remote-tracking branches included (the fetch of step 1.2 makes them current). Each needs restacking after its parent.

- Before the first rewrite, record a table with one row per branch: branch, `ob` (its boundary), `ot` (old tip), backup name. Back up every branch (step 2). Print the table in the report with `nb` and `nt` filled in.
- Work bottom-up, one branch at a time. Each dependent is restacked onto its parent's new tip: `git -c rebase.updateRefs=false rebase --no-autostash --onto <parent-new-tip> <dependent-boundary> <dependent>`, where the boundary follows the rule above (usually the parent's old tip). Every branch gets the full step 6 (checks, `range-diff`, line audit) with its own `ob`/`ot`/`nb`/`nt`, before the next one starts.
- Stack-wide check after the last branch: run checks 1 (branch scope), 4 and 9 once more with `ob` = the lowest branch's old base, `ot` = the top branch's old tip (backup), `nb` = the new base, `nt` = the top branch's new tip. Every addition of every branch must be in `nb..nt`, or already in the base. A parent that was squash-merged into the base appears as "missing" from the branch scope and as part of the base's diff: that is by design, say so. Anything else missing, or any line that is neither in the stack's old change nor in the base's, is a loss or a leak.

## Keeping merge topology (step 3)

Add `--rebase-merges`. The default linearization drops merge commits. Either is fine only when the user wants that shape and the check above shows the merges carry no manual edits, or you reproduce those edits yourself.
