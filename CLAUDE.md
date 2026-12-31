# CLAUDE.md

## Structure

Multi-plugin layout: one marketplace at root `.claude-plugin/marketplace.json`, each plugin self-contained under `plugins/<name>/.claude-plugin/plugin.json`. No `.github/plugin/`: `.claude-plugin/` alone is discovered by Claude Code (natively), Copilot CLI and VS Code Agent Plugins (documented fallback location).

Each plugin's skills/hooks/instructions must live *inside* that plugin's own directory tree. Installation only copies a plugin's declared root subtree.

Keep the marketplace entry `name`, the plugin directory's `plugin.json` `name`, and all `version` fields identical across manifests. `scripts/validate-plugins.mjs` enforces this (plus hooks and skill frontmatter consistency) in CI.

## Validating config changes

Static checks and hook tests (need Node and `pwsh`; also run in CI on Linux and Windows):

```
node scripts/validate-plugins.mjs
node scripts/test-hooks.mjs
```

Load tests against the real tools, using a scratch config dir so nothing touches a real profile (CI runs the same flow in `.github/workflows/validate.yml`):

```
CLAUDE_CONFIG_DIR=<scratch> claude plugin marketplace add . && claude plugin install soul@agent-instructions && claude plugin list
COPILOT_HOME=<scratch> copilot plugin marketplace add . && copilot plugin install soul@agent-instructions && copilot plugin list
```

To test hook behavior end to end rather than just loading, run a real prompt and ask the model what it sees (hooks firing in the log is not the same as the model receiving the output):

```
COPILOT_HOME=<scratch> GH_TOKEN=$(gh auth token) copilot -p "Quote the first sentence of your '# General Instructions' section, else say NONE." --allow-all --log-level debug --log-dir <dir>
claude -p "<same prompt>" --plugin-dir plugins/soul
```

Run Copilot from a directory outside the repo, or with `--allow-all`: in a folder it does not trust, plugin hooks silently do not run (`has_hooks:false` in the debug log). Local-directory marketplaces are loaded live in recent versions (no copy into `installed-plugins/`); older versions copied. Copilot CLI auto-updates itself, so re-check behavior claims against `copilot --version`.

Schema gotcha: Copilot's plugin.json requires `mcpServers`/`lspServers` as an object (Claude's schema also allows array); omit these fields entirely when unused rather than `[]`/`{}`.

## Language server across hosts

`plugins/dotnet` configures the Roslyn language server twice: `.lsp.json` (Claude Code, `extensionToLanguage`) and `lsp.json` (Copilot CLI, `fileExtensions`). Keep command, args and extensions identical. One file cannot serve both: Claude Code rejects unknown keys in a server config. Copilot CLI also reads `.lsp.json` and warns "lspServers must be an object"; the warning is harmless, `lsp.json` still registers.

`--prerelease` is required: `roslyn-language-server` has no stable release on NuGet. `--daemon-mode` (used upstream in `dotnet/skills`) is omitted on purpose: it leaves the server running after the session ends.

## Hooks across hosts

`plugins/soul/hooks/hooks-all.json` is the single source of truth, referenced from `plugin.json` via `"hooks": "./hooks/hooks-all.json"`.

- Copilot CLI only wires `PreToolUse` (and other non-convention events) from a plugin when the manifest declares the `hooks` field explicitly. `SessionStart` and `UserPromptSubmit` fire by convention alone.
- The manifest `hooks` path must start with `./`.
- The file must NOT be named `hooks/hooks.json`: Claude Code auto-loads that path, so a manifest reference to the same file errors with "Duplicate hooks file detected". Hence `hooks-all.json`.
- Copilot CLI and VS Code export Claude-compatible env vars (`CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`) alongside their own (`PLUGIN_ROOT`), so one `${CLAUDE_PLUGIN_ROOT}` command works for all three. This is undocumented for Copilot CLI hook commands, confirmed by testing.
- A hook-level `command` is passed to whichever shell the host uses (Git Bash or PowerShell on Windows for Claude Code), so do not add bash-only or PowerShell-only guards such as `command -v pwsh`. A missing `pwsh` yields a non-blocking error per hook; documented in the README.
- Each pwsh spawn costs roughly 2 s on Windows under Copilot CLI. Keep the number of hooks per event low (one process per event) and scope `PreToolUse` with a matcher.

### Output shape

Hook stdout is a dual-shape object: `hookSpecificOutput.additionalContext` (Claude Code form) plus a top-level `additionalContext` (the only form Copilot CLI consumes for `sessionStart`/`userPromptSubmit`). Live-tested on Copilot CLI 1.0.124: with `hookSpecificOutput` alone the hook ran and its stdout was logged but the model never saw the text; adding the top-level key delivered both the `SessionStart` instructions and the `UserPromptSubmit` reminders. Claude Code ignores the extra key. Each host ignores the key it does not know.

### Tool names and field names

Copilot CLI remaps its own tools to Claude-style names in the hook payload but keeps Copilot's field names:

| Host | Tool names for file writes | Path field | Content field |
| --- | --- | --- | --- |
| Claude Code | `Write`, `Edit`, `NotebookEdit` | `file_path` | `content`, `new_string`, `new_source` |
| Copilot CLI | remapped to `Write`, `Edit` | `path` | `file_text`, `new_str` |
| VS Code Copilot Chat | `createFile`, `editFiles` | `path` | unconfirmed; the script also probes `content`/`new_string` |

`guard-em-dash.ps1` probes every known spelling and treats "none present" as "not a file-write call" (fails safe). The `PreToolUse` matcher in `hooks-all.json` lists the tool names above; when a host adds or renames a write tool, extend the matcher. Official VS Code docs say its local harness ignores matcher values; the union matcher is harmless there.

`PostToolUse` with matcher `TaskUpdate` only exists on Claude Code; the other hosts never match it.

### Support status and caveats

- Claude Code: fully tested (load, all events, em dash block, dual-shape output).
- Copilot CLI: load, `SessionStart`, `UserPromptSubmit` delivery and `PreToolUse` deny live-tested on 1.0.124.
- VS Code Copilot Chat: `PreToolUse` and the other events work per user report; not scripted. Hooks there are documented as preview.
- Copilot CLI also has an "Agent Plugins 1.0" format (root `plugin.json`, hooks under `com.github.copilot/hooks/hooks.json`) that takes precedence over `.claude-plugin/` when present. This repo does not use it: a root manifest does not fit a multi-plugin marketplace.

### Vendor detection in hooks

For hooks that must branch on vendor, prefer an opt-in check for Claude Code (`$env:CLAUDECODE`) over an opt-out check for Copilot (`$env:COPILOT_CLI`): opt-in fails closed against hosts that do not exist yet. Do not use `CLAUDE_PLUGIN_ROOT`/`CLAUDE_PLUGIN_DATA` to detect Claude Code: Copilot mirrors them. Caveat: `CLAUDECODE` was only observed inherited from a parent Claude Code process in tests; re-verify with a standalone Copilot CLI session before trusting it in a security-sensitive context.
