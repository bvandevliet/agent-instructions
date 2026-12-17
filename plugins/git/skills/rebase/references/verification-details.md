# Verification details

Read from checks 8 and 9 of step 6 in `SKILL.md`.

## Check 9: set comparison for the line audit

A set comparison finds the candidate lines for the audit. Removed lines that `git diff -U0 ot nt` has and the base's diff `git diff -U0 ob nb` lacks. Pin the diff format, because a user's `diff.noprefix` or color config changes the output (`D="--no-color --src-prefix=a/ --dst-prefix=b/ -U0"`):

```
D="--no-color --src-prefix=a/ --dst-prefix=b/ -U0"
comm -13 \
  <(git diff $D ob nb | grep -E '^-' | grep -vE '^--- (a/|b/|/dev/null)' | sort -u) \
  <(git diff $D ot nt | grep -E '^-' | grep -vE '^--- (a/|b/|/dev/null)' | sort -u)
```

Run it again for added lines with `^\+` and `^\+\+\+ (a/|b/|/dev/null)`. It compares distinct lines, so it ignores order and cannot see a lost duplicate line such as a blank line or a closing brace, and a removed line that itself starts with `-- a/` is hidden by the header filter. Read each candidate in context and say what it is (a documented resolution, moved to the base, replaced by, intentionally gone), and also read the full diff of every file both sides touched. In PowerShell, write each side to a temp file and compare.

## Check 8: mutation-checking a new test

Break the code, see the test fail, restore. Do it only when cheap and only on a clean tree. Restore with `git restore <file>` and confirm with `git status` that the tree is clean again. Rebuild before the final test run: a run that skips the build would otherwise use the mutated artifacts and report a false failure.
