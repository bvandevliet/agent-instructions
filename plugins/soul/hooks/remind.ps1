[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

# Re-injects two short reminders from general.instructions.md that don't reliably survive long,
# focused workflows: re-apply the general instructions (naming the rules that drift most), and
# assess skill relevance
# ("Eagerly Loading Skills"). One script and one process spawn per event instead of one per
# reminder.
#
# Fired from two hook events, registered against this same script in hooks-all.json:
#   - UserPromptSubmit: covers a "turn" from the human's side, once per submitted message (not for
#     harness-generated notifications, see below).
#   - PostToolUse (matcher: TaskUpdate): covers a "phase/step" from the model's side, fired only
#     when a task transitions to in_progress, i.e. the model itself just declared it's starting
#     a new chunk of work. Claude Code only; no equivalent tool on the other hosts.
#
# Both events support hookSpecificOutput.additionalContext (unlike PreToolUse, which only supports
# a UI-only systemMessage that the model never sees), confirmed via the official hooks
# reference (https://code.claude.com/docs/en/hooks.md).
#
# Not gated to Claude Code. The PostToolUse transcript heuristic below assumes Claude Code's JSONL
# transcript shape; on other hosts "transcript unreadable or no matching lines" falls through to
# firing, so the worst case is an extra reminder.

$stdin = [Console]::In.ReadToEnd().TrimStart([char]0xFEFF)
try {
    $payload = $stdin | ConvertFrom-Json -ErrorAction Stop
} catch {
    exit 0
}

$eventName = $payload.hook_event_name
if ($eventName -ne 'UserPromptSubmit' -and $eventName -ne 'PostToolUse') {
    exit 0
}

# Reads the transcript into an array of lines, or $null if it doesn't exist yet / is unreadable
# (distinct from an empty-but-readable transcript, which is a real, meaningful "no prior lines"
# state; callers must be able to tell "couldn't check" apart from "checked, found nothing").
# The leading comma on the return is required: PowerShell unrolls an array written to the output
# stream into its bare element when writing a 1-element array, so a one-line transcript would
# come back as a plain [string]. The comma operator wraps the array one level deeper so the
# unroll consumes that wrapper instead of the real array.
function Get-TranscriptLines($transcriptPath) {
    if ([string]::IsNullOrEmpty($transcriptPath) -or -not (Test-Path $transcriptPath)) {
        return $null
    }
    $lines = @(Get-Content -Path $transcriptPath -ErrorAction SilentlyContinue)
    return ,$lines
}

# Index of the most recent line in $lines that is a genuine submitted prompt rather than a
# tool-result relay; both are logged as top-level "type":"user" in the transcript, so the
# presence of a "tool_result" content block is what distinguishes a relay from a real prompt.
# Returns -1 if no such line exists.
function Find-LastPromptLineIndex($lines) {
    for ($i = $lines.Count - 1; $i -ge 0; $i--) {
        if ($lines[$i].Contains('"type":"user"') -and -not $lines[$i].Contains('"tool_result"')) {
            return $i
        }
    }
    return -1
}

if ($eventName -eq 'UserPromptSubmit') {
    # Skip harness-delivered subagent hand-backs: they arrive as user turns but are not a human
    # message starting new work. Live-verified on Claude Code: the hook payload's prompt is
    # "<agent-message from=...>\n[Subagent hand-back] ...". Standalone <task-notification> turns
    # did not trigger this hook at all, so they need no marker. Fail-open: if the prompt field is
    # absent or the marker changes, the reminder just fires.
    #
    # Deliberately no "skip the first prompt of the session" check: it needed a full transcript
    # read on every prompt, and it misfired anyway (a /clear is logged as a user line, so the
    # first prompt after it was never recognised as first). A duplicate reminder once per session
    # costs far less than that.
    if ($payload.prompt -is [string] -and $payload.prompt -match '\[Subagent hand-back\]') {
        exit 0
    }
}

if ($eventName -eq 'PostToolUse') {
    if ($payload.tool_name -ne 'TaskUpdate') {
        exit 0
    }

    # Only an actual pending/completed -> in_progress transition counts as a "phase/step
    # beginning". tool_response.statusChange only appears when status was actually among the
    # fields that changed, which is more precise than tool_input.status (what was requested,
    # not whether it changed anything).
    if ($payload.tool_response.statusChange.to -ne 'in_progress') {
        exit 0
    }

    # Skip if this TaskUpdate is (as far as the transcript shows) the first tool call since the
    # last real user prompt: the UserPromptSubmit branch already covered this exact turn. A
    # TaskUpdate reached only after other tool calls is a genuine deeper phase transition and
    # still fires. If the transcript can't be read, fall through and fire.
    $lines = Get-TranscriptLines $payload.transcript_path
    if ($null -ne $lines) {
        $lastPromptIndex = Find-LastPromptLineIndex $lines

        $toolCallsSincePrompt = 0
        for ($i = $lastPromptIndex + 1; $i -lt $lines.Count; $i++) {
            if ($lines[$i].Contains('"type":"tool_use"')) {
                $toolCallsSincePrompt++
            }
        }

        if ($toolCallsSincePrompt -eq 0) {
            exit 0
        }
    }
}

# Order matters: the umbrella reminder first, the actionable one last so it sits closest to where
# the model starts working.
$reminders = @(
    'Before continuing: re-apply `# General Instructions`, especially: terse replies with no filler, preamble, or pleasantries; no em dashes; question assumptions, challenge claims, and verify facts.',
    'Before continuing: assess whether any available skill matches the task domain, language, framework, problem type, or relevant tool/vendor for this turn. Load any matching skill''s full context that hasn''t been loaded yet, even if it may only partially apply (see "## Eagerly Loading Skills"). If this turn touches software in any way, including building a website, load the `software-engineering` skill unless its content is already in context.'
)

$context = $reminders -join "`n`n"

# Same dual shape as general-instructions.ps1: top-level additionalContext for Copilot CLI.
$output = @{
    additionalContext  = $context
    hookSpecificOutput = @{
        hookEventName     = $eventName
        additionalContext = $context
    }
}
$output | ConvertTo-Json -Depth 5 -Compress
exit 0
