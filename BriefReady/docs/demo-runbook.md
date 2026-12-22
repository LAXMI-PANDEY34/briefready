# BriefReady · Demo & rehearsal

[Open the eight-slide deck](presentation.html) · [Blank feedback sheet](feedback-sheet.html) · [Judging audit](judging-audit.md) · [Submission report](submission-report.md)

**The point to demonstrate:** a freelancer can turn a vague request into a client brief without turning a guess into a promise. Use the same fictional project from the opening question through the handoff.

Download [workflow.mp4](workflow.mp4) before judging for a 72-second offline fallback. This silent, captioned walkthrough uses 18 stills from the browser with fictional data. Pause at 00:48 for the client approval step and 00:56 for the follow-up comparison. It illustrates the workflow, not actual user feedback or a timed study.

## At the lectern

Open `presentation.html` directly in a browser, not a repository preview. The deck needs no network, server or account. **The app does need its API**, even in local NLP mode. Use a working instance prepared per the [README](../README.md#run).

- **← / →**, **Page Up / Down** or **Shift+Space / Space**: previous / next. **1–8**: jump. **Home / End**: first / last. **F**: fullscreen where supported; **Esc** exits fullscreen. Tab to the controls or use the slide picker on touchscreens. Use arrows when a button has focus; Space activates the button.
- **Print** or **Ctrl/Cmd+P** prints *all* slides. For a PDF backup, use the default slide size (16:9), no browser headers or footers, backgrounds on. Check for eight pages and no clipping in the preview. Without JavaScript, scroll through the slides.
- **Quick route (~90 seconds):** slide 1 → analyze → inspect “quickly” → edit one linked question → show the client preview → slide 8. If the app is unavailable, use slides 1–4 and 8 and describe them as illustrations.

## Before projection

- [ ] Record the app revision, date, browser, environment and **Help** analysis mode below. Check the judging network and prepare a working local fallback. Warm up the API with a separate fictional project, then start **New project**. No OAuth, external model or real client data is needed.
- [ ] Open the deck at **1**, the owner workspace and a separate private client window. Use a clean owner browser profile with storage enabled. Hide notifications, history suggestions, clipboard previews, unrelated tabs and real projects. Verify the projector crop and text size.
- [ ] Rehearse sharing off-screen. **Never project, record or paste a complete review or sign-off URL into evidence.** Pause projection before creating or opening a link. Show the client page only with the address bar and any link controls hidden. Otherwise narrate slides 4 and 6.
- [ ] Prepare the resolved example below in a separate project. Check the actual build before promising a live demonstration. The deck does not establish Round 1 commitments. Obtain original wording, participant contributions and artifact references from the team for the [judging map](judging-audit.md#evidence-to-collect-before-submission).

### Fictional inputs

| Use | Exact text |
|---|---|
| Original message | `Build a modern website quickly` |
| Private expectation, not an agreement | `₹40,000` |
| New fact supplied **only in role-play** | `5 pages` |
| Edited question linked to page names | `Which five pages should be live at launch?` |
| Resolved example for sign-off (a separate, later brief) | `Build a 5-page website: Home, About, Services, Gallery and Contact. Include a contact form. We will supply copy and photos. Launch June 15, 2027. Budget ₹40,000. Done means the form sends email.` |
| Follow-up to paste in **Compare scope** | `Please add online payments. Make it 6 pages.` |

The resolved example supplies new fictional facts, including the budget. They are **not** inferred from the first message or the private expectation.

## Suggested four-minute route

These are **time targets and expected behavior**, not a record of a successful run. Skip an optional step rather than filling in invented answers. The live demo replaces slides 2–4 when it works.

| Clock | Show | Say / look for |
|---|---|---|
| 0:00–0:20 | **1** · Ask, then pause. | “What would you quote for this website? We don’t know the pages, the deadline or what ‘modern’ looks like.” |
| 0:20–0:50 | **App** · Paste the original message → **Analyze brief → Review findings**. Expand Visual style and Timeline. | “Here are the actual words. ‘Quickly’ isn’t a date.” Trace the highlight and read the explanation. Find the two separate page questions. If the parser misses something, show the correction instead of claiming it found it. |
| 0:50–1:25 | **App** · Check the website task, note readiness, then uncheck it. Enter the private budget expectation in **Alignment**. In **Edit brief**, save the page count as five; leave names open. | “Finishing a task and making a private estimate don’t resolve a decision. Now suppose the client has told us five pages.” Point out the remaining unknown names. Don’t attribute that count to the source. |
| 1:25–1:55 | **App** · **Edit questions** → revise the linked page-names prompt, move it up, close the editor. **Export → Client brief**. | “This is what I’d send.” Find the revised question and saved page count, not the private budget. Preview edits affect that export only. Mention the internal report is separate. |
| 1:55–2:35 | **App or 4** · Show **Scope simulator**. In **Alignment → Share**, send a snapshot off-screen. In the client window choose a different package, answer the required questions as a fictional client and submit. Refocus the owner view. | “Packages are proposals. A reply can differ from my expectation. I review the difference before accepting an answer.” Show one mismatch or risk in **Pre-mortem**. If time is tight, use a separate prepared example and label it as such. |
| 2:35–3:00 | **5** · Follow the browser, API and review store. | “Local extraction still sends text to our API. The server stores a separate shared review. Possession of a link does not prove identity.” |
| 3:00–3:25 | **6** · Switch to the resolved example. Show the frozen brief, not a live link. | “Now imagine we’ve agreed on the details. Client sign-off records explicit approval of this text. Anyone with the bearer link can approve; the name isn’t verified.” |
| 3:25–3:45 | **7** · **Compare scope** with the follow-up. | “Payments are additional work. The page count changed. What’s the sixth page? The new version needs fresh approval.” |
| 3:45–4:00 | **8** · Return to the opening request. | “Which pages need to be live, and by what date?” State the goal: fewer unsupported commitments. Invite questions. |

### Extras for Q&A, only after a successful rehearsal on this build

- **Client sign-off:** first show why the original request isn’t ready. Switch to the resolved example. Check all listed decisions and at least one deliverable, then inspect the exact text. Off-screen, choose **Create sign-off link**. In the private window read the frozen copy, use `Demo Reviewer`, tick the explicit approval box and choose **Approve final brief**. Refocus the owning project and check **Copy receipt** before revoking. This is a one-time approval by a bearer link holder, not identity verification or a contract.
- **Compare scope:** on the resolved project paste the follow-up → **Check changes**. Inspect payments and the new count → **Copy change note** → **Create new version**. Show the changed findings still open and no inherited approval. Compare with the saved previous version and find the original approval in **Projects**. The original five page names don’t tell us what the sixth page should be. Separately, **Scope simulator** compares package options, not versions.
- **Pattern extraction:** try `पाँच पेज की वेबसाइट चाहिए। पेमेंट नहीं चाहिए।`, `Paanch pages ki website chahiye. Login nahi chahiye.` and `Necesitamos un sitio web de cinco páginas. Sin pagos en línea.` separately. Find the original count and exclusion (payments, login, payments respectively). Report misses. This is not translation or a language benchmark.
- **Optional integrations:** with a disposable directly created Google Form and fictional responses, use **Import responses**. Select one matched answer and import it as a private note. Check readiness hasn’t changed. Under **Profile → Workspace backup**, show **Download JSON** or, if configured, **Use Google Drive**. Don’t open a backup on screen: it includes link keys. Preview and cancel any restore; it replaces the workspace rather than merging.

### Recovery & closeout

| If… | Do this |
|---|---|
| Analysis stalls or fails | Keep the draft. Retry once if practical, then switch to **2–3**. Clearly say these are examples, not live output. Never export stale results. |
| Clipboard / PDF fails | Show the client preview, select text manually if needed, and log the failure. Don’t substitute the internal report. |
| Sharing fails or no reply arrives | Check required answers, the active project and focus. Don’t wait on stage: use **4**. Never put credentials on screen to debug. |
| Build differs from slide 6 or 7 | Describe only the visible behavior. Cite the dated [verification record](submission-report.md#verification-record) separately. Do not reuse old test counts as release evidence. |

**Afterward, off-screen:** In each owning version, use **Alignment → Manage shared links → Revoke link → Confirm revocation** for every current and detached Alignment link. Open the sign-off status separately and use **Revoke sign-off link → Confirm revocation**. Check that reloading each client view fails. If cleanup fails, retain the owner profile for recovery. Only then clear demo data, clipboard, copied files and any test Forms or Drive backups. Revocation does not recall copies or erase saved receipts.

## Rehearsal record · one row per attempt

Record actuals privately. No raw chats, invitation URLs, tokens or identifying details. An unattempted path is **not run**, not passed. Technical checks belong here, never on a participant feedback tally.

| Date / revision / environment | Browser / mode / route | Actual time | Observed result, skips or blocker | Fix / retest evidence | Links revoked? |
|---|---|---|---|---|---|
| | | | | | |
| | | | | | |

## Collecting feedback

Use one fresh [feedback sheet](feedback-sheet.html) per consenting session, **not** during a coached pitch. Print blank or fill it locally and print to a private PDF. Keep completed sheets out of the repository. Explain the purpose, use, deletion date and right to stop first. Skip the session if consent is unclear. No recording or contact information is needed.

1. Give a first-time participant the original fictional message in a clean workspace, not the walkthrough. Read the task prompts in order without pointing to controls. Start each timer on the prompt and stop at completion or when the participant stops. Log any hint verbatim as assistance, not independent success.
2. Check for observable outcomes: distinguishes an output from unclear timing and finds its source; saves the new page count while leaving names open; prepares a matching question and a client-facing brief with no private guess. Do not actually send anything. Ask what they expected before explaining the UI.
3. Log observations separately from interpretation. For a changed step, retest the same task on the revised build; note whether the participant has prior experience. Report counts with attempted denominators, assisted attempts, skips, conditions and limitations. Use only permitted anonymized material. If no observations are available, say so.
4. To assess intended impact later, compare **different but comparable** fictional tasks with and without the tool. Alternate the order across participants. Define required decisions in advance. Count omitted decisions and unsupported commitments separately and record preparation time. Do not infer time saved from the demo or a single run.
