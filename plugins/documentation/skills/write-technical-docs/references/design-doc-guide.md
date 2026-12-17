# Design Doc Guide

Guidance for design docs: technical design documents (TDDs), requests for comments (RFCs), design proposals, and architecture decision records (ADRs). These are written before implementation to align reviewers on a decision. The TL;DR, diagram, callout, and style rules in the main skill still apply. Where this file conflicts with the main skill, this file wins. The main skill's rules on exact commands, procedures, troubleshooting, and configuration reference do not apply to design docs.

## Purpose and Lifecycle

A design doc records the problem, the chosen approach, the rejected alternatives, and the risks. The reader is a reviewer who must approve or challenge the decision. It is not an implementation manual and not end-user documentation.

- Track status in the header: `Draft`, `In Review`, `Approved`, `Superseded`.
- Update the doc when the decision changes. Mark it `Superseded` and link the replacement when it is overtaken.
- After implementation, link to the end-user docs instead of duplicating them.
- Write the proposal in present tense, third person ("The service publishes an event"), as the style guide requires. The Status header carries the "proposed" meaning; do not mark each sentence as planned.

## Durability Test

Document decisions and contracts, not implementation. The test also suits docs that describe an existing architecture; the rest of this guide targets proposals and decisions. Apply two questions to every detail:

1. If the framework or tooling changes, does this detail still hold? If not, cut it.
2. Can someone implement this differently and still meet the requirement? If yes, state the requirement, not the implementation.

| Include | Exclude |
|---|---|
| API contracts (request and response schemas) | Code snippets |
| Data schemas (entities, fields, types, constraints) | CLI commands |
| Component diagrams and data flow | Framework-specific syntax (decorators, ORM entities) |
| Technology choices with the reason | File paths and script names |
| Log and event structures | Step-by-step tool invocations |
| Strategies ("roll back via feature flag") | Exact rollback commands |

Exception: include an exact value when the value is the decision. Examples are a wire format, a config key that consumers depend on, and a protocol version.

## Sections

Choose sections by trigger, not by project duration. A one-day change to authentication needs Security; a month-long internal refactor may not.

### Always Include

| Section | Content |
|---|---|
| Header | Owner, team, status, created and updated dates, links to the ticket and related designs |
| TL;DR | Per the main skill; written last |
| Context | Background a reviewer needs: the system, the domain, prior decisions |
| Problem and Motivation | What is wrong, who is affected, why now, and the cost of not solving it |
| Goals and Non-Goals | What the design delivers; what a reader could reasonably expect but does not get; deferred items as Future Considerations |
| Proposed Solution | Architecture diagram (see [diagram-guide.md](./diagram-guide.md)), data flow, interface contracts, data schemas, and key decisions with rationale |
| Alternatives Considered | Every viable option, including doing nothing, with pros, cons, and the reason for rejection; omit only when no real choice existed |
| Risks | Table of risk, impact, likelihood, and mitigation |
| Implementation Plan | Phases, ordering, dependencies, and estimates |

### Include When Triggered

| Trigger | Section |
|---|---|
| Authentication, authorization, PII, payments, or external exposure | Security Considerations: authentication, authorization, encryption in transit and at rest, PII handling, applicable compliance regimes |
| Change reaches production | Testing Strategy, Observability (metrics with thresholds, structured log fields, alerts), Rollout and Rollback |
| Replaces an existing system or moves data | Migration Plan: strategy, data migration, backward compatibility, cutover |
| Third-party services or other teams are required | Dependencies |
| Latency, throughput, or availability targets exist | Performance Requirements |
| Success must be measured | Success Metrics with baseline and target |
| Unresolved decisions remain | Open Questions with an owner for each |
| Domain terms confuse reviewers | Glossary |
| A formal approval process exists | Approvers and sign-off |

## Section Notes

- **Alternatives:** List the decision criteria in order of importance. Add weights only when the team set them; invented weights imply rigor that does not exist.
- **Risks:** List real risks only. Do not pad to reach a count. Each risk needs a mitigation or an explicit acceptance.
- **Rollback:** State measurable rollback triggers (for example, "error rate above 2% for 10 minutes"). Identify the point of no return, such as an irreversible data migration, and how the design handles it.
- **Observability:** Name each metric, its threshold, and the alert it drives.
- **Implementation Plan:** Use estimates supplied by the owner. Mark unknown estimates as unknown.
- **Rationale:** Use the `:::note[Why?]` pattern from the main skill for each non-obvious decision in the solution.

## Gathering Input

The minimum inputs are the owner, the problem and its impact, the scope, the high-level approach, the known risks, and the main tasks. Ask for any that block a required section.

- Record decisions that are genuinely undecided under Open Questions instead of guessing.
- Challenge the premise when the owner cannot state the problem or name an alternative. The design is likely premature.

## Close-Out Check

Before handing over, verify:

- [ ] The problem states a concrete impact.
- [ ] Non-goals are present.
- [ ] Every external interface in the solution has a contract.
- [ ] Alternatives include doing nothing, with reasons for rejection.
- [ ] Every risk has a mitigation or an explicit acceptance.
- [ ] Every trigger in the table above has its section.
- [ ] Rollback triggers are measurable (production changes).
- [ ] No code, commands, or file paths appear unless the value is the decision.

Report to the user which required or triggered sections are missing or thin, and what is needed to complete them.
