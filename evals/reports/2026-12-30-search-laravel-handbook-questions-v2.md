# Search evals: handbook

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-30 |
| 2 | Backend | laravel |
| 3 | Embedding model and text format | `gemini-embedding-2/768/heading-content-v1` |
| 4 | Chunks | 3030 |
| 5 | Questions | questions-v2 |

| # | Metric | Easy | Hard | All |
| --- | --- | --- | --- | --- |
| 1 | Covered questions | 40 | 16 | 56 |
| 2 | Hit rate at 1 | 97.5% | 62.5% | 87.5% |
| 3 | Hit rate at 3 | 97.5% | 81.3% | 92.9% |
| 4 | **Hit rate at 5** | 97.5% | 81.3% | 92.9% |
| 5 | Hit rate at 10 | 97.5% | 100.0% | 98.2% |
| 6 | Hit rate within 2,000 tokens | 97.5% | 100.0% | 98.2% |
| 7 | MRR (top 20) | 0.977 | 0.726 | 0.905 |
| 8 | Tokens of the first 5 parts, average | 968 | 933 | 958 |

A question whose answer is on two pages is a hit only when both are found; its place is that of the last one.

| # | Group | Best scores |
| --- | --- | --- |
| 1 | Covered questions | 0.669 to 0.868 |
| 2 | Not covered, close in topic | 0.653 to 0.750 |
| 3 | Not covered, far | 0.541 to 0.609 |

Misses at 5: 4

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |
| 1 | An inactive group that a customer wants to have has eight owners. How many of them do we write to? | https://handbook.gitlab.com/handbook/support/workflows/namesquatting_policy/ | 11 | https://handbook.gitlab.com/handbook/support/workflows/account_changes/<br>https://handbook.gitlab.com/handbook/support/workflows/sending_notices/<br>https://handbook.gitlab.com/handbook/support/license-and-renewals/workflows/customersdot/associating_purchases/ |
| 2 | I am the named engineer of a client. How early do I find a substitute for my holiday, and what do I do if they had an outage while I was away? | https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/ase-workflows-and-standards/planning-pto-as-ase/<br>https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/emergencies/ | 6 | https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/ase-workflows-and-standards/planning-pto-as-ase/<br>https://handbook.gitlab.com/handbook/support/support-time-off/ |
| 3 | Nobody at the client can sign in, and we have been on the call for four hours. Does it count as an emergency, and what comes next? | https://handbook.gitlab.com/handbook/support/workflows/emergency_exception_workflow/<br>https://handbook.gitlab.com/handbook/support/workflows/emergency-to-escalation-process/ | 9 | https://handbook.gitlab.com/handbook/support/workflows/customer_emergencies_workflows/<br>https://handbook.gitlab.com/handbook/support/workflows/emergency_exception_workflow/ |
| 4 | A customer swears at me in every reply. Do I have to keep answering them? | https://handbook.gitlab.com/handbook/support/engineering/ | 6 | https://handbook.gitlab.com/handbook/support/providing_excellent_customer_service/<br>https://handbook.gitlab.com/handbook/support/workflows/feedbacks_and_complaints/<br>https://handbook.gitlab.com/handbook/support/workflows/emotionally-charged-tickets/ |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | easy | 1 | 0.765 | 1459 |
| 2 | unlock-code-validity | easy | 1 | 0.762 | 729 |
| 3 | 2fa-who-files | easy | 1 | 0.753 | 821 |
| 4 | 2fa-free-user | easy | 1 | 0.805 | 1366 |
| 5 | dedicated-log-retention | easy | 1 | 0.840 | 1139 |
| 6 | dedicated-log-tagging | easy | 1 | 0.846 | 851 |
| 7 | account-on-hold | easy | 1 | 0.767 | 771 |
| 8 | retro-format | easy | 1 | 0.796 | 1274 |
| 9 | deleted-container-images | easy | 1 | 0.806 | 730 |
| 10 | ooo-high-severity | easy | 1 | 0.848 | 857 |
| 11 | ticket-lifecycle-phases | easy | 1 | 0.811 | 1145 |
| 12 | dmca-address | easy | 1 | 0.769 | 508 |
| 13 | namesquatting-who | easy | 1 | 0.737 | 1337 |
| 14 | namesquatting-many-owners | easy | 11 | 0.714 | 1362 |
| 15 | downtime-credit-rules | easy | 1 | 0.832 | 1415 |
| 16 | lost-email-free-user | easy | 1 | 0.809 | 804 |
| 17 | very-breached-definition | easy | 1 | 0.868 | 678 |
| 18 | logs-after-upgrade | easy | 1 | 0.770 | 902 |
| 19 | mentee-preparation | easy | 1 | 0.722 | 946 |
| 20 | weekly-ticket-review | easy | 1 | 0.823 | 1392 |
| 21 | time-off-buddy-ownership | easy | 1 | 0.855 | 681 |
| 22 | onboarding-pairing | easy | 1 | 0.791 | 893 |
| 23 | module-maintainer-effort | easy | 1 | 0.825 | 834 |
| 24 | gratis-support-limits | easy | 1 | 0.822 | 873 |
| 25 | failed-jobs-minutes | easy | 1 | 0.837 | 1164 |
| 26 | hackerone-license | easy | 1 | 0.724 | 936 |
| 27 | nfr-license-owner | easy | 1 | 0.808 | 996 |
| 28 | weekend-license-scope | easy | 1 | 0.847 | 831 |
| 29 | self-managed-trial-extension | easy | 1 | 0.814 | 1060 |
| 30 | duo-trial-downgrade | easy | 1 | 0.850 | 603 |
| 31 | ase-capacity | easy | 1 | 0.836 | 1088 |
| 32 | ase-purchase | easy | 1 | 0.794 | 698 |
| 33 | star-sla-breach | easy | 1 | 0.787 | 1196 |
| 34 | ai-article-review | easy | 1 | 0.779 | 813 |
| 35 | docs-or-article | easy | 1 | 0.764 | 996 |
| 36 | toolbox-change | easy | 1 | 0.849 | 1067 |
| 37 | upgrade-call | easy | 1 | 0.784 | 584 |
| 38 | us-government-hours | easy | 1 | 0.849 | 1050 |
| 39 | priority-after-silence | easy | 1 | 0.812 | 963 |
| 40 | ip-ban-duration | easy | 1 | 0.790 | 898 |
| 41 | suspicious-client | hard | 1 | 0.669 | 975 |
| 42 | log-in-team-chat | hard | 1 | 0.716 | 1106 |
| 43 | lost-container-fix | hard | 1 | 0.675 | 1094 |
| 44 | standby-site-drill | hard | 1 | 0.717 | 901 |
| 45 | missed-goals | hard | 1 | 0.700 | 917 |
| 46 | lost-project-email | hard | 1 | 0.689 | 1140 |
| 47 | company-user-deletion | hard | 1 | 0.717 | 1150 |
| 48 | ase-holiday-and-outage | hard | 6 | 0.738 | 639 |
| 49 | angry-works-as-designed | hard | 2 | 0.746 | 638 |
| 50 | no-sign-in-four-hours | hard | 9 | 0.761 | 921 |
| 51 | end-of-day-handover | hard | 3 | 0.725 | 1091 |
| 52 | court-and-id-number | hard | 3 | 0.760 | 516 |
| 53 | blind-sick-with-ticket | hard | 1 | 0.783 | 935 |
| 54 | blind-swearing-customer | hard | 6 | 0.702 | 737 |
| 55 | blind-costly-bug | hard | 1 | 0.745 | 975 |
| 56 | blind-wrong-answer | hard | 1 | 0.784 | 1186 |
| 57 | none-personal-phone | close | - | 0.689 | 859 |
| 58 | none-salary | close | - | 0.750 | 1044 |
| 59 | none-notice-period | close | - | 0.708 | 983 |
| 60 | none-ultimate-price | close | - | 0.689 | 812 |
| 61 | none-parental-leave | close | - | 0.702 | 1175 |
| 62 | none-laptop-model | close | - | 0.725 | 1509 |
| 63 | none-founders | close | - | 0.653 | 740 |
| 64 | none-bread | far | - | 0.609 | 885 |
| 65 | none-world-cup | far | - | 0.541 | 1155 |
