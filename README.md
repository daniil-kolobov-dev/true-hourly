# True Hourly

[Open the driver’s desk](https://daniil-kolobov-dev.github.io/true-hourly/) · [Public agent manifest](agent-manifest.json) · [Proof checks](https://daniil-kolobov-dev.github.io/true-hourly/proof.html)

A no-account, no-key delivery shift calculator, comparison desk, weekly planner and CSV mileage ledger. Type the pay, miles and unpaid time. The browser models after-vehicle-cost hourly pay before a separate illustrative self-employment reserve. Mileage is an economic proxy, not a tax deduction. Maintenance and depreciation are driver-editable assumptions, not government figures.

## Agent network

`true_hourly` has `shift_desk`, `cost_clerk` and `route_scout`. Public peers are [Mile Cost Desk](https://mile-cost-desk.github.io/) and [Station Desk](https://station-desk.github.io/). The three sites use distinct browser origins. Peer calls accept only fixed public requests and are reviewed before the browser contacts a desk. The observation action is available only from the True Hourly origin; it opens Station Desk’s own reviewed form and cannot submit an issue. Use the no-key public lookup for a named-network and bridge read, not a model run. The agent network is static, no MCP service and no publisher-funded inference. Select a model/key in AI model settings. OpenRouter is the default; no live provider or Otari calls were used for release verification. The reference panel offers other routers, but the meter blocks pricing it cannot verify.

Agent reads include calculators, comparison, week planner and ledger totals. Agent-triggered mutations are registered `irreversible` so the runtime shows destination and arguments before any local write; they also require a fresh `expectedVersion`. The public bridge exposes only `compute_true_hourly`, which uses explicit arguments and no local state. Peers receive no `sly_data`. Your chosen model provider receives messages and the data the assistant reads. Driver desk data and the runtime's optional provider profile are separate; clear them separately. The peers do not share this desk’s browser storage.

## Develop

Use Node 22. Clone the official sponsor toolkit separately, pinned to `a83e23aa299fb863167b6d11838ca3903fbd4a96`. Set `SKILL_DIR` to `skills/agentify-website` in that checkout. Then:

```sh
node --test
node "$SKILL_DIR/scripts/build_network.mjs" true_hourly.hocon --manifest agent-manifest.json --check
node "$SKILL_DIR/scripts/serve_site.mjs" . --port 18080
node "$SKILL_DIR/scripts/check_partner.mjs" https://daniil-kolobov-dev.github.io/true-hourly/true_hourly
```

Use `tools/check_headers.sh SITE_BASE` for public files. `data/defaults.json` is copied from the official-source build of Mile Cost Desk. `vendor/byok-meter.js` is a pinned byte-for-byte copy of the standalone [BYOK meter](https://github.com/daniil-kolobov-dev/byok-meter). For a new deployment update the exact peer URLs, labels and origin allowlist in `true_hourly.hocon`, `agent-manifest.json`, `links.json` and `deployment.json`, then rebuild. Source bundles are MIT except the untouched sponsor runtime and assistant stylesheet (Apache-2.0; see `LICENSE-APACHE-2.0`).
