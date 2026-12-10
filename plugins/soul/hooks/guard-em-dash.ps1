[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

# Enforces the "Never use em dashes" rule from general.instructions.md mechanically, since the
# instruction alone doesn't reliably survive quick/conversational generation. Checks new content
# written to any file except a small denylist of localization, generated and lock files (see
# $skipPathPattern below). Not exempted: verbatim quotes the rule allows; the agent has to avoid
# the character in the edit (narrower Edit, or an escape sequence in code).
#
# The script itself is not gated on tool_name: each host reports a DIFFERENT native tool name for
# a file write (Claude Code: "Write"/"Edit"; Copilot CLI remaps its own create/edit tools to
# "Write"/"Edit" for Claude-schema compatibility; VS Code Copilot Chat: "createFile"/"editFiles").
# Instead it tries every known field-name spelling for "the file path" and "the new content" across
# all three hosts' schemas, and treats "none of them present" as "not a file-write call" and exits
# quietly, so an unknown future tool shape fails safe (silently skipped) rather than failing to
# enforce the rule.
#
# hooks-all.json does set a union matcher for all of those tool names, purely to avoid spawning a
# pwsh process (about 2 s on Windows under Copilot CLI) on every unrelated tool call. If a host
# adds or renames a file-write tool, the guard silently stops firing there until the matcher is
# extended; the script needs no change.
$emDash = [char]0x2014

# Files exempt from the check: localization catalogs, SVG and source maps, minified and lock files,
# test snapshots (.snap, Verify's .verified/.received) and generated .NET code (.g.cs, .g.i.cs,
# .designer.cs, .generated.*). These carry third-party or generated text where an em dash is
# legitimate content, not the model's prose. Everything else is checked, including source files
# (comments and docs are where em dashes leak most); an em dash that is genuinely needed in a
# string literal can be written as a Unicode escape sequence for U+2014 instead of the character
# itself.
#
# Keep byte-identical with skip_path_re in scripts/check-em-dash.sh (scripts/test-hooks.mjs
# asserts it).
$skipPathPattern = '\.(resx|po|pot|xlf|xliff|svg|lock|map|snap)$|\.min\.(js|css)$|(^|[\\/])package-lock\.json$|\.(verified|received)\.[^\\/]+$|\.(g|g\.i|designer)\.cs$|\.generated\.[^\\/]+$'

$stdin = [Console]::In.ReadToEnd().TrimStart([char]0xFEFF)
try {
    $payload = $stdin | ConvertFrom-Json -ErrorAction Stop
} catch {
    exit 0
}

$toolInput = $payload.tool_input
if ($null -eq $toolInput) {
    exit 0
}

# NotebookEdit: Claude Code-only tool (no observed Copilot CLI/VS Code Copilot Chat equivalent).
if ($payload.tool_name -eq 'NotebookEdit') {
    $filePath = $toolInput.notebook_path
    if ([string]::IsNullOrEmpty($filePath)) {
        exit 0
    }
    # notebook_path is always .ipynb, never .md/.mdx/.txt, so the extension check below can
    # never apply here: markdown-ness lives at the cell level, not the file level. cell_type is
    # only required by the tool schema for edit_mode=insert; for replace/delete it "defaults to
    # the current cell type" when omitted, so a plain replace edit often won't state it at all.
    # In that case the only way to know is to read the notebook and look up the existing cell.
    if ($toolInput.edit_mode -eq 'delete') {
        exit 0
    }
    $cellType = $toolInput.cell_type
    if ([string]::IsNullOrEmpty($cellType)) {
        try {
            $notebook = Get-Content -Raw -Encoding UTF8 -Path $filePath -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
            $cell = $notebook.cells | Where-Object { $_.id -eq $toolInput.cell_id } | Select-Object -First 1
            $cellType = $cell.cell_type
        } catch {
            exit 0
        }
    }
    if ($cellType -ne 'markdown') {
        exit 0
    }
    $content = $toolInput.new_source
} else {
    # File path field name: Claude Code uses file_path; Copilot CLI's Claude-schema remap and
    # VS Code Copilot Chat's native createFile/editFiles tools both use path.
    $filePath = $toolInput.file_path
    if ([string]::IsNullOrEmpty($filePath)) {
        $filePath = $toolInput.path
    }
    if ([string]::IsNullOrEmpty($filePath) -or $filePath -match $skipPathPattern) {
        exit 0
    }

    # New-content field name: Claude Write=content, Claude Edit=new_string, Copilot CLI's
    # remapped Write=file_text, Copilot CLI's remapped Edit=new_str.
    $content = $toolInput.content
    if ($null -eq $content) { $content = $toolInput.new_string }
    if ($null -eq $content) { $content = $toolInput.file_text }
    if ($null -eq $content) { $content = $toolInput.new_str }
}

if ([string]::IsNullOrEmpty($content) -or ($content -notmatch $emDash)) {
    exit 0
}

$lines = $content -split "\r?\n"
$hits = @()
for ($i = 0; $i -lt $lines.Length; $i++) {
    $line = $lines[$i]
    $col = $line.IndexOf($emDash)
    while ($col -ge 0) {
        $hits += "line $($i + 1), col $($col + 1): `"$($line.Trim())`""
        $col = $line.IndexOf($emDash, $col + 1)
    }
}

$occurrenceNoun = if ($hits.Count -eq 1) { 'occurrence' } else { 'occurrences' }
$pronoun = if ($hits.Count -eq 1) { 'it' } else { 'them' }
$locations = $hits -join "; "
# Double-quoted (not single-quoted): must interpolate $emDash/$hits/etc, otherwise the agent sees
# the literal PowerShell variable syntax instead of the actual violating text and locations.
$reason = "Blocked by general instructions section ""## Language/Writing Rules"": Never use em dashes ($emDash): use a colon, semicolon, or comma instead, whichever the sentence's grammar calls for. Found $($hits.Count) $occurrenceNoun; fix $pronoun before retrying: $locations"

$output = @{
    hookSpecificOutput = @{
        hookEventName            = 'PreToolUse'
        permissionDecision       = 'deny'
        permissionDecisionReason = $reason
    }
}
$output | ConvertTo-Json -Depth 5 -Compress
exit 0
