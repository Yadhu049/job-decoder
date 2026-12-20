# Eval postings: sources

All postings are real, public job listings, fetched 2026-12-19. None are written by hand.

The posting texts themselves are not in this repo (they belong to their authors), only these links,
the expected answers, the decisions and the run results. To run the eval, save each posting's text as
`evals/postings/<file>.txt` (and `evals/dev/<file>.txt`), then run `npm run eval`.
Personal details (recruiter names, emails, bidder usernames, referral links) were removed.
Format: most files are the description, plus the title, company and location lines when the
page shows them separately (what the app's hint asks users to paste). Files ending in
`-messy` are a full-page copy, kept on purpose to test noisy input.

## dev/ (used to tune the prompt: do not score on these)

| File | Source |
|---|---|
| 1-dsa-mentor-intern | unstop.com, listing 1858193 |
| 2-finance-executive | unstop.com, listing 1867662 |
| 3-hr-executive | unstop.com, listing 1868411 |
| 4-testing-intern-no-company | screenshot from the user, company name replaced with "A Delhi-based company" |
| 5-sr-influencer-marketing | unstop.com, listing 1870043 (careers email line left out) |

## postings/ (test set)

| File | Source | What it tests |
|---|---|---|
| 06-prepit | unstop.com/jobs/junior-developer-prepit-1762170 | Title says intern, text says full-time |
| 07-bubblesort | unstop.com/jobs/video-editor-freelance-monthly-retainer-bubblesort-1773981 | Contract, monthly range, workload |
| 08-maxed | unstop.com/jobs/research-analyst-internship-maxed-267054 | No salary, part-time |
| 09-heizen | unstop.com/jobs/associate-software-engineer-heizen-1823814 | No salary, "0-2 years" |
| 10-recruit-crm | unstop.com/jobs/customer-success-associate-recruit-crm-1702509 | Stipend then CTC, night shifts |
| 11-fresenius | unstop.com/jobs/associate-analyst-cyber-defence-center-fresenius-medical-care-1764802 | City only in the page title (not saved) |
| 12-civis-messy | job-boards.greenhouse.io/civisanalytics/jobs/8021887 | USD, contract, full page with form junk |
| 13-policybazaar | unstop.com/jobs/field-sales-executive-policybazaarcom-1810537 | Onsite, CTC range, years in words |
| 14-highspring | unstop.com/jobs/field-sales-executive-highspring-india-1792885 | Several cities; page data also says Delhi (not in text) |
| 15-prosus | jobs.ashbyhq.com/prosus/ffb4aa53-4eee-4341-bbfc-1a098dcdd590 | Senior, Amsterdam, long intro naming other companies |
| 16-riveron | jobs.ashbyhq.com/riveron/5117a781-a2b3-4292-9408-783f81b6d50c | Manager, 8+ years, hybrid, "fraud alert" paragraph |
| 17-proximity | jobs.workable.com (Proximity Works, Senior Backend Engineer - Java, 6-month contract) | Hybrid; header full-time vs text contract; "best-in-class salary" |
| 18-lokal-messy | jobs.workable.com (Lokal App, Product Manager II/SPM) | Two levels in title; full page with "Similar jobs" |
| 19-ferchau-german | arbeitsagentur.de/jobsuche/jobdetail/12265-172860_JB5325866-S | German, EUR salary |
| 20-freelancer-closer-messy | freelancer.com/projects/b2b-marketing/saas-closer-linkedin-cold-outreach | Commission-only, instruction inside the text, "Similar jobs" with other pay |
| 21-tata-quiz-not-a-job | unstop.com/quiz/crp-tata-crucible-campus-quiz-2026-tata-crucible-quiz-2026-2027-tata-group-1772214 | Not a job (text cut off by the site, kept as shown) |
| 22-licious-telegram | t.me/s/JobFreak (a 2024 post, with a LinkedIn preview; recruiter name removed) | Two roles with different years; company typo (Lucious vs Licious) |
| 23-black-spectacles-telegram | t.me/s/JobFreak (a 2024 post) | Short; USD yearly salary labelled "stipend" |
| 24-nurture-farm-telegram | t.me/s/JobFreak (a 2024 post) | Almost empty: nearly every field should be null |
