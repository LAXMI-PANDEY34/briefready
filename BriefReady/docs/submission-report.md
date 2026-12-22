# BriefReady — from a client message to a reviewable scope

**Submission draft** · [Setup and deployment](../README.md) · [Judging checklist and acceptance cases](judging-audit.md) · [Repository](https://github.com/LAXMI-PANDEY34/briefready) · [Deployment URL to verify](https://briefready-eight-flame.vercel.app/)

## Problem, users and intended impact

Freelancers and small service teams receive chat messages that mix commitments, preferences and unanswered questions. “Build a modern website quickly” asks for a website, but does not specify a visual reference, launch date or feature list. Treating those gaps as promises can lead to a misleading quote.

BriefReady puts the source words next to editable decisions. It separates what to deliver, what still needs an answer and what the team proposes. The intended benefit is fewer unsupported commitments before quoting. To evaluate that goal, compare missed decisions, unsupported assumptions and time to prepare follow-ups on comparable fictional briefs with and without the tool.

## Demonstration

1. **Inspect the evidence.** Analyze `Build a modern website quickly`. Open Visual style and Timeline to inspect “modern” and “quickly.” Ask which pages are needed rather than assuming a package.
2. **Prepare the brief.** Edit the summary, add a requirement and save. Show the difference between a private note and **Confirm decision**. Check off a deliverable to demonstrate that finishing work and reaching agreement are separate actions.
3. **Ask the client.** Edit a finding-linked question, reorder the list and copy the visible priorities or the full draft. Compare **Copy brief**, the checklist, Markdown and PDF. The separate internal report includes the raw message, proposal, available client feedback and risks. No Google account is required for this workflow.
4. **Compare proposals.** Customize a package in **Scope simulator**, enter a private expectation in **Alignment** and share a review using fictional data. In a separate browser, choose a different package and reply. Compare the response, inspect a risk and preventive action in **Pre-mortem**, and explicitly accept only agreed answers.
5. **Revise safely.** Edit the draft questions and contrast them with the fixed review. Disconnect and reshare to issue updated questions. Reanalyze a changed message with saved work, then return to the previous project to manage its current and detached links. Revoke demo links before deleting local projects.

These are demonstration steps, not substitutes for the team's original commitments. Complete the [plan and improvement mapping](judging-audit.md#evidence-to-collect-before-submission) using the exact submitted wording.

## Architecture and trade-offs

| Layer | Design and rationale |
|---|---|
| Workspace | Next.js 15, React 19, TypeScript and Tailwind CSS on Vercel. [Workspace](../components/Workspace.tsx) keeps projects in browser local storage, not a synchronized account. [Versioning](../lib/workspace.ts) preserves manual work and review credentials with the prior message when creating a new version. Legacy guesses migrate to private fields rather than accepted decisions. |
| Analysis | [Next.js rewrites](../next.config.ts) forward same-origin calls to a separate [Node.js 22/Hono API](../backend/app.ts) on Render. `POST /api/analyze` accepts 3–3,000 trimmed characters. [Local extraction](../lib/analyze.ts) uses English-focused rules, source offsets and chrono-node dates. A bundled Naive Bayes classifier suggests a prototype family, not evidence of agreement. |
| Optional model | With a server key, the API sends the message and first-pass findings to OpenAI Chat Completions. Structured validation and exact quote checks constrain additions; provider failure falls back to local results. An exact quote may still be misinterpreted. `GET /api/health` indicates configuration, not extraction quality or database health. |
| Decisions and outputs | [Decision logic](../lib/model.ts) separates original evidence, private expectations, notes, replies and accepted decisions. [Report logic](../lib/report.ts) derives a prioritized draft from open findings and preserves edits and omissions. [Brief and checklist](../lib/brief.ts) and [PDF](../lib/pdf.ts) use the same project data in the browser. Readiness tracks resolved listed decisions, not approval, coverage or delivery progress. |
| Review service | [Review routes](../backend/review/route.ts) validate snapshots and replies. [Storage](../lib/review-store.ts) uses PostgreSQL via `pg` on Render or files for single-process development. A snapshot fixes the name, preview, packages, estimates and edited questions linked to findings, including choices and required flags. The latest reply replaces the earlier one. Standalone questions stay in the general draft, not the comparison. |
| Optional Google Forms | Google Identity Services requests `drive.file` for direct creation after preview and approval. The browser sends approved form content to Google and keeps the temporary token in memory. A user-run Apps Script is an alternative. Forms responses stay with Google; draft changes do not update a published form. |

See the [dependency manifest](../package.json), [lockfile](../package-lock.json) and [asset notes](../README.md#how-it-works). Prototype actions are simulated; package prices and delivery windows are proposals, not contracts.

## Privacy, security and accessibility

- Use redacted examples. Analysis sends text to the API even without an external model. Sharing creates a separate server copy, not a copy of the entire project. The complete chat, private notes and expectations are excluded from that snapshot, but names, scope text, estimates and prompts can still disclose information. Check source excerpts and manual additions before distributing any output.
- A new invitation contains a reply token in its URL fragment. Anyone with the full URL can read the snapshot and replace the latest reply. The owner's browser holds a separate token to read and revoke. The API checks bearer tokens against stored hashes. These permissions do not identify the respondent. JSON validation, body limits and per-process rate limits supplement access checks.
- Disconnecting removes the live comparison, not access to the old snapshot. New links expire 30 days after creation, not after the last reply. Expiry blocks access without purging stored data. Revoke current and detached links from their owning version to delete live server copies. Deleting a project or clearing browser storage can lose the owner key without revoking the link. Older links without owner keys require operator removal. Google Forms and downloaded copies are managed separately.
- Check status labels without color, keyboard focus and return, zoom, reduced motion and screen reader output using the [acceptance plan](judging-audit.md#acceptance-cases). Review the public [privacy policy](../app/privacy/page.tsx) and [terms](../app/terms/page.tsx) against the deployment.

## Verification record

Local release checks on 23 December 2026, using fictional data. See the [testing instructions](../README.md#testing) to repeat the checks. These are engineering observations, not results from a user study.

| Evidence to attach | Details to record | Verified result or artifact |
|---|---|---|
| Local environment | Node 22.20.0, Chrome 159.0.8154.108, local NLP | Production Next.js build with Hono API, Windows |
| Automated and static checks | `npm test` with a disposable PostgreSQL 17.12 instance, `tsc --noEmit`, ESLint, `npm run build`, `git diff --check` | 44 tests passed, none skipped. Includes migration, authorization, reply, expiry and revocation on both storage paths. Type checking, lint and build passed. ESLint reported a legacy configuration deprecation warning. |
| Browser acceptance | Simulated 503 and retry, source highlight, placeholder rejection, edit and reload, checklist, question editing, clipboard, Forms preview, Markdown and PDF downloads, previous version | Passed. Client Markdown matched clipboard after normalizing Windows line endings. The PDF showed the edited summary, page count, completed task and revised prompt without the private expectation. |
| Review link | Isolated client browser, authenticated submission, explicit acceptance and revocation | An initial empty DELETE failed over HTTP. Limiting body parsing to JSON write routes fixed it. Retest: unauthenticated GET 403, authorized DELETE 200, then GET 404. |
| Accessibility and layout | Keyboard focus on results and after Escape; viewport widths 320, 375, 768, 1024, 1150, 1280 and 1440 CSS pixels | No horizontal overflow observed in the tested workspace views. After correcting the demo label and heading order, axe reported no violations in the tested entry, report, client review and mobile editing states. Not a screen reader audit or device study. |
| Optional integrations | Google Forms API test uses mocked calls. Browser preview did not authorize Google. | No fresh direct Google publication or live OpenAI request in this run. |
| User feedback | Consented anonymous observations, changes and retest evidence | Not yet supplied. |

## Limitations and roadmap

1. **Interpretation:** Rules can miss unusual wording, roles, exclusions or corrections. Expand labeled, consented examples and track false confirmations and missed decisions. Manual corrections remain necessary.
2. **Reliability and fit:** Make browser and disposable database checks repeatable in continuous integration. Observe first-time use with consent, improve difficult steps and repeat the same tasks.
3. **Confidential use:** Evaluate authenticated participants, recovery for lost owner keys, automatic record deletion, distributed abuse controls and operational monitoring before accepting sensitive client data.

**Team completion:** Attach the original plan, evidence for the exact three improvements and verified individual contributions. Keep personal identifiers in the organizer's required private channel.
