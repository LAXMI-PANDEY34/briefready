# BriefReady — judging audit and acceptance plan

[Setup and checks](../README.md#testing) · [Submission report draft](submission-report.md) · [Earlier source for comparison](https://github.com/LAXMI-PANDEY34/briefready/tree/d58110a000d9e041fe06e646829e3e9a347b0de1/BriefReady)

This is a source-based review and a plan for verifying the submitted revision. The cases below describe **expected behavior**, not recorded runs. The original plan, exact three nominated improvements, participant details and consented feedback must come from the team. Do not infer them from the feature list or repository history.

## Before and after — 23 December 2026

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
| Missing details treated as commitments | Open **Review findings**. Verify exact source highlights and separate questions for page count, page names, features, launch, content, budget and acceptance. Missing items must not have invented quotes. |
| A private guess resolves a requirement | Put `Not sure` in a note, then a concrete private expectation in Alignment. Neither should confirm a decision or appear in client copy. **Confirm decision** with an agreed value, reopen it and check the original evidence. |
| Generated text cannot be corrected | **Edit brief**: change the summary, correct a requirement, add a field and remove or restore another. Save and reload. Check that edited content is distinguished from evidence and a blank unresolved field remains open. |
| Delivery progress confused with agreement | Edit, add and check off a deliverable. Copy the checklist. No suggested packages, dates, budgets or exclusions should become automatic tasks. Completion alone should not resolve a finding. Change a task's underlying confirmed requirement and check that the previous completion does not transfer to different work. |
| Edits lost between outputs | Edit and move a linked prompt, change choices, remove another prompt and add a standalone question. Compare the visible shortlist with **Show all**, the full editor copy, Forms preview, Markdown and PDF. Confirm the linked decision, then reopen it: its edited prompt should disappear from the draft and return. |
| Internal content sent by default | Compare **Copy brief** with **Export → Client brief**. Look for the edited summary, checklist and open decisions, not the full input, private notes, unaccepted answers or proposals. Edit only the preview and reopen it to verify the project did not change. **Internal report** should include the source message, proposal and risks. |

### 2. Local extraction regressions

Check both wording and position in the original message. These synthetic cases are not an accuracy benchmark. See [extraction tests](../tests/extraction.test.ts) and [brief tests](../tests/brief.test.ts).

| Input | Expected distinction |
|---|---|
| `We need a website with a blog. We will send photos by May 1. Launch by June 15. Budget is ₹40,000.` | Blog requested; May 1 is for content, June 15 is launch, ₹40,000 is budget. |
| `Build a website. Checkout is not needed. Delivery is out of scope.` | Keep the negative phrases in context. Ask about exclusion; neither is a positive task. |
| `We need a website with a contact form. I can provide photos if needed.` | Contact form requested. Photos are conditional; clarify responsibility for photos and copy. |
| `We need a website. Budget ₹50,000, actually ₹30,000. The client wants no login.` | Use the corrected budget with evidence. Do not include login as work. |
| `Budget $3,000 or $5,000. Launch June 1 or June 15.` | Leave alternatives open rather than silently choosing the first values. |
| `Build a 5-page website with a contact form. Use WordPress only. We will provide photos. Done means the form sends email. Launch June 15, 2027. Budget ₹40,000.` | Preserve the stack constraint, form, acceptance, ownership, launch and budget. A count does not name the pages. |
| `Need a logo, brand guide, and three social posts by Friday.` | Distinguish the requested design outputs and deadline from website requirements. |

### 3. Reviews and versions

1. **Create a snapshot.** Edit the Budget prompt and choices, mark a second linked prompt optional, omit another prompt and add a standalone question. Select **Alignment → Share**. In the client window, verify the edited, finding-linked questions and packages. Omitted and standalone prompts, private expectations and the complete input should be absent. A new link without its `#reply=…` fragment should not grant access.
2. **Compare replies.** Include an optional prompt in the snapshot. Verify a missing required answer blocks submission. Select a different package, answer required questions and submit with the optional answer blank. Refocus the owner window. An incoming reply is not agreement. Accept a specific answer, then change it in **Edit response**. Verify that a conflicting change needs review and inspect the suggested action in **Pre-mortem**.
3. **Distinguish drafts from invitations.** Edit the question draft again. The existing link must retain the wording and choices originally sent. Use **Manage shared links → Disconnect current review**, then share again. Check that the previous link still opens but no longer supplies the current comparison. Saving an edited shared scope should also detach its link.
4. **Check reanalysis.** With saved work and an active link, edit the input. Check that stale export actions are unavailable. Cancel reanalysis, then retry and create a new version. Verify that **Projects → (previous)** retains the old source, edits, checklist, form if any and link controls. The fresh version should not inherit replies or owner credentials. Exercise both scope choices when a custom scope exists.
5. **Revoke from the owning version.** Find current and previous links in **Alignment → Manage shared links**. Revoke one, reload its client URL and try to resubmit from a previously opened tab. Both operations should fail; the other review should remain independent. Revoke remaining test links before deleting projects or clearing storage.
6. **Check time and permissions.** Use [review tests](../tests/review.test.ts) for the simulated 30-day boundary, legacy records, token separation and concurrent reply/revocation. Repeat with disposable PostgreSQL. Expiry denies access, not physical retention; revocation deletes a live server copy.

### 4. Recovery and accessibility

- Simulate an analysis failure locally. Keep the edited draft, avoid exporting stale results and retry. Deny clipboard access and check the manual copy fallback. With storage unavailable, check that the user is warned before relying on saved work or keys.
- Distinguish invalid input, denied access, expired or revoked links, rate limits and unavailable storage. A temporary storage error must not be mistaken for a deleted review. See [API tests](../tests/api.test.ts).
- Navigate from input to findings, checklist, questions and exports with the keyboard. Check initial focus after analysis, Escape, focus return, visible focus and screen reader labels. Repeat at narrow widths and zoom, with long text and reduced motion. Record any inaccessible steps; an automated scan is not certification.
- Treat Google authorization, direct publication, Apps Script and supplemental extraction as separate opt-in checks. A mocked response or preview is not proof of an external integration.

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

**Optional user research protocol:** With consent, ask freelancers or small-team members to interpret the example, locate evidence, correct a requirement and send a client-facing brief and questions without coaching. Note the device, task, assistance, misunderstandings and time. Retest changed steps. Report only observed outcomes with their denominator and consented, anonymized feedback. If no observations are available, say so.
