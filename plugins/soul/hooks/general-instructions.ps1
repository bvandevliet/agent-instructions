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

$output = @{
  hookSpecificOutput = @{
    hookEventName     = 'SessionStart'
    additionalContext = $content
  }
}

$output | ConvertTo-Json -Depth 5 -Compress