---
name: write-technical-docs
description: 'Write technical documentation for software systems, for any audience (end users, engineers, ops, stakeholders). Use when writing docs, specifications, user guides, technical guides, README, how-to, reference docs, architecture docs, design docs, technical design documents (TDD), RFCs, design proposals, ADRs, feature docs, runbooks, or any other documentation, including Docusaurus sites (MDX pages, admonitions, front matter, versioning, OpenAPI reference docs). Produces layered docs: TL;DR summary + comprehensive engineer-level detail, Mermaid diagrams, rationale sections, and actionable steps.'
argument-hint: 'Describe what you want documented (spec, tool, feature, system, workflow, API, config, design doc, Docusaurus page type, etc.)'
---

# Write Technical Documentation

Produces layered, audience-aware technical documentation that simultaneously serves:
- **Readers scanning for context**: TL;DR / management summary (30-second read).
- **Users following steps**: practical, actionable procedures.
- **Engineers needing depth**: rationale, design decisions, internals.

## When to Use

- Writing or reviewing a README, user guide, how-to, or reference doc
- Documenting a spec, tool, feature, API, config schema, workflow, or system design
- Creating runbooks, architecture docs, or onboarding guides
- Writing a design doc, TDD, RFC, design proposal, or ADR (a decision made before implementation): follow [design-doc-guide.md](./references/design-doc-guide.md) in addition to this file; where the two conflict, the guide wins
- Writing for a Docusaurus site: follow [docusaurus-guide.md](./references/docusaurus-guide.md) in addition to this file
- Any documentation where both technical and non-technical stakeholders are consumers

## Guidelines

> **Style:** All documentation produced by this skill must conform to the [style-guide.md](./references/style-guide.md). Key rules: imperative voice for procedures, third person for conceptual prose (never first person), present tense, Title Case headings, spell out one through nine and use digits for 10+ (digits always for measurements, versions, and config values), Oxford comma, no em dashes, complete sentences end with a period, bullets for list items (numbers only when order matters or items are referenced), no hard-wrapped prose, no weasel words, no passive voice in steps, no marketing language, no unearned modal hedges, short sentences (20 words in steps, 25 in prose, six per paragraph), one term per concept, no noun clusters over three nouns, keep articles, no idioms or ambiguous phrasal verbs, acronyms spelled out on first use in TL;DR and Overview, warnings before the step they apply to.

### Clarify Scope and Audience

Before writing, resolve:

| Question | Why it matters |
|---|---|
| Who is the primary reader? (end-user, engineer, ops, mixed) | Determines depth vs. brevity balance |
| What is their starting knowledge level? | Determines assumed vs. explained context |
| What action or decision does this doc enable? | Drives what to include vs. cut |
| What format/medium? (Markdown, wiki, portal, PDF) | Affects diagram embedding, linking, callout syntax |
| Is there an existing doc to update or a net-new one? | Net-new needs more scaffolding |

If producing for a mixed audience, always layer: summary first, depth after.

### Document Structure

Structure the document to suit the content and audience; there is no mandatory template, except for design docs (see [design-doc-guide.md](./references/design-doc-guide.md)). That said, most technical docs benefit from some combination of these sections, and TL;DR should always come first:

- **TL;DR / Summary**: always first; ≤5 sentences or bullet points.
- **Overview**: what it is, why it exists (rationale).
- **Prerequisites**: what the reader needs before starting.
- **Core content**: how-to, procedures, or reference material (shape this to the topic).
- **Configuration Reference**: if the system is configurable.
- **Troubleshooting**: common failure modes and remediation.
- **Further Reading**: links to related docs, code, RFCs.

### TL;DR / Summary

The TL;DR is a **management-level executive summary**: one paragraph or 3–5 bullets. It must answer:
- What is this? (one sentence)
- Why does it exist / what problem does it solve?
- What must the reader do or decide next, and is it worth reading further?

**Rules:**
- No jargon without immediate plain-English gloss
- No implementation detail: only outcomes, intent, and the next action (never the steps)
- ≤ 5 sentences or bullets
- Written last (after the full doc is drafted), placed first

**Example TL;DR pattern:**
```md
:::info[TL;DR]
[Feature] does X to solve Y. It is used when Z.
Engineers need to [one-sentence config action]. No changes to [common concern, e.g., existing auth].
:::
```

### Diagrams

Use a Mermaid diagram when prose needs three or more sequential steps, two or more actors exchanging messages, a lifecycle, a component topology, or data relationships. Every diagram needs a one-sentence caption. See [diagram-guide.md](./references/diagram-guide.md) for type selection, the caption and "What to notice" pattern, and anti-patterns.

### Procedures: Actionable and Verifiable

Every procedure step must be:
- **A single action**: one verb, one outcome.
- **Verifiable**: what does success look like? Include expected output/state.
- **Grounded**: reference actual commands, config keys, UI labels verbatim.

**Pattern:**
```md
1. **Open** the configuration file at `config/appsettings.json`.
2. **Set** `Feature:Enabled` to `true`.
3. **Restart** the service: `systemctl restart myapp`.
   - Expected: `systemctl status myapp` shows `Active: active (running)`.
```

**Anti-patterns to avoid:**
- "Configure the settings appropriately": no, specify which settings and to what value.
- "Restart if needed": no, state the condition precisely.
- Steps that do 3 things at once: split them.

### Rationale

Add a `:::note[Why?]` callout when:
- A design choice will surprise the reader.
- There is a non-obvious constraint or trade-off.
- The reader will likely ask "why not just do X instead?"
- A future engineer will be tempted to change a default and shouldn't.

**Format:**
```md
:::note[Why?]
This uses a polling interval of 30 s rather than a webhook because the upstream API does not support push notifications. If it ever does, see [issue #42](link) for the migration plan.
:::
```

Do **not** add rationale to self-evident steps. It dilutes the signal.

### Callout Hierarchy

Use callouts instead of raw blockquotes for notes, warnings, and rationale, in the syntax the target medium supports. The examples in this skill use Docusaurus admonitions:

```md
:::type[Optional Title]
Content here.
:::
```

| Callout | When to use |
|---|---|
| `:::note` | Supplementary context, not required reading |
| `:::tip` | Optional best practice or shortcut |
| `:::info` | Must-read context; important prerequisite or constraint |
| `:::warning` | Risk of data loss, downtime, or security exposure |
| `:::danger` | Irreversible or breaking action; confirm before proceeding |
| `:::note[Why?]` | Rationale for a non-obvious design decision |

Prefer a specific title over the generic type name when it prevents ambiguity: `:::warning[Bearer token expiry]` tells the reader what to watch for; a bare `:::warning` does not. Keep titles short and specific.

**Example:**
```md
:::warning[Bearer token expiry]
Access tokens expire after 300 seconds. Implement proactive refresh to avoid 401 errors on long-running operations.
:::
```

### Configuration Reference

For any configurable system, include a reference table:

```md
| Key | Type | Default | Required | Description |
|-----|------|---------|----------|-------------|
| `Feature:Enabled` | `bool` | `false` | No | Enables the feature globally |
| `Feature:TimeoutMs` | `int` | `5000` | No | Request timeout in milliseconds |
```

Rules:
- Include the **default**; this is the most-read column.
- Note when values are environment-specific (dev vs. prod).
- Cross-link to examples showing values in context.

### Troubleshooting

Format each entry as: **symptom → cause → remedy**.

```md
## Troubleshooting

### Service fails to start after upgrade

**Symptom:** `systemctl status myapp` shows `code=exited, status=1/FAILURE`.

**Cause:** Config schema changed in v2.0: the old `Legacy:Key` is no longer valid.

**Remedy:** Remove `Legacy:Key` from `appsettings.json` and restart. See the [migration guide](./migration-v2.md) for the full changelog.
```

### Review Checklist

Before finalizing, verify. For design docs, use the Close-Out Check in [design-doc-guide.md](./references/design-doc-guide.md) in place of the items that do not apply (prerequisites, config reference, troubleshooting). For Docusaurus sites, also run the checklist in [docusaurus-guide.md](./references/docusaurus-guide.md).

- [ ] TL;DR present and answers: what, why, and what-to-do-next.
- [ ] Prerequisites listed with version/permission requirements
- [ ] All steps are atomic, verifiable, and use exact values/commands.
- [ ] Diagrams added where the criteria in the Diagrams section apply, each with a caption
- [ ] Rationale added to non-obvious decisions; not added to self-evident ones
- [ ] Callouts use the target medium's native syntax, not raw blockquotes; types used consistently (`:::danger` ≠ `:::note`)
- [ ] Config reference table includes defaults.
- [ ] Troubleshooting covers the top 3 most likely failure modes.
- [ ] No orphaned jargon: every acronym expanded on first use in TL;DR/Overview; abbreviate freely in technical sections thereafter.
- [ ] Verified all commands/paths/values against actual system (no guessing)
- [ ] Cross-links to related docs, code, issues where relevant
- [ ] Style conformance verified against [style-guide.md](./references/style-guide.md)

## Best Practices

### Audience Layering
Structure docs so each audience can self-navigate:
- **Scanners** (managers, evaluators): TL;DR + Overview → done.
- **Doers** (operators, developers): Prerequisites + Procedures → done.
- **Internals readers** (senior engineers, reviewers): Rationale + Config Reference + Troubleshooting → done.

### Versioning
- Include a **Last updated** date and the software version the doc applies to.
- When breaking changes occur, add a visible callout at the top:
  ```md
  :::warning[Updated for v2.0]
  See [migration guide](...) for breaking changes.
  :::
  ```

### Code and Command Formatting
- Always use fenced code blocks with language hints: ` ```json `, ` ```bash `, ` ```yaml `.
- Use inline code for: config keys, file paths, CLI flags, env vars, UI labels.
- Never paraphrase a command: quote it exactly.

### Minimal Viable Doc Principle
A short, accurate, maintained doc beats a long, stale one. When in doubt:
- Write less; link more.
- Cut any sentence that doesn't help the reader act or decide.

### Living Documentation
- Docs should be co-located with code (same repo) where possible.
- Link from code (e.g., `// See docs/feature-x.md`) and from docs to code.
- Outdated docs erode trust faster than missing docs. Prefer a "stub with caveats" over a stale how-to.

## References

- [design-doc-guide.md](./references/design-doc-guide.md): design docs, TDDs, RFCs, and ADRs: durability test, sections, and close-out check.
- [diagram-guide.md](./references/diagram-guide.md): Mermaid type selection, captions, and anti-patterns.
- [docusaurus-guide.md](./references/docusaurus-guide.md): front matter, code block metadata, tabs, broken links, generated files, and versioning for Docusaurus sites.
- [style-guide.md](./references/style-guide.md): voice, tone, tense, anti-patterns, and sentence-level rules.
