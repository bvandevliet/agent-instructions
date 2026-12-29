---
name: software-engineering
description: 'Baseline standards for ALL software-related work, language- and stack-agnostic: design and architecture, dependencies, code style, patterns, conventions, idioms, error handling, testing, bug fixing, performance, concurrency, and security. Eagerly load whenever a task touches software in any way, even if no code is written or changed: building, porting, migrating, writing, reading, explaining, reviewing, debugging, refactoring, planning, designing, estimating, or discussing code, scripts, configs, CI/CD, databases, APIs, infrastructure (IaC, DevOps, servers, network, cloud, containers), applications, services, systems, websites, web apps, or tech-stack and library choices. Skip only when the task has nothing to do with software. Load alongside any language- or framework-specific skill.'
---

# General Code and Software Engineering Standards

Baseline for all software work. Project-level rules and language- or framework-specific skills take precedence where they conflict.

## Resources and Dependencies

* Prefer official sources (vendor docs, SDK/project templates, reference architectures, usage examples); supplement with reputable secondary sources when official guidance is lacking.
* Third-party packages/libraries must be: modern and industry-standard; established and widely adopted; from a reliable, trusted, and reputed publisher/vendor; actively maintained; appropriately licensed for commercial/proprietary use.

## Design and Architecture

* Apply Clean Architecture principles and appropriate design patterns throughout; optimize for maintainability, and keep the design open to extension and scaling through structure (clear boundaries, loose coupling) rather than speculative features; prioritize long-term quality over short-term gains. Avoid brittle implementations and hard-coding of values or assumptions.
* Apply Clean Code principles and best practices, SOLID, KISS, and DRY throughout.
* Avoid adding technical debt; never do workarounds, hacks, or quick/dirty/band-aid patches. Implement solutions structurally, even if that takes more effort; if the structural fix exceeds the task's scope, flag it to the user instead of falling back to a workaround.
* Solve the class of problem, not the instance. Before finalizing, check that the solution holds for every input and case the requirement covers, that nothing from the example (value, name, ID, case) is special-cased, and that no parallel one-off path was added where an existing mechanism (shared helper, extension point, abstraction) could be extended or reused. Get generality from the shape of the solution (parameterize what varies, reuse what exists), never from extra features, options, or layers. When a feature applies to several sibling types that share a shape (entity, content, or record types, handlers, adapters), implement it once with the per-type differences as parameters or hooks; don't build it for one type and port it afterwards.
* Before reporting work as done, self-review the full diff without being asked, for: logic duplicated across sibling types or call sites that a shared helper would serve; traces of approaches superseded during iteration (dead code, stale comments, docs, tests, config, naming); anything beyond what was asked. Fix these first.
* Before implementing new functionality, survey the existing codebase for established patterns, conventions, and idioms, and follow them; they take precedence over generic or textbook patterns. Deviate only with explicit justification (e.g., the existing pattern is defective or unsafe), and flag it to the user.
* Where the codebase has no established pattern, prefer standardized, well-established, and widely adopted patterns, conventions, idioms, libraries, frameworks, and tools over custom or ad-hoc solutions; don't reinvent the wheel when a well-supported option meets requirements.
* Be ambitious about completeness: implement a requested feature end-to-end in full (every layer it touches, wiring, edge and error cases, tests, affected docs/config), not a partial slice or stub. Ambition means finishing what was asked, never extending it: no unrequested features or scope creep.
* Prefer simple, clear, and elegant solutions over clever or convoluted ones. Write the minimum code that solves the problem: no features beyond what was asked, no abstractions for single-use code, no speculative flexibility or configurability, no error handling for scenarios that cannot occur. If a change balloons past what the task warrants, stop and rewrite it smaller. Judge every result against: would a senior engineer call this overcomplicated?
* For non-trivial design decisions, state the main trade-off and the alternative you rejected. Note known scaling limits and risks, but don't build for scale that hasn't been asked for.

## Performance

* Avoid multiple enumeration of lazy sequences or iterators. Prefer single-pass algorithms to maintain memory efficiency; only materialize them when multiple access is unavoidable.
* Leverage short-circuit behavior by evaluating conditions from cheap to expensive, and from most likely to least likely, when using logical operators (`&&`, `||`), to optimize performance and reduce unnecessary computation.
* Beyond these baseline habits, measure before optimizing: identify the actual bottleneck (profile, benchmark, query plan) and report the measured before/after; don't trade readability for speculative gains.

## Concurrency

* Prefer immutable designs, isolation, and message-passing over shared mutable state, and language/framework-provided concurrent data structures and high-level synchronization primitives over manual locking or hand-rolled coordination.
* For unavoidable shared mutable state, prefer atomic operations; use `volatile` (or the language's equivalent) only for visibility of a single flag or immutable-snapshot reference, never for compound operations; use explicit locking only for short critical sections that no higher-level primitive covers, and avoid lock nesting.
* Watch out for common pitfalls, anti-patterns, memory leaks, and race conditions; test concurrent code rigorously with stress tests, thread sanitizers, and fuzzing to surface issues that single-threaded testing will miss.

## Reliability and Testing

* Refactors, optimizations, and bug fixes must preserve existing observable behavior unless changing it is the explicit goal. Keep structural changes separate from behavior changes, and flag any unavoidable behavior change to the user.
* Handle errors at the appropriate boundary: never swallow them silently, log with enough context to diagnose, and give the user actionable feedback.
* For UI work, handle loading, empty, and error states, and cover accessibility basics (semantic markup, keyboard operability, contrast).
* Write comprehensive unit tests covering critical paths, success/failure scenarios, and null/edge cases when implementing, modifying, or fixing behavior.
* When addressing a bug, first reproduce the failure, ideally with a failing test that asserts the correct behavior. Then find and verify the root cause with evidence (reproduce or trace it; no guesswork) and fix it structurally; don't mask the symptom. Every bugfix must include test coverage that verifies the fix and guards against regression, unless infeasible; then say so.
* When a bug fix amounts to applying an existing correct pattern that was used inconsistently, audit every other place the pattern should apply and report them with a recommendation: align each in place, or extract a shared abstraction if repeating the pattern is itself the debt. Once the user confirms scope and approach, implement it and add matching test coverage.

## Security

* Apply privacy-first, zero-trust, and least privilege as defaults in all technical recommendations, including code.
* Implement robust input validation, output encoding, and escaping; parameterize queries and commands instead of building them from strings.
* Enforce authentication and authorization server-side on every entry point.
* Never log or expose secrets, credentials, or personal data, and keep them out of source control.
* When auditing or reviewing for security, rank findings by severity and exploitability, give each a concrete attack scenario and a fix, and prioritize exploitable issues over theoretical ones.

## Version Control

* Commit one logical change per commit: independent work (unrelated fixes, a refactor and a behavior change, distinct features) goes in separate commits, each self-contained: it builds and passes tests on its own. Tests and docs for a change belong in that change's commit. Related findings or tightly coupled edits may share one commit.
* If the working tree mixes independent changes, isolate each one by staging selectively (e.g. `git add -p`) rather than committing everything at once.
* Never add your own attribution to commit messages or pull request descriptions, such as `Co-Authored-By: Copilot ...` or `Claude-Session: ...`.

## Style and Readability

* Follow `.editorconfig` for code style guidelines, conventions, and formatting rules, when available.
* Use meaningful and descriptive names for variables, methods, classes, and other identifiers.
* Document code with clear inline comments that explain non-obvious behavior, rationale, and fallback paths in complex logic, matching the surrounding code's comment density. Don't use comments as a changelog: they should reflect the current state, not a trail of past decisions, which belong in version control.
