# BriefReady — from a client message to a reviewable scope

**Submission draft** · [Presentation](presentation.html) · [Demo and rehearsal](demo-runbook.md) · [Feedback sheet](feedback-sheet.html) · [Setup and deployment](../README.md) · [Judging checklist and acceptance cases](judging-audit.md) · [Repository](https://github.com/LAXMI-PANDEY34/briefready) · [Deployment URL to verify](https://briefready-eight-flame.vercel.app/)

## Problem, users and intended impact

Freelancers and small service teams receive chat messages that mix commitments, preferences and unanswered questions. “Build a modern website quickly” asks for a website, but does not specify a visual reference, launch date or feature list. Treating those gaps as promises can lead to a misleading quote.

BriefReady puts the source words next to editable decisions. It separates what to deliver, what still needs an answer and what the team proposes. The intended benefit is fewer unsupported commitments before quoting. To evaluate that goal, compare missed decisions, unsupported assumptions and time to prepare follow-ups on comparable fictional briefs with and without the tool.

## Demonstration

1. **Inspect the evidence.** Analyze `Build a modern website quickly`. Expand Visual style and Timeline inside **Review findings**. Compare the explanations with the actual words “modern” and “quickly.” Ask which pages are needed rather than assuming a package.
2. **Prepare the brief.** Edit the summary and save. Show the difference between a private note and **Confirm decision**. Check off a deliverable to demonstrate that finishing work and reaching agreement are separate actions.
3. **Ask the client.** Edit a linked question and copy the visible priorities or full draft. Compare **Copy brief**, the checklist, Markdown and PDF. The internal report adds the raw message, proposal, available client feedback and risks. No Google account is required.
4. **Compare proposals.** Customize a package in **Scope simulator**, enter a private expectation in **Alignment** and share a fictional review. In a separate browser, choose another package and reply. Compare the response, inspect a risk in **Pre-mortem** and explicitly accept only agreed answers. An Alignment reply is not sign-off.
5. **Request approval.** Use the [resolved example](demo-runbook.md#fictional-inputs). With no open findings and at least one confirmed requirement and deliverable, inspect **Client sign-off**. The link holder can explicitly approve the frozen brief under a supplied name. This does not verify their identity.
6. **Handle a change request.** Use **Compare scope** with `Please add online payments. Make it 6 pages.` Inspect additional work and the changed page count, review the change note and create an unapproved follow-up version. Check the original approval in **Projects**. Revoke demo links in their owning versions before deleting local projects.

These are demonstration steps, not substitutes for the team's original commitments. Complete the [plan and improvement mapping](judging-audit.md#evidence-to-collect-before-submission) using the exact submitted wording.

## Architecture and trade-offs

| Layer | Design and rationale |
|---|---|
| Workspace | Next.js 15, React 19, TypeScript and Tailwind CSS on Vercel. [Workspace](../components/Workspace.tsx) keeps projects in browser local storage, not a synchronized account. [Versioning](../lib/workspace.ts) preserves manual work and review credentials with the prior message when creating a new version. Legacy guesses migrate to private fields rather than accepted decisions. |
| Analysis | [Next.js rewrites](../next.config.ts) forward same-origin calls to a separate [Node.js 22/Hono API](../backend/app.ts) on Render. `POST /api/analyze` accepts 3–3,000 trimmed characters. [Local extraction](../lib/analyze.ts) uses rules, source offsets and chrono-node dates. [Language patterns](../lib/language.ts) cover selected Hindi, Hinglish and Spanish phrases alongside English, without translating the quoted text. A bundled Naive Bayes classifier suggests a prototype family, not evidence of agreement. |
| Optional model | With a server key, the API sends the message and first-pass findings to OpenAI Chat Completions. Structured validation and exact quote checks constrain additions; provider failure falls back to local results. An exact quote may still be misinterpreted. `GET /api/health` indicates configuration, not extraction quality or database health. |
| Decisions and outputs | [Decision logic](../lib/model.ts) separates original evidence, private expectations, notes, replies and accepted decisions. [Report logic](../lib/report.ts) derives a prioritized draft from open findings and preserves edits and omissions. [Brief and checklist](../lib/brief.ts) and [PDF](../lib/pdf.ts) use the same project data in the browser. Readiness tracks resolved listed decisions, not approval, coverage or delivery progress. |
| Scope changes | [Compare scope](../components/CompareScope.tsx) compares saved versions or analyzes a follow-up message against the current brief. [Change logic](../lib/changes.ts) flags potential additions, exclusions and changed terms. Silence is not cancellation. A follow-up version keeps unaffected decisions, regenerates the summary and leaves changed findings open. Recheck manual tasks. Unlike a fresh analysis, this is an incremental change. |
| Review service | [Review routes](../backend/review/route.ts) validate two separate snapshot types. [Storage](../lib/review-store.ts) uses PostgreSQL via `pg` on Render or files for single-process development. Alignment fixes the name, preview, packages, estimates and edited finding-linked questions, choices and required flags. Standalone questions stay in the draft. The latest reply replaces the earlier one. |
| Client sign-off | The [frozen text](../lib/signoff.ts) includes project name, summary, confirmed requirements and deliverables, not completion ticks, draft questions or simulator proposals. Approval is explicit and cannot be overwritten. An edit changing this text makes the old approval an earlier sign-off, not approval for the new draft. Reopen the owning project before expiry to save the receipt locally. |
| Optional Google Forms | Google Identity Services requests `drive.file` for direct creation after approval. Tokens stay in memory. [Import responses](../components/GoogleResponseImport.tsx) separately requests authorization to preview responses in the browser. Selected answers matched to open findings become private review notes, not decisions or approvals. Check before replacing an existing note. Draft edits do not update a published form. Apps Script is a creation alternative without direct import. |
| Manual backup | [Profile → Workspace backup](../components/WorkspaceBackup.tsx) offers JSON download/import without Google, or manual push/pull with Google Drive when configured. Review the preview before replacing either copy. No automatic sync or merging. |

See the [dependency manifest](../package.json), [lockfile](../package-lock.json) and [asset notes](../README.md#how-it-works). Prototype actions are simulated; package prices and delivery windows are proposals, not contracts.

## Privacy, security and accessibility

- Use redacted examples. Analysis sends text to the API even without an external model. Sharing creates a separate server copy, not a copy of the entire project. The complete chat, private notes and expectations are excluded from that snapshot, but names, scope text, estimates and prompts can still disclose information. Check source excerpts and manual additions before distributing any output.
- A new invitation carries a bearer token in its URL fragment. Anyone with the full link can read that snapshot and either replace an Alignment reply or approve a frozen sign-off once. The supplied name and approval time are visible to anyone with the sign-off link. The owner has a separate token to read and revoke. The API checks tokens against stored hashes, not identities. JSON validation, body limits and per-process rate limits supplement access checks.
- Disconnecting an Alignment review stops comparison, not access. Both link types expire 30 days after creation. Reads and writes enforce expiry independently of automated cleanup. The review store attempts to delete expired records on first use and at most hourly thereafter per process. This is best effort, not guaranteed deletion at expiry.
- Revoke live links from the owning version before clearing browser data or restoring another workspace. Revocation deletes the live server copy, not a saved receipt, downloaded file, backup or Google Form. Older links without owner keys require operator help for early removal.
- Keep JSON and Drive backups private. They are not password-protected and can contain raw messages, notes, approvals and link credentials. Only restore trusted backups. Replacing a workspace can discard revocation keys without revoking the links.
- Check status labels without color, keyboard focus and return, zoom, reduced motion and screen reader output using the [acceptance plan](judging-audit.md#acceptance-cases). Review the public [privacy policy](../app/privacy/page.tsx) and [terms](../app/terms/page.tsx) against the deployment.

## Verification record

**Local release checks · 23 December 2026** — Windows, Node 22.20.0, Chrome 159.0.8154.108, fictional inputs and API-local NLP. Chrome loaded the production build with Playwright routing requests to the Next.js renderer and Hono handlers in-process. This checks browser behavior, not the hosted proxy or live OAuth.

| Check | Result |
|---|---|
| Engineering | 74 tests passed, zero skipped with disposable PostgreSQL 17.12 and local files. Next.js production build, TypeScript, ESLint and diff whitespace checks passed. ESLint reports a configuration deprecation. |
| Analysis | [Language regressions](../tests/language.test.ts) cover revised and conflicting page counts, suppliers, estimates, WCAG, language and load targets, Hindi, Hinglish and Spanish, including original offsets. These cases are not a language benchmark. |
| Browser workflow | Generated the resolved example, approved once, reloaded the client copy, retrieved approval in the owner project and checked a deliverable. A title edit marked the approval as earlier. Revocation blocked the client while keeping the local receipt. Compared an incremental request, saved and reloaded the new version with payments still unclear, compared against the original, and restored both projects from a JSON download. Generated a Hindi PDF with embedded images and inspected the budget explanation. |
| Accessibility and presentation | Axe reported no violations in tested report, owner and client sign-off, comparison, backup and explanation states, including 320px report, comparison and backup, and 360px client view. Not a screen-reader audit. Chrome slide navigation and an eight-page print export were checked at 1280×720. |
| External integrations | Google Forms and Drive calls were mocked. No new live OAuth authorization or live OpenAI request was tested. |
| User study | Not supplied. Collect consented observations separately; technical tests are not user feedback. |

**Hosted check · 23 December 2026 (India)** — [Public application revision f9726a3](https://github.com/LAXMI-PANDEY34/briefready/commit/f9726a3cd736bab2fe76e79f3407bdb105343b1f), same application tree as the backend release. Repeated the Chrome workflow and axe checks above at the Vercel deployment through its live API. Verified the four extraction corrections, a Hinglish exclusion, and the nine findings for the vague website. For a separate fictional sign-off, missing credentials and owner-token approval returned 403, first reply-token approval 200, repeated approval 409, owner revocation 200 and subsequent read 404. The Google verification file and OAuth logo matched the repository bytes. Health reported `aiEnabled: false`. Test links were revoked. The [captioned offline video](workflow.mp4) uses local browser captures, not real client information.

**Historical context only:** the previous report (`git show 0e78fda:BriefReady/docs/submission-report.md`) recorded local checks on 23 December 2026 with fictional data. Those observations predate the changes above and are not a user study.

| Earlier check | Conditions | Previously recorded observation |
|---|---|---|
| Local environment | Node 22.20.0, Chrome 159.0.8154.108, local NLP | Production Next.js build with Hono API, Windows |
| Automated and static checks | `npm test` with disposable PostgreSQL, `tsc --noEmit`, ESLint, `npm run build`, `git diff --check` | The earlier report described passing checks and a legacy ESLint configuration warning. Rerun for the submitted revision. |
| Browser acceptance | Simulated 503 and retry, source highlight, placeholder rejection, edit and reload, checklist, question editing, clipboard, Forms preview, Markdown and PDF downloads, previous version | Passed. Client Markdown matched clipboard after normalizing Windows line endings. The PDF showed the edited summary, page count, completed task and revised prompt without the private expectation. |
| Review link | Isolated client browser, authenticated submission, explicit acceptance and revocation | An initial empty DELETE failed over HTTP. Limiting body parsing to JSON write routes fixed it. Retest: unauthenticated GET 403, authorized DELETE 200, then GET 404. |
| Accessibility and layout | Keyboard focus on results and after Escape; viewport widths 320, 375, 768, 1024, 1150, 1280 and 1440 CSS pixels | No horizontal overflow observed in the tested workspace views. After correcting the demo label and heading order, axe reported no violations in the tested entry, report, client review and mobile editing states. Not a screen reader audit or device study. |
| Optional integrations | Google Forms API test uses mocked calls. Browser preview did not authorize Google. | No fresh direct Google publication or live OpenAI request in this run. |
| User feedback | Consented anonymous observations, changes and retest evidence | Not yet supplied. |

## Limitations and roadmap

1. **Interpretation:** Rules can miss unusual wording, roles, exclusions or corrections. Expand labeled, consented examples and track false confirmations and missed decisions. Manual corrections remain necessary.
2. **Reliability and fit:** Make browser and disposable database checks repeatable in continuous integration. Observe first-time use with consent, improve difficult steps and repeat the same tasks.
3. **Confidential use:** Evaluate authenticated participants, recovery for lost owner keys, monitoring of failed or delayed cleanup and distributed abuse controls before accepting sensitive client data.

**Team completion:** Attach the original plan, evidence for the exact three improvements and verified individual contributions. Keep personal identifiers in the organizer's required private channel.
