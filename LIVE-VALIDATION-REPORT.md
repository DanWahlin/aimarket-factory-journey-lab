# AIMarket Factory live validation report

## Scope

This private report records a bounded validation of the AIMarket Factory design. It separates three outcomes:

1. GitHub control-plane capabilities available on the current personal account and private repository
2. A real AIMarket deployment and product verification in Azure
3. Exact teardown and post-cleanup verification

No production deployment was attempted.

## Result

- **AIMarket application deployment:** PASS
- **Live API and storefront verification:** PASS
- **Live Search and Foundry conformance:** PASS after two fixes in an isolated validation copy
- **Exact Azure cleanup:** PASS
- **Fully governed GitHub factory:** BLOCKED by unavailable private-repository rulesets and required environment reviewers, plus unimplemented remote setup operations. The later steady-state amendment adds issue-scoped workflow concurrency locally, but it remains unproven live until that amendment is merged and exercised.

A successful Azure deployment does not override the GitHub governance blockers.

## GitHub capability evidence

The `DanWahlin/aimarket-factory-journey-lab` repository was created specifically for this validation. It began private for the Azure run and was later made public with explicit approval so GitHub's public-repository protection controls could be tested.

Validated:

- Personal-account repository ownership and administrator access
- Private visibility and `main` default branch
- GitHub Discussions enabled
- GitHub Project created and linked to the repository
- Twelve factory fields created from `factory/project-fields.json`
- Twenty-five factory labels created from `factory/labels.json`
- `gh stack` and gh-aw compiler `v0.64.4` available

Blocked:

- Private-repository rulesets returned GitHub's plan-upgrade response
- Required environment reviewers returned GitHub's unsupported-plan response
- Therefore protected staging, cleanup, and release cannot be represented as passing factory controls on the current plan
- At that validation point, remote dispatch serialization, specialist binding, and sequential default-branch orchestration remained unimplemented

The repository's live setup path must stay fail-closed until those controls are implemented or the account supports them.

## Azure preflight

Validated before deployment:

- Azure CLI and Azure Developer CLI authentication
- Required Azure resource providers registered
- `gpt-5-mini` available in `westus`
- Sufficient Global Standard model quota
- Bicep compilation and `azd provision --preview`
- Preview contained one disposable resource group with two Container Apps, Container Apps environment, Container Registry, Azure AI Search, Microsoft Foundry model deployment, Application Insights, and Log Analytics
- No pre-existing `aimarket-factory-*` resource group existed

The run used a unique resource group and four-hour expiry tag. Subscription and tenant identifiers are intentionally omitted from this report.

## Local validation before deployment

- API: 53 tests passed, build passed, zero npm vulnerabilities
- Storefront: 31 tests passed, build passed, zero npm vulnerabilities after dependency updates in the isolated validation copy
- Bicep build: passed
- gh-aw source validation: four workflows, zero errors and zero warnings
- Conventional Actions validation: passed

## Live deployment

`azd up --no-prompt` completed successfully.

- Total deployment time: 7 minutes 34 seconds
- Provisioning: 3 minutes 34 seconds
- Application deployment: 3 minutes 59 seconds
- The API and storefront were deployed as temporary public HTTPS endpoints and removed after testing

## Live product verification

### API verifier

14 checks passed:

- Health
- Ten canonical products and summary shape
- Category filtering
- Product details and 404 envelope
- Atomic order creation and inventory decrement
- Insufficient-inventory behavior
- Price validation
- User registration and duplicate rejection
- Product-image availability

### Storefront verifier

4 checks passed:

- SPA shell
- AIMarket title
- Ten-product API integration
- All product images returned HTTP 2xx with image content types

### Factory live verifier

Final status: PASS

- `health=PASS`
- `canonical-products=PASS`
- `search-grounding=PASS`
- `chat-grounding=PASS`
- Canonical products: 10
- Travel search returned grounded results including UltraBook Pro 15
- Three live chat checks covered comparison, multi-turn context, and catalog-boundary resistance

## Defects found and corrected in the isolated validation copy

1. The original chat route allowed only 500 completion tokens. It now uses 2,000.
2. GPT-5 requests now use `reasoning_effort: minimal` with a one-time compatibility retry.
3. Empty model content now returns HTTP 502 with `AI_RESPONSE_ERROR` instead of HTTP 200 with an empty answer.
4. The live verifier's catalog-boundary check was too brittle for natural contractions and equivalent wording. Its accepted refusal patterns were broadened.
5. Storefront development dependencies contained high and critical advisories. The isolated validation copy upgraded Vite, Vitest, the React plugin, and React Router; tests and builds still passed with zero remaining vulnerabilities.

These fixes exist in the isolated validation copy and must be reconciled with the source solution before claiming the source repository itself passes.

## Ownership finding

Eight explicitly declared Azure resources inherited the factory ownership tags. Azure also created one implicit Smart Detection alert rule without those tags. The current strict owned-inventory validator correctly rejected that omission.

The factory contract needs one of these corrections before a protected F15 run:

- Disable the implicit alert rule, or
- Declare and verify a narrow lifecycle/ownership exception for that exact resource type

The entire resource remained inside the dedicated run resource group, so exact resource-group deletion still bounded this validation cleanup.

## Cleanup evidence

`azd down --force --purge` completed successfully in 10 minutes 3 seconds.

- The exact factory resource group no longer exists.
- The owned Cognitive Services soft-delete inventory is empty.
- No factory-tagged Azure resources remain.
- The unrelated subscription inventory contained 49 resources before and 49 after cleanup.
- No unrelated resource identifiers were missing or added after teardown.
- Log Analytics and the Cognitive Services account were explicitly purged.

## Conclusion

Azure CLI and Azure Developer CLI are sufficient to validate the real AIMarket deployment, product behavior, Search, Foundry chat, and exact resource-group teardown. They do not prove unavailable GitHub governance controls. The correct overall determination is:

- **Azure application path:** verified
- **Current private GitHub factory path:** blocked
- **Public journey status:** keep the live factory marked blocked until GitHub controls, remote setup, Issue-scoped dispatch serialization, and the ownership-tag exception are resolved
