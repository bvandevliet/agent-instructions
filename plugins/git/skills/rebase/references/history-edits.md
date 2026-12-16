# History edits and todo recipes

Read from `SKILL.md` when you reorder, drop, split, squash or reword commits, with or without a new base. Same discipline as a rebase: backup first (step 2, never skipped), `range-diff` and the line audit (step 6), messages kept true to their diffs (step 5), and no push unless authorized (step 7). Without a new base this file replaces steps 1.4, 3 and 4 only.

## Todo recipes (deterministic, non-interactive)

Never hand-edit a todo you cannot see. Script it with `GIT_SEQUENCE_EDITOR`, plus `GIT_EDITOR=true` where no message is written. Start with `git -c rebase.updateRefs=false rebase --no-autostash -i <commit before the earliest one touched> <branch>` (`--root` when the earliest is the first commit); add `--onto <new-base> <old-base>` when there is a new base. Rules that make the recipes reliable:

- Todo lines carry abbreviated hashes: use `<short-sha>` exactly as `git log --oneline` prints it. A full hash matches nothing.
- The command word may be `pick` or `p` (`rebase.abbreviateCommands`): match `(pick|p)` with `sed -E`.
- A recipe that matches nothing still ends in "Successfully rebased". Afterwards print `git log --oneline <base>..<branch>` and the `range-diff`, and confirm exactly the intended change happened (for example the expected commit count).
- `sed -i.bak` works on GNU and BSD sed.

Recipes:

- Drop (also for a non-contiguous set of superseded copies): `GIT_SEQUENCE_EDITOR="sed -E -i.bak -e 's/^(pick|p) (<short-sha> )/drop \2/'" GIT_EDITOR=true`. `drop` is safer than deleting the line, which `rebase.missingCommitsCheck=error` rejects.
- Reword, one commit per rebase run: `GIT_SEQUENCE_EDITOR="sed -E -i.bak -e 's/^(pick|p) (<short-sha> )/reword \2/'" GIT_EDITOR="cp <msgfile>"`, where `<msgfile>` holds the complete new message. With `GIT_EDITOR=true` the reword silently keeps the old message. Keep the author. Rewording changes every later hash.
- Reorder: permute the todo lines in the script.
- Fixup: change `pick` to `fixup` (same `sed -E` pattern). It keeps the first commit's message and opens no editor.
- Squash: change `pick` to `squash`. The editor opens once with the concatenated messages: use `GIT_EDITOR="cp <msgfile>"` with the combined text (`GIT_EDITOR=true` would keep the concatenation). Squashing keeps only the first author; add `Co-authored-by:` trailers for the others.
- Split: not scriptable blind. It needs an `edit` stop and a manual `git reset HEAD^` plus `git add -p`. Drive it step by step and show each resulting commit.

## Expected tree

- Identical to before for reorder, split, squash and reword: `git diff <before> <after>` is empty. A reorder that conflicts is a content change, so report it.
- Drop: `git diff <before> <after>` must equal exactly the reverse of the dropped commits' changes.
- A content change the user asked for is verified against that request instead.
