# A9 DevStack 1.0.0

First public version. Gyan Chen.

- Added desktop boundary checks and clarified the platform and provider support matrix.
- Local variable fonts, explicit snapshot times, visible keyboard focus, disconnect recovery and uncertain-save protection. No change to the v2 task pin.
- One protected CLI for language, theme and task updates. Migration checks run under a SQLite writer transaction.
- Trusted admission reconciliation and same-turn artifact recovery. Failed checks return an explicit rejection summary.
- Pre-claim PIN only, bounded stdin, fragmented stdout handling and a separate v2 policy pin.
- Six-task walkthrough with bilingual Chromium captures and product-specific V4 lockup.
- Historical 0.x builds were development candidates. No automatic migration or public release is implied.
