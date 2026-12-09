# PromptWars Build Constitution

1. **Deadline first.** Build window is Wed 9 Dec 2026, 9:00 AM – 1:00 PM IST = 11:30 AM – 3:30 PM Malaysia time (4 hours). Late entries are rejected. Feature freeze at 2:15 PM Malaysia time; after that only fixes, README, screenshots and the LinkedIn post. Submit by 3:00 PM Malaysia time.
2. **One demoable core.** The single core feature the problem statement asks for works end to end, live, before any extra is started.
3. **It is an AI solution.** The product itself uses an AI model in a way the user can see; the README says which model and what it does.
4. **Runs without keys.** If an API key is missing, the app falls back to clearly labelled mock output instead of crashing, so the demo never dies.
5. **No secrets in git.** The repo is public. `.env` is ignored, `.env.example` holds placeholders only, keys are set in the host's environment variables.
6. **Smallest thing that works.** No abstraction, option or dependency a task does not need. Prefer one deployable app over front end + separate back end.
7. **Ship continuously, on one branch.** The repo is created after 9:00 AM IST, stays under 10 MB, and has only `main`. Deploy a hello-world in the first 20 minutes; commit and push every 30–45 minutes; the live link always works.
8. **Prompts are a deliverable.** Every significant prompt goes into `PROMPTS.md` as it is used, in its structured format (Prompt Clarity is 15 of 100 points).
9. **The rubric decides.** Every spec, plan and task is checked against the judging rubric in `CLAUDE.md` (Creativity 20, Problem-Solving 20, Output Quality 20, Prompt Clarity 15, Accuracy & Relevance 15, Presentation 10). Work that earns no rubric points waits. Earlier submission breaks ties, so submit once solid.

**Version**: 1.1.0 | **Ratified**: 2026-12-09 | **Last Amended**: 2026-12-09
