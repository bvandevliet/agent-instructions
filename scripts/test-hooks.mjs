#!/usr/bin/env node
// Smoke tests for the soul plugin hook scripts: feeds each one the stdin payload shapes of the
// three supported hosts (Claude Code, Copilot CLI's Claude-schema remap, VS Code Copilot Chat) and
// asserts the stdout contract. Requires pwsh on PATH. Run locally or in CI on Linux and Windows.
//
// Usage: node scripts/test-hooks.mjs

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hooksDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'soul', 'hooks');
const EM_DASH = String.fromCharCode(0x2014); // keep the literal character out of this file

function run(script, payload) {
  const result = spawnSync('pwsh', ['-NoProfile', '-File', path.join(hooksDir, script)], {
    input: payload === undefined ? '' : JSON.stringify(payload),
    encoding: 'utf8',
  });
  assert.equal(result.error, undefined, `failed to spawn pwsh: ${result.error}`);
  assert.equal(result.status, 0, `${script} exited ${result.status}: ${result.stderr}`);
  const out = result.stdout.trim();
  return out === '' ? null : JSON.parse(out);
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// SessionStart: dual shape (Claude Code hookSpecificOutput + Copilot CLI top-level).
test('general-instructions emits both output shapes', () => {
  const out = run('general-instructions.ps1', { hook_event_name: 'SessionStart' });
  assert.ok(out.additionalContext.startsWith('# General Instructions'), 'frontmatter must be stripped');
  assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.equal(out.hookSpecificOutput.additionalContext, out.additionalContext);
  assert.ok(!out.additionalContext.includes('<!--'), 'maintainer comments must be stripped');
});

// Reminders: both reminders in one payload, both shapes; fire when the transcript is unreadable.
test('remind fires on UserPromptSubmit with both reminders and both shapes', () => {
  const out = run('remind.ps1', { hook_event_name: 'UserPromptSubmit', transcript_path: 'does-not-exist' });
  assert.match(out.additionalContext, /assess whether any available skill matches/);
  assert.match(out.additionalContext, /load the `software-engineering` skill/);
  assert.match(out.additionalContext, /re-apply `# General Instructions`, especially: .*no em dashes/);
  assert.equal(out.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.equal(out.hookSpecificOutput.additionalContext, out.additionalContext);
});

test('remind fires on the first prompt even with a readable transcript', () => {
  const out = run('remind.ps1', { hook_event_name: 'UserPromptSubmit', prompt: 'hello', transcript_path: fileURLToPath(import.meta.url) });
  assert.match(out.additionalContext, /re-apply `# General Instructions`/);
});

test('remind skips subagent hand-backs but not human prompts', () => {
  // Real payload shape captured from Claude Code (prompt wrapped in an agent-message element).
  const prompt = '<agent-message from="abc123">\n[Subagent hand-back] The text below is the final report';
  assert.equal(run('remind.ps1', { hook_event_name: 'UserPromptSubmit', prompt }), null);
  assert.ok(run('remind.ps1', { hook_event_name: 'UserPromptSubmit', prompt: 'fix the bug' }));
  assert.ok(run('remind.ps1', { hook_event_name: 'UserPromptSubmit' }), 'missing prompt field must fail open');
});

test('remind ignores non-TaskUpdate PostToolUse and unknown events', () => {
  assert.equal(run('remind.ps1', { hook_event_name: 'PostToolUse', tool_name: 'Read' }), null);
  assert.equal(run('remind.ps1', { hook_event_name: 'SessionEnd' }), null);
});

test('remind tolerates empty and malformed stdin', () => {
  assert.equal(run('remind.ps1', undefined), null);
});

// guard-em-dash: one case per host payload shape.
const guardCases = [
  ['Claude Code Write', { tool_name: 'Write', tool_input: { file_path: 'a.md', content: `a${EM_DASH}b` } }, true],
  ['Claude Code Edit', { tool_name: 'Edit', tool_input: { file_path: 'a.mdx', new_string: `a${EM_DASH}b` } }, true],
  ['Copilot CLI create', { tool_name: 'Write', tool_input: { path: 'a.txt', file_text: `a${EM_DASH}b` } }, true],
  ['Copilot CLI edit', { tool_name: 'Edit', tool_input: { path: 'a.md', new_str: `a${EM_DASH}b` } }, true],
  ['VS Code createFile', { tool_name: 'createFile', tool_input: { path: 'a.md', content: `a${EM_DASH}b` } }, true],
  ['clean prose', { tool_name: 'Write', tool_input: { file_path: 'a.md', content: 'a, b' } }, false],
  ['source file', { tool_name: 'Write', tool_input: { file_path: 'a.cs', content: `a${EM_DASH}b` } }, true],
  ['extensionless file', { tool_name: 'Write', tool_input: { file_path: 'Dockerfile', content: `a${EM_DASH}b` } }, true],
  ['localization catalog', { tool_name: 'Write', tool_input: { file_path: 'Strings.resx', content: `a${EM_DASH}b` } }, false],
  ['svg', { tool_name: 'Write', tool_input: { path: 'logo.svg', file_text: `a${EM_DASH}b` } }, false],
  ['minified js', { tool_name: 'Write', tool_input: { file_path: 'dist\\app.min.js', content: `a${EM_DASH}b` } }, false],
  ['package-lock', { tool_name: 'Write', tool_input: { file_path: 'sub/package-lock.json', content: `a${EM_DASH}b` } }, false],
  ['jest snapshot', { tool_name: 'Write', tool_input: { file_path: 'a.test.ts.snap', content: `a${EM_DASH}b` } }, false],
  ['verify snapshot', { tool_name: 'Write', tool_input: { file_path: 'T.Run.verified.txt', content: `a${EM_DASH}b` } }, false],
  ['generated .g.cs', { tool_name: 'Write', tool_input: { file_path: 'obj/X.g.cs', content: `a${EM_DASH}b` } }, false],
  ['generated .designer.cs', { tool_name: 'Write', tool_input: { file_path: 'Form1.designer.cs', content: `a${EM_DASH}b` } }, false],
  ['generated .generated.ts', { tool_name: 'Write', tool_input: { file_path: 'api.generated.ts', content: `a${EM_DASH}b` } }, false],
  ['file merely named generated', { tool_name: 'Write', tool_input: { file_path: 'generated.cs', content: `a${EM_DASH}b` } }, true],
  ['other json', { tool_name: 'Write', tool_input: { file_path: 'package.json', content: `a${EM_DASH}b` } }, true],
  ['non-write tool', { tool_name: 'Bash', tool_input: { command: `echo ${EM_DASH}` } }, false],
  ['markdown notebook cell', { tool_name: 'NotebookEdit', tool_input: { notebook_path: 'n.ipynb', cell_type: 'markdown', new_source: `a${EM_DASH}b` } }, true],
  ['code notebook cell', { tool_name: 'NotebookEdit', tool_input: { notebook_path: 'n.ipynb', cell_type: 'code', new_source: `a${EM_DASH}b` } }, false],
];
for (const [name, payload, shouldBlock] of guardCases) {
  test(`guard-em-dash: ${name} ${shouldBlock ? 'is blocked' : 'passes'}`, () => {
    const out = run('guard-em-dash.ps1', { hook_event_name: 'PreToolUse', ...payload });
    if (shouldBlock) {
      assert.equal(out?.hookSpecificOutput?.permissionDecision, 'deny');
      assert.match(out.hookSpecificOutput.permissionDecisionReason, /line 1, col 2/);
    } else {
      assert.equal(out, null);
    }
  });
}

// check-em-dash.sh (pre-commit and CI backstop): shares the exempt-path list with the guard.
const repoRoot = path.resolve(hooksDir, '..', '..', '..');
const read = (relative) => readFileSync(path.join(repoRoot, relative), 'utf8');

test('guard and check-em-dash.sh use the identical skip-path regex', () => {
  const fromPs1 = read('plugins/soul/hooks/guard-em-dash.ps1').match(/^\$skipPathPattern = '(.+)'$/m)?.[1];
  const fromSh = read('scripts/check-em-dash.sh').match(/^skip_path_re='(.+)'$/m)?.[1];
  assert.ok(fromPs1 && fromSh, 'both patterns must be found');
  assert.equal(fromSh, fromPs1);
});

test('check-em-dash.sh flags prose and source, skips exempt and binary files', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'emdash-'));
  try {
    const make = (name, content) => {
      const file = path.join(dir, name).replaceAll('\\', '/');
      writeFileSync(file, content);
      return file;
    };
    const check = (file) => spawnSync('bash', [path.join(repoRoot, 'scripts', 'check-em-dash.sh').replaceAll('\\', '/'), file], { encoding: 'utf8' });

    const probe = check(make('probe.md', 'clean'));
    if (probe.error || probe.status !== 0) {
      console.log(`     (bash unavailable or unusable here, skipping: ${probe.error ?? probe.stderr})`);
      return;
    }
    assert.equal(check(make('prose.md', `a${EM_DASH}b\n`)).status, 1);
    assert.equal(check(make('code.cs', `// a${EM_DASH}b\n`)).status, 1);
    assert.equal(check(make('x.snap', `a${EM_DASH}b\n`)).status, 0);
    assert.equal(check(make('X.g.cs', `a${EM_DASH}b\n`)).status, 0);
    assert.equal(check(make('blob.bin', Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(EM_DASH, 'utf8')]))).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}\n     ${String(error.message).split('\n').join('\n     ')}`);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed === 0 ? 0 : 1);
