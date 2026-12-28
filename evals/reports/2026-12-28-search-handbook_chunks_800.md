# Search evals: handbook_chunks_800

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Embedding model and text format | `gemini-embedding-2/768/heading-content-v1` |
| 4 | Chunks | 2137 |
| 5 | Questions | questions-v1 |

| # | Metric | Value |
| --- | --- | --- |
| 1 | Covered questions | 40 |
| 2 | Hit rate at 1 | 95.0% |
| 3 | Hit rate at 3 | 97.5% |
| 4 | **Hit rate at 5** | 100.0% |
| 5 | Hit rate at 10 | 100.0% |
| 6 | Hit rate within 2,000 tokens | 100.0% |
| 7 | MRR (top 20) | 0.965 |
| 8 | Tokens of the first 5 parts, average | 1404 |
| 9 | Best scores, covered questions | 0.714 to 0.862 |
| 10 | Best scores, not covered, close in topic | 0.652 to 0.750 |
| 11 | Best scores, not covered, far | 0.541 to 0.604 |

Misses at 5: 0

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | covered | 1 | 0.756 | 1785 |
| 2 | unlock-code-validity | covered | 1 | 0.748 | 1497 |
| 3 | 2fa-who-files | covered | 1 | 0.753 | 920 |
| 4 | 2fa-free-user | covered | 1 | 0.805 | 1639 |
| 5 | dedicated-log-retention | covered | 1 | 0.840 | 1139 |
| 6 | dedicated-log-tagging | covered | 1 | 0.809 | 1104 |
| 7 | account-on-hold | covered | 1 | 0.755 | 1228 |
| 8 | retro-format | covered | 1 | 0.793 | 1490 |
| 9 | deleted-container-images | covered | 1 | 0.806 | 1042 |
| 10 | ooo-high-severity | covered | 1 | 0.822 | 1373 |
| 11 | ticket-lifecycle-phases | covered | 1 | 0.811 | 1570 |
| 12 | dmca-address | covered | 1 | 0.761 | 1152 |
| 13 | namesquatting-who | covered | 1 | 0.737 | 1786 |
| 14 | namesquatting-many-owners | covered | 4 | 0.714 | 1779 |
| 15 | downtime-credit-rules | covered | 1 | 0.847 | 2190 |
| 16 | lost-email-free-user | covered | 1 | 0.809 | 1128 |
| 17 | very-breached-definition | covered | 1 | 0.862 | 1003 |
| 18 | logs-after-upgrade | covered | 1 | 0.770 | 1060 |
| 19 | mentee-preparation | covered | 1 | 0.722 | 1818 |
| 20 | weekly-ticket-review | covered | 1 | 0.826 | 1614 |
| 21 | time-off-buddy-ownership | covered | 1 | 0.823 | 1062 |
| 22 | onboarding-pairing | covered | 1 | 0.791 | 1779 |
| 23 | module-maintainer-effort | covered | 1 | 0.825 | 1023 |
| 24 | gratis-support-limits | covered | 1 | 0.821 | 1360 |
| 25 | failed-jobs-minutes | covered | 1 | 0.836 | 2248 |
| 26 | hackerone-license | covered | 1 | 0.724 | 1051 |
| 27 | nfr-license-owner | covered | 1 | 0.808 | 1903 |
| 28 | weekend-license-scope | covered | 1 | 0.836 | 1779 |
| 29 | self-managed-trial-extension | covered | 1 | 0.814 | 1202 |
| 30 | duo-trial-downgrade | covered | 1 | 0.805 | 1162 |
| 31 | ase-capacity | covered | 1 | 0.836 | 1679 |
| 32 | ase-purchase | covered | 1 | 0.782 | 1112 |
| 33 | star-sla-breach | covered | 1 | 0.779 | 1724 |
| 34 | ai-article-review | covered | 1 | 0.779 | 1050 |
| 35 | docs-or-article | covered | 1 | 0.764 | 1264 |
| 36 | toolbox-change | covered | 1 | 0.832 | 1264 |
| 37 | upgrade-call | covered | 3 | 0.750 | 1249 |
| 38 | us-government-hours | covered | 1 | 0.849 | 1202 |
| 39 | priority-after-silence | covered | 1 | 0.812 | 1134 |
| 40 | ip-ban-duration | covered | 1 | 0.790 | 1600 |
| 41 | none-salary | close | - | 0.750 | 1044 |
| 42 | none-notice-period | close | - | 0.708 | 2304 |
| 43 | none-ultimate-price | close | - | 0.698 | 1306 |
| 44 | none-parental-leave | close | - | 0.706 | 1930 |
| 45 | none-laptop-model | close | - | 0.725 | 2347 |
| 46 | none-founders | close | - | 0.652 | 1396 |
| 47 | none-bread | far | - | 0.604 | 1282 |
| 48 | none-world-cup | far | - | 0.541 | 1546 |
