# Hackathon rules for Claude

Solo build for PromptWars x Syntax Squad (Hack2skill), Wed 9 Dec 2026. The source of truth is the organisers' official quick-guidelines PDF (all its times are IST). The project principles are in `.specify/memory/constitution.md` (local tooling, not committed); follow them.

## Schedule (the user is in Malaysia, UTC+8 = IST + 2:30)

The organisers' WhatsApp announcement (8 Dec) supersedes the PDF times:

| Activity | IST | Malaysia time |
|---|---|---|
| **Problem released, build window opens** | **9:00 AM** | **11:30 AM** |
| **Submission deadline (portal closes)** | **1:00 PM** | **3:30 PM** |

Always talk to the user in Malaysia time.

## Official rules that can invalidate the entry
- **Create the GitHub repository on or after 9:00 AM IST (11:30 AM Malaysia time).** Commit history may be checked: no commit may be dated before that.
- **Public repo, under 10 MB, exactly one branch (`main`).** Never create other branches (Spec Kit included), never commit `node_modules`, build output, videos or large images.
- **No pre-built project code or templates.** Standard open-source libraries and frameworks are fine.
- **Never commit API keys, passwords or secrets.** Never read, print or commit `.env`; keep `.env.example` with placeholders.
- Solo: no help from other people; do not share prompts or solutions during the round.
- Any AI model or tool may be used (Claude Code is allowed; Google Antigravity is not required).

## Mandatory submission (three public links, Hack2skill Submissions tab / form shared at kickoff)
1. **Public GitHub repo:** source code, prompts used (`PROMPTS.md`), `README.md` describing the project, how it was built, key prompts, and how to run it.
2. **Public deployed/live link** judges can open and test. It must also be in the README.
3. **Public LinkedIn post** tagging Syntax Squad (linkedin.com/company/syntax-squad-connect) and Hack2skill (linkedin.com/company/hack2skill), **including the repo link**.

**Maximum 2 submission attempts.** Before submitting, open all three links in a private window and confirm the repo is public, under 10 MB, and has one branch.

## Judging rubric (official, 100 points): build to this
Judges score the quality of prompts, the effectiveness and working state of the project, and how well it addresses the challenge.

| Parameter | What judges assess | Pts | What we do about it |
|---|---|---|---|
| Creativity & Innovation | Originality and uniqueness of approach | 20 | Pick an angle beyond the obvious chatbot; one memorable, distinctive feature. Say what is novel in the README. |
| Problem-Solving | Ability to solve the given challenge | 20 | Map every explicit requirement of the problem statement to a feature; list that mapping in the README. |
| Output Quality | Usefulness, completeness and working state | 20 | Live link that always works; no dead buttons; loading and error states; graceful fallback if the AI call fails. **First tie-breaker.** |
| Prompt Clarity | Clarity, structure and relevance of documented prompts | 15 | `PROMPTS.md` is structured (see format there), every entry relevant; also document the in-app system prompts. |
| Accuracy & Relevance | How effectively the output addresses the task | 15 | Stay on the problem statement's exact wording; test with realistic inputs; outputs are specific, not generic. |
| Presentation | README, explanation and LinkedIn post quality | 10 | README with live link, screenshot, problem → solution → how it works; LinkedIn post with a demo visual and the repo link. |

**Tie-break order:** Output Quality, then Creativity & Innovation, then **earlier submission time**. Submit as soon as the work is solid.

## Repo setup (done at 12:05 PM Malaysia time)
The folder already holds the tool setup (CLAUDE.md, Spec Kit, templates) but must have **no git history from before the window opened**. At kickoff, once the user names the project:
1. If a `.git` folder exists with commits dated before the window opened, delete it.
2. `git init -b main`, then set the repo-local email to the GitHub no-reply address: `git config user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"` (the account hides its real email and GitHub rejects pushes otherwise).
3. First commit, then `gh repo create <name> --public --source . --remote origin --push`.

## How to work
- Speed over ceremony: 4 hours total. Use the Spec Kit skills only if the problem is large; usually go straight to building.
- At kickoff: restate the problem, list its explicit requirements, propose an idea, score it against the rubric, then build.
- Deploy a hello-world within the first 20 minutes so the live link exists early.
- After each meaningful user prompt, append it to `PROMPTS.md` in the format given there, with a Malaysia-time timestamp. Fix typos but keep the intent; never invent prompts.
- Commit and push after every working step, with clear messages, on `main` only.
- Keep the live deployment working at all times; redeploy after each pushed feature.
- Clock reminders (Malaysia time): **2:15 PM** feature freeze; **2:45 PM** README, LinkedIn post and final checks; **3:00 PM** submit; 3:30 PM hard deadline.
- Before submitting, walk the rubric row by row and fix the weakest row first.
