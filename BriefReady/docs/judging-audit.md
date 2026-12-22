# BriefReady — judging audit and acceptance plan

[Presentation](presentation.html) · [Demo and rehearsal](demo-runbook.md) · [Feedback sheet](feedback-sheet.html) · [Setup and checks](../README.md#testing) · [Submission report draft](submission-report.md) · [Earlier source for comparison](https://github.com/LAXMI-PANDEY34/briefready/tree/d58110a000d9e041fe06e646829e3e9a347b0de1/BriefReady)

This is a source-based review and a plan for verifying the submitted revision. The cases below describe **expected behavior**, not recorded runs. The original plan, exact three nominated improvements, participant details and consented feedback must come from the team. Do not infer them from the feature list or repository history.

## Historical comparison — 23 December 2026

The earlier audit (`git show 0e78fda:BriefReady/docs/judging-audit.md`) recorded the following comparison. This is background, **not** a run against the current changes or deployment.

The earlier deployed example `Build a modern website quickly` resolved 1 of 7 findings and omitted both page questions. The new local-mode browser run resolved 1 of 9 (11%): website only. “Modern” and “quickly” were unclear, and six decisions were missing. Both page questions were visible among the first five. The lower initial percentage reflects missing decisions now being counted, not a target score.

Previously, entering `TBD` throughout Alignment could raise readiness to 100%. In the retest a placeholder could not be confirmed. Ticking the website task left readiness at 11%. Saving a page count moved it to 22%; entering a private budget expectation and receiving a client reply left it there until explicit acceptance moved it to 33%. Editing a question was reflected in the copied text, Google preview, Markdown and PDF instead of reverting to the generated wording. See the [verification record](submission-report.md#verification-record) for scope and limitations.

## What to show in each round

| Criterion | Round 2 — build | Round 3 — finish |
|---|---|---|
| Core workflow and completeness | Paste a vague request, inspect evidence, edit a decision and copy the checklist and questions without Google. | Reload saved changes, compare client Markdown and PDF, then show how internal material is kept separate. |
| Technical depth and reliability | Explain quote offsets, uncertainty, manual confirmation and linked questions. | Demonstrate conflicting replies, version isolation and revocation; attach repeatable checks for both storage paths and failure recovery. |
| Progress and three commitments | Attach the original plan and exact improvement names; map each to a change or explain a departure. | For each commitment, show a before/after example and evidence from the submitted revision. |
| Usability and fit | Demonstrate keyboard navigation, mobile layout and plain-language status labels. | Attach genuine task observations if available, changes made and retest evidence. Keep technical checks distinct from user feedback. |
| Documentation and handoff | Link source, setup, dependencies, assets and architecture. | Match the release and source revision; complete the report, limits, privacy review, roadmap and official submission forms. |

## Acceptance cases

Use fictional input, a fresh owner profile and a separate private client window. Start in API-local NLP mode with `OPENAI_API_KEY` unset. Check **Help** or `GET /api/health` for the mode. Run the [README checks](../README.md#testing) separately. Keep raw messages, invitation URLs, bearer tokens and personal details out of public evidence.

### 1. From vague input to a usable brief

Use `Build a modern website quickly`. The intended distinction is **website** as the output, **modern** as a preference needing a reference, and **quickly** as a deadline needing clarification. Do not invent a feature set, price or launch date.

| Earlier risk | Action and acceptance condition |
|---|---|
| Missing details treated as commitments | Expand individual items in **Review findings**. Check the explanation against the highlighted source and distinguish unclear wording from missing evidence. Check separate questions for page count, page names, features, launch, content, budget and acceptance. Missing items must not have invented quotes. |
| A private guess resolves a requirement | Put `Not sure` in a note, then a concrete private expectation in Alignment. Neither should confirm a decision or appear in client copy. **Confirm decision** with an agreed value, reopen it and check the original evidence. |
| Generated text cannot be corrected | **Edit brief**: change the summary, correct a requirement, add a field and remove or restore another. Save and reload. Check that edited content is distinguished from evidence and a blank unresolved field remains open. |
| Delivery progress confused with agreement | Edit, add and check off a deliverable. Copy the checklist. No suggested packages, dates, budgets or exclusions should become automatic tasks. Completion alone should not resolve a finding. Change a task's underlying confirmed requirement and check that the previous completion does not transfer to different work. |
| Edits lost between outputs | Edit and move a linked prompt, change choices, remove another prompt and add a standalone question. Compare the visible shortlist with **Show all**, the full editor copy, Forms preview, Markdown and PDF. Confirm the linked decision, then reopen it: its edited prompt should disappear from the draft and return. |
| Internal content sent by default | Compare **Copy brief** with **Export → Client brief**. Look for the edited summary, checklist and open decisions, not the full input, private notes, unaccepted answers or proposals. Edit only the preview and reopen it to verify the project did not change. **Internal report** should include the source message, proposal and risks. |

### 2. Local extraction regressions

Check both wording and position in the original message. These synthetic cases are not an accuracy benchmark. See [extraction tests](../tests/extraction.test.ts) and [brief tests](../tests/brief.test.ts).

| Input | Expected distinction |
|---|---|
| `Build a 5-page website. Actually make that 3 pages.` | The original release confirmed 5-page. Now only `3 pages` should be confirmed; without a clear correction, ask. |
| `We will supply the copy. You will supply the copy.` | The original release treated this as one assignment. Now ask who owns the copy, preserving both quotes. |
| `We need a bilingual website in English and Hindi. It must meet WCAG 2.2 AA and load in under 2 seconds.` | Instead of just website, check separate Languages, Accessibility and Performance findings. A load time is not a launch date. |
| `Build a website. No blog or newsletter. Budget around ₹30,000.` | Instead of confirming the amount, keep `around ₹30,000` open; exclude both features from the checklist. |
| `We need a website with a blog. We will send photos by May 1. Launch by June 15. Budget is ₹40,000.` | Blog requested; May 1 is for content, June 15 is launch, ₹40,000 is budget. |
| `Build a website. Checkout is not needed. Delivery is out of scope.` | Keep the negative phrases in context. Ask about exclusion; neither is a positive task. |
| `We need a website with a contact form. I can provide photos if needed.` | Contact form requested. Photos are conditional; clarify responsibility for photos and copy. |
| `We need a website. Budget ₹50,000, actually ₹30,000. The client wants no login.` | Use the corrected budget with evidence. Do not include login as work. |
| `Budget $3,000 or $5,000. Launch June 1 or June 15.` | Leave alternatives open rather than silently choosing the first values. |
| `Build a 5-page website with a contact form. Use WordPress only. We will provide photos. Done means the form sends email. Launch June 15, 2027. Budget ₹40,000.` | Preserve the stack constraint, form, acceptance, ownership, launch and budget. A count does not name the pages. |
| `Need a logo, brand guide, and three social posts by Friday.` | Distinguish the requested design outputs and deadline from website requirements. |
| Hindi: `पाँच पेज की वेबसाइट चाहिए। पेमेंट नहीं चाहिए।` | Check `पाँच पेज` and the negative context of `पेमेंट नहीं चाहिए`. Do not add payments to the checklist. |
| Hinglish: `Paanch pages ki website chahiye. Login nahi chahiye.` | Check `Paanch pages` and `Login nahi chahiye`. Login is not a requested task. |
| Spanish: `Necesitamos un sitio web de cinco páginas. Sin pagos en línea.` | Check `cinco páginas` and `Sin pagos en línea`. Do not commit to online payments. |

These are [pattern matches](../lib/language.ts), not translation. Expand the findings and compare the explanation and original words, including accents and negation. A missing exclusion is a miss even if no task was added.

### 3. Reviews and versions

1. **Create a snapshot.** Edit the Budget prompt and choices, mark a second linked prompt optional, omit another prompt and add a standalone question. Select **Alignment → Share**. In the client window, verify the edited, finding-linked questions and packages. Omitted and standalone prompts, private expectations and the complete input should be absent. A new link without its `#reply=…` fragment should not grant access.
2. **Compare replies.** Include an optional prompt in the snapshot. Verify a missing required answer blocks submission. Select a different package, answer required questions and submit with the optional answer blank. Refocus the owner window. An incoming reply is not agreement. Accept a specific answer, then change it in **Edit response**. Verify that a conflicting change needs review and inspect the suggested action in **Pre-mortem**.
3. **Distinguish drafts from invitations.** Edit the question draft again. The existing link must retain the wording and choices originally sent. Use **Manage shared links → Disconnect current review**, then share again. Check that the previous link still opens but no longer supplies the current comparison. Saving an edited shared scope should also detach its link.
4. **Check reanalysis.** With saved work and an active link, edit the input. Check that stale export actions are unavailable. Cancel reanalysis, then retry and create a new version. Verify that **Projects** retains the previous source, edits, checklist, form if any and link controls. The fresh version should not inherit replies or owner credentials. Exercise both scope choices when a custom scope exists.
5. **Revoke from the owning version.** Find current and previous links in **Alignment → Manage shared links**. Revoke one, reload its client URL and try to resubmit from a previously opened tab. Both operations should fail; the other review should remain independent. Revoke remaining test links before deleting projects or clearing storage.
6. **Check time and cleanup.** Use [review tests](../tests/review.test.ts) with isolated files and disposable PostgreSQL for the 30-day boundary, legacy records, token separation and concurrent updates. Test both link types. Expiry must block reads and writes even if cleanup is delayed. On the first review-store use and at most hourly thereafter per process, [automated cleanup](../lib/review-store.ts) attempts to remove expired records. Check storage separately from access: expired records should be removed after a successful eligible sweep, live ones retained. No traffic means no scheduled sweep.

### 4. Approval and follow-up scope

Use the [fictional inputs](demo-runbook.md#fictional-inputs). This is separate from choosing a package in Scope simulator.

1. **Check eligibility.** Try **Client sign-off** on the vague request. An open finding should prevent publication; a note or reply alone cannot resolve it. Try the resolved example with and without a deliverable. Inspect the frozen name, summary, confirmed requirements and deliverables. Exclude private notes, task completion state, questions and simulator proposals.
2. **Approve exactly once.** Create a sign-off link, open it in the client window and check the text. Require a name and explicit approval. A second tab must not overwrite the first approval. Refocus the owner project before expiry; compare the receipt’s brief, name and time with the client view. Anyone holding the bearer link can approve first. Neither the supplied name nor the receipt proves identity.
3. **Compare a follow-up.** From the approved example, open **Compare scope** and check `Please add online payments. Make it 6 pages.` Check **Additional work** and **Changed** against the source. A detail left out of a follow-up is not cancelled. **Copy change note** should omit private expectations. Close without creating a version and check the original is intact.
4. **Create a version.** Repeat and select **Create new version**. Check that the original is still in **Projects** with its approval and link. The new version is unapproved; changed findings should appear open with follow-up evidence and explanations. Inspect unaffected decisions, regenerated summary, manual tasks and page names. Compare with the saved previous version. Treat **Not restated** as a prompt to check, not an exclusion.
5. **Test stale approval.** On the original, change a deliverable’s text and check **Earlier sign-off**. The old client link and receipt should still show only the old text. Use **Revoke sign-off link → Confirm revocation**, verify lost access and check that an already saved local receipt remains. A replacement needs fresh approval.

### 5. Imports and workspace recovery

- **Google Forms:** using a disposable account, directly create a form with linked and custom questions. Submit fictional replies. In **Edit questions → Import responses**, authorize and preview a response. Verify that custom and ambiguous matches are skipped. Cancel first; then select a matched answer, check any note replacement warning and import. It should appear as a private note in **Review findings**, not as a decision, Alignment reply or approval. Verify readiness and client copy are unchanged. Apps Script forms require review in Google Forms.
- **Profile → Workspace backup:** use only a disposable workspace. Download JSON, import it in another clean profile, inspect the preview and cancel. Check that malformed input leaves existing work alone. Repeat and confirm replacement; compare projects, templates, profile and link controls. Check the warning when an incoming copy lacks a revocation key. Restoration is not a merge and does not revoke links.
- **Optional Google Drive:** use the same test account for **Push to Drive** and **Pull from Drive**. Check cancellation, explicit replacement and a changed workspace during preview. Do not mistake manual transfer for sync. Protect backups as credentials; revoke test links before removing test copies and Forms.

### 6. Recovery and accessibility

- Simulate an analysis failure locally. Keep the edited draft, avoid exporting stale results and retry. Deny clipboard access and check the manual copy fallback. With storage unavailable, check that the user is warned before relying on saved work or keys.
- Distinguish invalid input, denied access, expired or revoked links, rate limits and unavailable storage. A temporary storage error must not be mistaken for a deleted review. See [API tests](../tests/api.test.ts).
- Navigate from input to findings, checklist, questions and exports with the keyboard. Check initial focus after analysis, Escape, focus return, visible focus and screen reader labels. Repeat at narrow widths and zoom, with long text and reduced motion. Record any inaccessible steps; an automated scan is not certification.
- Treat Google authorization, direct publication, response import, Drive backup, Apps Script and supplemental extraction as separate opt-in checks. A mocked response or preview is not proof of an external integration.

## Evidence to collect before submission

For historical context, compare changes to [scope editing](https://github.com/LAXMI-PANDEY34/briefready/commit/6f044c0), the [focused input](https://github.com/LAXMI-PANDEY34/briefready/commit/ad2b08b), [editor placement](https://github.com/LAXMI-PANDEY34/briefready/commit/053126e) and [policy pages](https://github.com/LAXMI-PANDEY34/briefready/commit/f5f06c2). These references do not establish the original promises or the final release revision.

- [ ] Confirm the [repository](https://github.com/LAXMI-PANDEY34/briefready) and [deployment URL](https://briefready-eight-flame.vercel.app/) signed out. Record the exact revision, date, environment, modes, check results, skipped paths and outstanding issues in the [report](submission-report.md#verification-record).
- [ ] Attach the original plan. Use the same submitted wording in both rounds; provide a demo or artifact for each item.
- [ ] Review the [architecture](../README.md#how-it-works), [dependencies](../package.json), [lockfile](../package-lock.json), assets, optional providers and [privacy boundaries](../README.md#privacy-and-demo-boundaries). Identify any external work not represented in the repository.
- [ ] Confirm each participant's actual contributions and evidence with them. Submit personal identifiers and required participant information through the organizer's private channel only.
- [ ] Rehearse with synthetic content on the judging network. Keep a local fallback and redact review URLs from recordings. Do not depend on OAuth for the core demo.

| Exact original wording | Baseline and intended change | Evidence at submitted revision | Remaining work or reason for change |
|---|---|---|---|
| Plan milestones | | | |
| Improvement 1 | | | |
| Improvement 2 | | | |
| Improvement 3 | | | |

**Optional user research protocol:** With consent, ask freelancers or small-team members to interpret the example, locate evidence, correct a requirement and prepare a client-facing brief and questions without coaching. Do not send anything to a client. Use the [blank sheet](feedback-sheet.html) and [observation protocol](demo-runbook.md#collecting-feedback) to record assistance, misunderstandings and time. Retest changed steps. Report only observed outcomes with their denominator and consented, anonymized feedback. If no observations are available, say so.
