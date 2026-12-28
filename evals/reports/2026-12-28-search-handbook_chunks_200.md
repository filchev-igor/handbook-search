# Search evals: handbook_chunks_200

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Embedding model and text format | `gemini-embedding-2/768/heading-content-v1` |
| 4 | Chunks | 4605 |
| 5 | Questions | questions-v1 |

| # | Metric | Value |
| --- | --- | --- |
| 1 | Covered questions | 40 |
| 2 | Hit rate at 1 | 95.0% |
| 3 | Hit rate at 3 | 97.5% |
| 4 | **Hit rate at 5** | 97.5% |
| 5 | Hit rate at 10 | 97.5% |
| 6 | Hit rate within 2,000 tokens | 97.5% |
| 7 | MRR (top 20) | 0.964 |
| 8 | Tokens of the first 5 parts, average | 669 |
| 9 | Best scores, covered questions | 0.722 to 0.878 |
| 10 | Best scores, not covered, close in topic | 0.663 to 0.750 |
| 11 | Best scores, not covered, far | 0.566 to 0.601 |

Misses at 5: 1

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |
| 1 | An inactive group that a customer wants to have has eight owners. How many of them do we write to? | https://handbook.gitlab.com/handbook/support/workflows/namesquatting_policy/ | 13 | https://handbook.gitlab.com/handbook/support/workflows/account_changes/<br>https://handbook.gitlab.com/handbook/support/workflows/sending_notices/ |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | covered | 1 | 0.814 | 625 |
| 2 | unlock-code-validity | covered | 1 | 0.792 | 618 |
| 3 | 2fa-who-files | covered | 1 | 0.760 | 697 |
| 4 | 2fa-free-user | covered | 1 | 0.817 | 847 |
| 5 | dedicated-log-retention | covered | 1 | 0.844 | 565 |
| 6 | dedicated-log-tagging | covered | 1 | 0.846 | 695 |
| 7 | account-on-hold | covered | 1 | 0.767 | 775 |
| 8 | retro-format | covered | 1 | 0.811 | 796 |
| 9 | deleted-container-images | covered | 1 | 0.806 | 620 |
| 10 | ooo-high-severity | covered | 1 | 0.848 | 742 |
| 11 | ticket-lifecycle-phases | covered | 1 | 0.816 | 781 |
| 12 | dmca-address | covered | 1 | 0.769 | 360 |
| 13 | namesquatting-who | covered | 2 | 0.742 | 545 |
| 14 | namesquatting-many-owners | covered | 13 | 0.742 | 861 |
| 15 | downtime-credit-rules | covered | 1 | 0.832 | 850 |
| 16 | lost-email-free-user | covered | 1 | 0.817 | 623 |
| 17 | very-breached-definition | covered | 1 | 0.868 | 619 |
| 18 | logs-after-upgrade | covered | 1 | 0.785 | 611 |
| 19 | mentee-preparation | covered | 1 | 0.722 | 801 |
| 20 | weekly-ticket-review | covered | 1 | 0.820 | 697 |
| 21 | time-off-buddy-ownership | covered | 1 | 0.878 | 566 |
| 22 | onboarding-pairing | covered | 1 | 0.817 | 677 |
| 23 | module-maintainer-effort | covered | 1 | 0.825 | 769 |
| 24 | gratis-support-limits | covered | 1 | 0.838 | 690 |
| 25 | failed-jobs-minutes | covered | 1 | 0.841 | 818 |
| 26 | hackerone-license | covered | 1 | 0.770 | 568 |
| 27 | nfr-license-owner | covered | 1 | 0.808 | 740 |
| 28 | weekend-license-scope | covered | 1 | 0.824 | 661 |
| 29 | self-managed-trial-extension | covered | 1 | 0.812 | 520 |
| 30 | duo-trial-downgrade | covered | 1 | 0.850 | 603 |
| 31 | ase-capacity | covered | 1 | 0.836 | 565 |
| 32 | ase-purchase | covered | 1 | 0.794 | 658 |
| 33 | star-sla-breach | covered | 1 | 0.781 | 845 |
| 34 | ai-article-review | covered | 1 | 0.777 | 703 |
| 35 | docs-or-article | covered | 1 | 0.781 | 532 |
| 36 | toolbox-change | covered | 1 | 0.852 | 601 |
| 37 | upgrade-call | covered | 1 | 0.764 | 503 |
| 38 | us-government-hours | covered | 1 | 0.846 | 663 |
| 39 | priority-after-silence | covered | 1 | 0.829 | 617 |
| 40 | ip-ban-duration | covered | 1 | 0.771 | 718 |
| 41 | none-salary | close | - | 0.750 | 704 |
| 42 | none-notice-period | close | - | 0.708 | 578 |
| 43 | none-ultimate-price | close | - | 0.699 | 727 |
| 44 | none-parental-leave | close | - | 0.702 | 561 |
| 45 | none-laptop-model | close | - | 0.725 | 655 |
| 46 | none-founders | close | - | 0.663 | 663 |
| 47 | none-bread | far | - | 0.601 | 670 |
| 48 | none-world-cup | far | - | 0.566 | 633 |
