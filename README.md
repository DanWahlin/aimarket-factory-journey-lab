# AIMarket Factory Journey Lab

Private validation repository for the AIMarket Factory journey.

- [Live validation report](./LIVE-VALIDATION-REPORT.md)
- [Factory contract](./FACTORY.md)
- [F0–F15 implementation contract](./PLAN.md)

## Current proof level

- F0 and F1 were dispatched, reviewed, and merged through the live GitHub control plane.
- F1 proved one bounded GitHub Copilot issue assignment, branch, draft pull request, deterministic checks, independent final-head review, and human merge.
- F2–F15, protected Azure staging, exact cleanup, and the complete end-to-end evidence package remain unproven.
- Historical Azure application deployment evidence does not prove the complete governed factory.

## Intended steady state

A maintainer approves the parent plan and bounded work orders once by merging their immutable issue-number, title, and body-hash record. The deterministic state controller then projects verified human merges to `factory:done`, reconstructs missed merge events, and promotes approved dependency-ready F2–F13 work within two active implementation stacks, one open pull-request layer per stack, and four pull requests in review. After entering Issue-scoped workflow concurrency, the dispatcher still rechecks live budgets and existing assignments, sessions, branches, and pull requests before assigning GitHub Copilot. Every product pull request requires final-head checks, independent review, human approval, and human merge. F14 integration, F15 staging/release, blocked retries, cleanup exceptions, and control-plane changes retain explicit human gates.

Product advancement and dispatch remain disabled while the steady-state controller is reviewed. Azure automation has a separate enable switch and stays disabled until its protected environments, OpenID Connect identities, ownership policy, and cleanup path are configured and verified.
