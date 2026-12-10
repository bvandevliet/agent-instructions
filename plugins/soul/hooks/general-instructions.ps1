[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

# Forward slashes: backslashes are not path separators on Linux/macOS PowerShell.
$contentPath = Join-Path $PSScriptRoot '../instructions/general.instructions.md'
try {
  $content = Get-Content -Raw -Encoding UTF8 -Path $contentPath -ErrorAction Stop
} catch {
  # Never block session start over a missing instructions file.
  exit 0
}

# Strip maintainer HTML comments: mirrors Claude Code's own CLAUDE.md handling,
# so notes meant for humans don't spend tokens on the model.
$content = ($content -replace '(?s)<!--.*?-->', '').TrimStart()

# Strip the YAML frontmatter fence (description/applyTo): that's VS Code
# instructions-file metadata, not instructional text for the model.
$content = ($content -replace '(?s)^---.*?---', '').TrimStart()

# Two shapes in one object: hookSpecificOutput is the Claude Code form; the top-level
# additionalContext is the form GitHub Copilot CLI consumes for sessionStart (live-tested with
# CLI 1.0.63: with hookSpecificOutput alone the hook runs but the model never sees the text).
# Each host ignores the key it doesn't know.
$output = @{
  additionalContext  = $content
  hookSpecificOutput = @{
    hookEventName     = 'SessionStart'
    additionalContext = $content
  }
}

$output | ConvertTo-Json -Depth 5 -Compress