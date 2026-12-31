# agent-instructions
Bob Vandevliet's library/collection of agent engineering instructions and skills.

## Plugins

| Plugin | Contents |
| --- | --- |
| `soul` | General engineering instructions (injected via hooks), the `software-engineering` skill, and an em dash guard. |
| `context-management` | Context management skills (`recover`). |
| `dotnet-conventions` | .NET conventions skill, the Microsoft Learn MCP server, and the Roslyn C# language server (needs the .NET 10 SDK or later). |
| `documentation` | Technical documentation writing skill. |
| `code-review` | PR review skills (`review-pr`, `address-pr-comments`) for GitHub and Azure DevOps. |
| `git` | Git workflow skills (`rebase`: backup-first, evidence-verified rebase and restacking). |

## Supported harnesses

| Harness | Skills | Hooks (`soul`) | Status |
| --- | --- | --- | --- |
| Claude Code | yes | all events | primary target, daily use |
| GitHub Copilot CLI | yes | `SessionStart`, `UserPromptSubmit`, `PreToolUse` | verified manually, see `CLAUDE.md` |
| VS Code Copilot Chat | yes | same as Copilot CLI | verified manually by user report |
| Anything else (Codex, Cursor, Gemini CLI, OpenCode, ...) | untested | untested | not supported |

Plugin discovery relies on the `.claude-plugin/` manifests, which Claude Code reads natively and Copilot CLI and VS Code read as a documented fallback location.

## Install

PowerShell 7+ (`pwsh`) is required for the `soul` hooks to work. Make sure it is installed and available in your `PATH`. Without it, each hook fails with a non-blocking "command not found" error and only the skills work.

**Claude Code**:

```
/plugin marketplace add bvandevliet/agent-instructions
/plugin install soul@agent-instructions
/plugin install context-management@agent-instructions
/plugin install dotnet-conventions@agent-instructions
/plugin install documentation@agent-instructions
/plugin install code-review@agent-instructions
/plugin install git@agent-instructions
```

**GitHub Copilot CLI**:

```
copilot plugin marketplace add bvandevliet/agent-instructions
copilot plugin install soul@agent-instructions
copilot plugin install dotnet-conventions@agent-instructions
```

Install whichever plugins you need; they are independent.

**VS Code Copilot Chat**: add `bvandevliet/agent-instructions` to the `chat.plugins.marketplaces` setting, then browse and install the plugins from that marketplace (see the [VS Code agent plugins docs](https://code.visualstudio.com/docs/copilot/customization/agent-plugins)).

## Development

See `CLAUDE.md` for the repo layout and how to validate manifest and hook changes. Opt in to the local em dash pre-commit check with:

```
git config core.hooksPath .githooks
```
