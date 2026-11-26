# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/godobox/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/godobox/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Entry for the [make.fun "Build the best token launch radar" bounty](https://make.fun/bounty/token-radar-01).

`main.ts` ranks 198 pre-token protocols by implied value and writes `board.json` plus a static dashboard. Every value term was fitted on the snapshot's 128 traded comps and kept only if it improved **two** held-out tests (leave-one-out and walk-forward); the terms that failed were dropped, and the dashboard shows the test table. A logistic fit over all 758 protocols gives each row token odds and an expected value (implied value × odds). An integrity strip reconciles all 758 protocols, and every row carries a costed farm verdict (FARM / MARGINAL / SKIP) with net $/hour and an 80% value range.

## How it works

Node 22 standard library only — no packages, no network, no clock, no randomness:

- implied value = TVL × fitted multiple × growth adjustment, with the multiple and the growth term each validated out of sample;
- token odds from a logistic regression on log TVL, age and category traded share (in-sample AUC 0.792), with the survivorship caveat stated on the page;
- farm economics: expected gross from expected value, minus gas and a 5% APR capital charge, divided by hours, with a minimum viable capital per row;
- the dashboard recomputes every row's implied value, odds, expected value and range in the page, so the board can be checked against the model live.

Two runs produce byte-identical output.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

## License

MIT — see [LICENSE](LICENSE).
