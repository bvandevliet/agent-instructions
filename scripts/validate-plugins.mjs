#!/usr/bin/env node
// Static consistency checks for the marketplace and every plugin it lists. Catches the manifest
// breakages that schema validation misses and that previously only surfaced at install time
// (duplicate hooks file, name drift between marketplace entry and plugin manifest, hooks pointing
// at missing scripts, skills without usable frontmatter).
//
// Usage: node scripts/validate-plugins.mjs   (run from anywhere; resolves the repo root itself)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (message) => errors.push(message);

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${path.relative(root, file)}: cannot read or parse JSON (${error.message})`);
    return null;
  }
}

const marketplaceFile = path.join(root, '.claude-plugin', 'marketplace.json');
const marketplace = readJson(marketplaceFile);
if (!marketplace) {
  report();
}

const seenNames = new Set();
for (const entry of marketplace.plugins ?? []) {
  const label = `plugin "${entry.name}"`;

  if (seenNames.has(entry.name)) fail(`${label}: duplicate marketplace entry`);
  seenNames.add(entry.name);

  if (typeof entry.source !== 'string' || !entry.source.startsWith('./')) {
    fail(`${label}: source must be a relative path starting with "./"`);
    continue;
  }
  const pluginDir = path.join(root, entry.source);
  const manifestFile = path.join(pluginDir, '.claude-plugin', 'plugin.json');
  if (!fs.existsSync(manifestFile)) {
    fail(`${label}: missing ${path.relative(root, manifestFile)}`);
    continue;
  }
  const manifest = readJson(manifestFile);
  if (!manifest) continue;

  // Claude Code namespaces skills by the manifest name while the marketplace entry name is the
  // install id; Copilot CLI and VS Code may key on either. Keep them identical.
  if (manifest.name !== entry.name) {
    fail(`${label}: marketplace name does not match plugin.json name "${manifest.name}"`);
  }
  if (manifest.version !== marketplace.version) {
    fail(`${label}: plugin.json version ${manifest.version} differs from marketplace version ${marketplace.version}`);
  }

  validateHooks(label, pluginDir, manifest);
  validateSkills(label, pluginDir);
}

function validateHooks(label, pluginDir, manifest) {
  const conventional = path.join(pluginDir, 'hooks', 'hooks.json');
  const declared = manifest.hooks;

  if (declared === undefined) return;
  if (typeof declared !== 'string') return; // inline hooks object: nothing to resolve

  if (!declared.startsWith('./')) {
    fail(`${label}: manifest "hooks" path must start with "./" (got "${declared}")`);
    return;
  }
  const declaredFile = path.resolve(pluginDir, declared);
  if (!fs.existsSync(declaredFile)) {
    fail(`${label}: manifest "hooks" points at missing file ${declared}`);
    return;
  }
  // Claude Code auto-loads hooks/hooks.json and errors on a manifest reference to that same
  // file ("Duplicate hooks file detected").
  if (path.resolve(conventional) === declaredFile) {
    fail(`${label}: manifest "hooks" must not reference the auto-loaded hooks/hooks.json`);
  }

  const config = readJson(declaredFile);
  if (!config?.hooks || typeof config.hooks !== 'object') {
    fail(`${label}: ${declared} needs a top-level "hooks" object`);
    return;
  }

  for (const [event, groups] of Object.entries(config.hooks)) {
    for (const group of groups) {
      for (const hook of group.hooks ?? []) {
        const command = hook.command ?? '';
        const match = command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"\s]+)/);
        if (!match) {
          fail(`${label}: ${event} hook command does not reference \${CLAUDE_PLUGIN_ROOT}: ${command}`);
          continue;
        }
        if (!fs.existsSync(path.join(pluginDir, match[1]))) {
          fail(`${label}: ${event} hook references missing script ${match[1]}`);
        }
      }
    }
  }
}

function validateSkills(label, pluginDir) {
  const skillsDir = path.join(pluginDir, 'skills');
  if (!fs.existsSync(skillsDir)) return;

  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillFile = path.join(skillsDir, entry.name, 'SKILL.md');
    const where = `${label} skill "${entry.name}"`;
    if (!fs.existsSync(skillFile)) {
      fail(`${where}: missing SKILL.md`);
      continue;
    }
    const text = fs.readFileSync(skillFile, 'utf8');
    const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!frontmatter) {
      fail(`${where}: SKILL.md has no YAML frontmatter`);
      continue;
    }
    const name = frontmatter[1].match(/^name:\s*(.+?)\s*$/m)?.[1]?.replace(/^['"]|['"]$/g, '');
    if (name !== entry.name) fail(`${where}: frontmatter name "${name}" must equal the directory name`);
    if (!/^description:\s*\S/m.test(frontmatter[1])) fail(`${where}: frontmatter has no description`);
  }
}

report();

function report() {
  if (errors.length > 0) {
    console.error(`Found ${errors.length} problem(s):`);
    for (const error of errors) {
      console.error(`::error::${error}`);
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }
  console.log('Marketplace and plugin manifests are consistent.');
}
