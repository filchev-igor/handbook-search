# Search evals: handbook_chunks_200

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Embedding model and text format | `gemini-embedding-2/768/heading-content-v1` |
| 4 | Chunks | 4605 |
| 5 | Questions | questions-v2 |

| # | Metric | Easy | Hard | All |
| --- | --- | --- | --- | --- |
| 1 | Covered questions | 40 | 16 | 56 |
| 2 | Hit rate at 1 | 95.0% | 50.0% | 82.1% |
| 3 | Hit rate at 3 | 97.5% | 87.5% | 94.6% |
| 4 | **Hit rate at 5** | 97.5% | 93.8% | 96.4% |
| 5 | Hit rate at 10 | 97.5% | 100.0% | 98.2% |
| 6 | Hit rate within 2,000 tokens | 97.5% | 100.0% | 98.2% |
| 7 | MRR (top 20) | 0.964 | 0.691 | 0.886 |
| 8 | Tokens of the first 5 parts, average | 669 | 641 | 661 |

A question whose answer is on two pages is a hit only when both are found; its place is that of the last one.

| # | Group | Best scores |
| --- | --- | --- |
| 1 | Covered questions | 0.675 to 0.878 |
| 2 | Not covered, close in topic | 0.663 to 0.750 |
| 3 | Not covered, far | 0.566 to 0.601 |

Misses at 5: 2

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |
| 1 | An inactive group that a customer wants to have has eight owners. How many of them do we write to? | https://handbook.gitlab.com/handbook/support/workflows/namesquatting_policy/ | 13 | https://handbook.gitlab.com/handbook/support/workflows/account_changes/<br>https://handbook.gitlab.com/handbook/support/workflows/sending_notices/ |
| 2 | I am the named engineer of a client. How early do I find a substitute for my holiday, and what do I do if they had an outage while I was away? | https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/ase-workflows-and-standards/planning-pto-as-ase/<br>https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/emergencies/ | 7 | https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/ase-workflows-and-standards/planning-pto-as-ase/<br>https://handbook.gitlab.com/handbook/support/support-time-off/ |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | easy | 1 | 0.814 | 625 |
| 2 | unlock-code-validity | easy | 1 | 0.792 | 618 |
| 3 | 2fa-who-files | easy | 1 | 0.760 | 697 |
| 4 | 2fa-free-user | easy | 1 | 0.817 | 847 |
| 5 | dedicated-log-retention | easy | 1 | 0.844 | 565 |
| 6 | dedicated-log-tagging | easy | 1 | 0.846 | 695 |
| 7 | account-on-hold | easy | 1 | 0.767 | 775 |
| 8 | retro-format | easy | 1 | 0.811 | 796 |
| 9 | deleted-container-images | easy | 1 | 0.806 | 620 |
| 10 | ooo-high-severity | easy | 1 | 0.848 | 742 |
| 11 | ticket-lifecycle-phases | easy | 1 | 0.816 | 781 |
| 12 | dmca-address | easy | 1 | 0.769 | 360 |
| 13 | namesquatting-who | easy | 2 | 0.742 | 545 |
| 14 | namesquatting-many-owners | easy | 13 | 0.742 | 861 |
| 15 | downtime-credit-rules | easy | 1 | 0.832 | 850 |
| 16 | lost-email-free-user | easy | 1 | 0.817 | 623 |
| 17 | very-breached-definition | easy | 1 | 0.868 | 619 |
| 18 | logs-after-upgrade | easy | 1 | 0.785 | 611 |
| 19 | mentee-preparation | easy | 1 | 0.722 | 801 |
| 20 | weekly-ticket-review | easy | 1 | 0.820 | 697 |
| 21 | time-off-buddy-ownership | easy | 1 | 0.878 | 566 |
| 22 | onboarding-pairing | easy | 1 | 0.817 | 677 |
| 23 | module-maintainer-effort | easy | 1 | 0.825 | 769 |
| 24 | gratis-support-limits | easy | 1 | 0.838 | 690 |
| 25 | failed-jobs-minutes | easy | 1 | 0.841 | 818 |
| 26 | hackerone-license | easy | 1 | 0.770 | 568 |
| 27 | nfr-license-owner | easy | 1 | 0.808 | 740 |
| 28 | weekend-license-scope | easy | 1 | 0.824 | 661 |
| 29 | self-managed-trial-extension | easy | 1 | 0.812 | 520 |
| 30 | duo-trial-downgrade | easy | 1 | 0.850 | 603 |
| 31 | ase-capacity | easy | 1 | 0.836 | 565 |
| 32 | ase-purchase | easy | 1 | 0.794 | 658 |
| 33 | star-sla-breach | easy | 1 | 0.781 | 845 |
| 34 | ai-article-review | easy | 1 | 0.777 | 703 |
| 35 | docs-or-article | easy | 1 | 0.781 | 532 |
| 36 | toolbox-change | easy | 1 | 0.852 | 601 |
| 37 | upgrade-call | easy | 1 | 0.764 | 503 |
| 38 | us-government-hours | easy | 1 | 0.846 | 663 |
| 39 | priority-after-silence | easy | 1 | 0.829 | 617 |
| 40 | ip-ban-duration | easy | 1 | 0.771 | 718 |
| 41 | suspicious-client | hard | 2 | 0.680 | 647 |
| 42 | log-in-team-chat | hard | 3 | 0.720 | 730 |
| 43 | lost-container-fix | hard | 1 | 0.675 | 627 |
| 44 | standby-site-drill | hard | 1 | 0.717 | 749 |
| 45 | missed-goals | hard | 1 | 0.709 | 644 |
| 46 | lost-project-email | hard | 1 | 0.697 | 728 |
| 47 | company-user-deletion | hard | 1 | 0.735 | 600 |
| 48 | ase-holiday-and-outage | hard | 7 | 0.738 | 639 |
| 49 | angry-works-as-designed | hard | 2 | 0.754 | 498 |
| 50 | no-sign-in-four-hours | hard | 4 | 0.764 | 696 |
| 51 | end-of-day-handover | hard | 2 | 0.736 | 630 |
| 52 | court-and-id-number | hard | 2 | 0.760 | 500 |
| 53 | blind-sick-with-ticket | hard | 1 | 0.783 | 648 |
| 54 | blind-swearing-customer | hard | 3 | 0.702 | 583 |
| 55 | blind-costly-bug | hard | 1 | 0.756 | 765 |
| 56 | blind-wrong-answer | hard | 1 | 0.808 | 574 |
| 57 | none-personal-phone | close | - | 0.697 | 603 |
| 58 | none-salary | close | - | 0.750 | 704 |
| 59 | none-notice-period | close | - | 0.708 | 578 |
| 60 | none-ultimate-price | close | - | 0.699 | 727 |
| 61 | none-parental-leave | close | - | 0.702 | 561 |
| 62 | none-laptop-model | close | - | 0.725 | 655 |
| 63 | none-founders | close | - | 0.663 | 663 |
| 64 | none-bread | far | - | 0.601 | 670 |
| 65 | none-world-cup | far | - | 0.566 | 633 |
