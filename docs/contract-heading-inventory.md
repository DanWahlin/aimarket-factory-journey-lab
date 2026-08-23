# F0 contract heading inventory

## Purpose and selection rule

This is the independently reviewable F0 index for `PRODUCT.md`. It records
both direct Markdown heading references and whole-document references. A
reference without a `#fragment` selects the document title and **every heading
under it**. This rule matters for the inherited AIMarket plans: `PRODUCT.md`
intentionally inherits each phase contract as a whole and then clarifies
selected behavior; an omitted restatement is not an omitted contract.

The inventory is descriptive, not a new source of product behavior. Heading
text is shown exactly for repository-local Markdown. The inherited sources
live at the sibling paths named by `PRODUCT.md`; their whole-document selectors
avoid inventing or weakening source headings when this factory repository is
reviewed independently.

## `PRODUCT.md` headings

All headings in the frozen product contract are in scope:

| Level | Heading | Anchor |
|---|---|---|
| H1 | AIMarket Factory Product Contract | `PRODUCT.md#aimarket-factory-product-contract` |
| H2 | Scope and source of truth | `PRODUCT.md#scope-and-source-of-truth` |
| H2 | Fixed implementation stack | `PRODUCT.md#fixed-implementation-stack` |
| H2 | Inherited product contract | `PRODUCT.md#inherited-product-contract` |
| H3 | API and data | `PRODUCT.md#api-and-data` |
| H3 | Canonical fixtures | `PRODUCT.md#canonical-fixtures` |
| H3 | Storefront | `PRODUCT.md#storefront` |
| H3 | Search and chat | `PRODUCT.md#search-and-chat` |
| H3 | Disposable Azure staging | `PRODUCT.md#disposable-azure-staging` |
| H2 | Acceptance contract | `PRODUCT.md#acceptance-contract` |
| H3 | Deterministic merge gates | `PRODUCT.md#deterministic-merge-gates` |
| H3 | Live service conformance | `PRODUCT.md#live-service-conformance` |
| H2 | Contract diff from interactive AIMarket | `PRODUCT.md#contract-diff-from-interactive-aimarket` |
| H2 | Change control | `PRODUCT.md#change-control` |

## Inherited AIMarket source selectors

These are the five source-of-truth links in `PRODUCT.md`. Each is a
whole-document selector and therefore freezes its title and all descendant
headings. This includes requirements that `PRODUCT.md` cites later by filename
or phase name.

| Frozen selector | Product coverage called out by `PRODUCT.md` |
|---|---|
| `../aimarket/PLAN.md#*` | Interactive journey's overall product and phase contract |
| `../aimarket/PLAN-phase1-api.md#*` | Models, fields, constraints, repositories, endpoints, errors, SQLite behavior, users, products, and historical-order fixtures |
| `../aimarket/PLAN-phase2-storefront.md#*` | Product grid/details, cart/order flows, typed API client, local filtering, search toggle, and accessible chat shell |
| `../aimarket/PLAN-phase3-ai.md#*` | Search indexing/semantic behavior and catalog-grounded multi-turn Foundry chat |
| `../aimarket/PLAN-phase4-azure.md#*` | Container Apps topology, ACR builds, Search, Foundry, monitoring, identities, deployment fallback, and teardown-related runtime behavior |

`#*` is an inventory notation for “document title plus every descendant
heading”; it is not a GitHub URL fragment. The literal source links remain in
`PRODUCT.md`.

## Repository-local contract and plan references

The F0 issue approves the following local contract headings. They constrain
the freeze process but do not replace the product headings above.

| Reference | Why it governs F0 |
|---|---|
| `FACTORY.md#state-labels-and-invariants` | Authoritative issue-state and fresh-state requirements |
| `FACTORY.md#dependency-dag-and-stack-policy` | F0's DAG position and Contract stack |
| `FACTORY.md#credential-and-execution-boundaries` | Secretless worker and check execution boundary |
| `PLAN.md#work-graph-f0f15` | F0 deliverable, prerequisite, stack, and exit evidence |
| `PLAN.md#deterministic-quality-gates` | Deterministic-check and independent-review requirements |

`PRODUCT.md` also references `FACTORY.md` at document scope for delivery
governance and `factory/policy.yml` for WIP, budget, and dispatch policy. Those
are recorded below as whole-document machine/contract selectors.

## Repository-local machine references

Machine-readable files have keys rather than Markdown headings. For a complete
review, F0 records each referenced file at document scope and the relevant
selectors:

| File selector | Relevant F0 selectors |
|---|---|
| `FACTORY.md#*` | Delivery governance referenced by `PRODUCT.md` |
| `factory/task-graph.yml` | `tasks[id=F0]`, `stacks.Contract` |
| `factory/required-checks.yml` | `checks[id=factory/policy]`, `checks[id=factory/contracts]` |
| `factory/policy.yml` | `state`, `dispatch`, `stacks`, `reservedPaths`, `credentials`, `budgets` |

## Traceability

| F0 artifact or requirement | Frozen source |
|---|---|
| Product contract | Every heading in the `PRODUCT.md` table above |
| Inherited customer behavior | Every heading selected by the five AIMarket `#*` selectors |
| Authorization and boundaries | The repository-local contract/plan references above |
| DAG identity and expected artifacts | `factory/task-graph.yml` → `tasks[id=F0]` |
| Applicable deterministic checks | `factory/required-checks.yml` → `factory/policy`, `factory/contracts` |
| Change control | `PRODUCT.md#change-control` |

No source contract is narrowed by this inventory. If a referenced heading is
renamed, added, removed, or semantically changed, `PRODUCT.md#change-control`
applies.
