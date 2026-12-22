# BriefReady

Turn a client message into an editable project brief, a deliverables checklist and questions to resolve before quoting. Inspect the original wording, record agreed decisions and copy the result without a Google account. Optional scope previews and shared reviews let a client compare proposals and reply.

[Presentation](docs/presentation.html) · [72-second captioned workflow video](docs/workflow.mp4) · [Demo & rehearsal](docs/demo-runbook.md) · [Feedback sheet](docs/feedback-sheet.html)

[Judging checklist and acceptance cases](docs/judging-audit.md) · [Submission report draft](docs/submission-report.md) · [Deployment](#deploy-to-vercel--render)

Use **Node.js 22**. This TypeScript repository contains both the Next.js 15 frontend (Vercel) and a standalone Hono API (Render, with PostgreSQL).

## Run

```sh
cd BriefReady
npm ci
npm run dev
```

`npm run dev` starts the web UI at http://localhost:3000 and the API at http://127.0.0.1:4000. No credentials are needed. Leave `BACKEND_URL` and `DATABASE_URL` unset for local development with a single API process and file-backed reviews in `.data/`.

**Local NLP runs on the API, not in the browser.** Analyze sends the message to that server. For optional supplemental extraction, copy `.env.example` to `.env.local`, add `OPENAI_API_KEY`, optionally change `OPENAI_MODEL`, and restart. This sends the text and initial findings to OpenAI. Keep the key server-side. Use **Help** to check the analysis mode and use fictional or redacted data.

## From message to client brief

1. Paste `Build a modern website quickly` in **Client brief** and select **Analyze brief**. You can also attach a `.txt` or `.md` file. Under **Review findings**, inspect “modern” and “quickly” in context. Ask for specific design references and a deadline rather than guessing.
2. Use **Edit brief** to save a project name and summary, add or remove requirements, or correct a decision. Saving a concrete field value confirms it manually; leave unknowns blank. Source quotes stay intact. In **Review findings**, a review note stays private until you **Confirm decision**. Use **Reopen** to put a decision back in question.
3. Check **Deliverables checklist**. It derives tasks from resolved outputs, not budgets, dates or suggested packages. Add only agreed work. You can edit, remove, check off and **Copy checklist** independently of requirement status.
4. Under **Client questions**, review the first five prioritized prompts or expand the list. **Copy questions** on the report copies the visible set. **Edit questions** lets you revise wording, choices, priority, order and required flags, add or omit questions, and copy the full list as text, WhatsApp or email. Copying does not send anything.
5. **Copy brief** uses the saved summary, confirmed requirements, checklist, open decisions marked “To be confirmed” and current questions. Review any quoted text, manual additions and choices before sharing.

Readiness is the share of listed decisions resolved by evidence or explicit confirmation. Private expectations, notes, incoming replies and completed tasks do not by themselves confirm a decision. Conflicts need review. Readiness is not approval or a guarantee that every requirement was found.

### Versions and exports

- **Projects** stores work in this browser profile and origin. The logo or **New project** starts a blank editor. After editing the source message, analyze again before exporting. When the version prompt appears, the existing analysis, edits, checklist, form and review links stay in **Projects** marked as a previous version without changing the title. The new version starts with fresh findings, decisions and questions. You can keep a customized scope or regenerate it. Reanalysis is not revocation.
- **Compare scope** in the report analyzes a later message or compares saved findings and deliverables. Review the before/after values, copy a change note or create a new version (3,000 combined characters, 50 findings). Follow-up proposals stay unclear until confirmed. Silence is not cancellation. Edited summaries, old links and published forms remain in the earlier project; review manual tasks and copied question wording before sharing.
- **Client sign-off** requires a resolved brief and agreed deliverables. Preview and share a separate fixed copy. Open the project before the 30-day expiry to sync the approval. Copy a receipt, or revoke to remove the server record and keep an already synced receipt locally. Edits to the signed content are distinguished from delivery progress. Names are self-reported, not verified signatures or contracts.
- **Profile → Workspace backup** supports trusted local JSON and, with a configured Google client and Drive API, explicit push/pull to a private Drive file. Use the same account on each device. Confirm the preview before replacing a workspace or backup. No merging or live sync; avoid simultaneous pushes. Backups include private notes, original messages, receipts and link keys in plain text. Protect them and keep a separate copy.
- **Export → Client brief** opens an editable preview for copying or downloading Markdown. Preview edits affect that export only; use **Edit brief** for persistent changes. **Internal report** adds the original message, proposed scope, feedback if available and pre-mortem. Do not forward it as the client brief.
- **Download PDF** generates a report in the browser with the summary, readiness, evidence, checklist and current questions, not the complete chat or a proposed package section. Roboto fonts are bundled under `public/Roboto-LICENSE.txt`. Lines containing Devanagari use browser-shaped Noto Sans Devanagari and are embedded as images; use Markdown for selectable text.

## Optional Google Forms

**Create Google Form** uses the question draft. Check the title, prompts, options and required settings, select **Preview Google Form**, then explicitly confirm. No Google setup is needed to edit or copy questions.

### Two ways to create a real Google Form

- **No Cloud setup**: after preview, select **Confirm & prepare script**. Copy the script into a new [Apps Script](https://script.new) project, save, run `createBriefReadyForm` once and approve Google's permissions. The log prints the Google Form edit URL and respondent link. Running it again makes a separate form.
- **Direct creation**: enable the Google Forms API in a Google Cloud project, configure OAuth consent (add test users if in testing), and create a **Web application** OAuth client with the exact JavaScript origin, e.g. `http://localhost:3000` for development and the deployed HTTPS origin for production. Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local` before starting or rebuilding. This is a public client ID, not a secret. The browser uses Google Identity Services and the `drive.file` scope. Only after **Confirm & create Google Form** and authorization does it create an unpublished form, add the approved questions, and publish it in the authorizing user's Drive. The token stays in memory. If the popup is blocked, allow popups or use Apps Script.

Check responder access in Google Forms before sharing. For a directly created form, use **Manage Google Form** to authorize response retrieval with `drive.file`. Preview a submission and select mapped open answers to save as private review notes. Check wording and confirm separately. Changed questions or Apps Script forms may require manual review. The separate BriefReady Alignment link still supports in-app replies. Editing a draft doesn't modify an already published Google Form.

### Public Google OAuth branding

The homepage links to `/privacy` and `/terms` in both the sidebar and mobile menu. The form preview links to `/privacy#google-forms`. These public pages render without JavaScript, a Google login or the API. Before publishing, review the text and contact options against your deployment, and keep them updated when data handling changes. On Google Auth Platform → Branding, use the production HTTPS homepage URL and the full URLs to `/privacy` and `/terms`. Verify domain ownership in Search Console if requested. Set the External audience to production and follow Google's verification prompts, then test with an account outside the tester list.

## Optional scope demo

1. Open **Templates → Bakery Website**. Select **Review findings**, expand a requirement, and inspect the highlighted quote. Alternatively, paste your own brief. New workspaces start empty. **Templates → New template** saves a copy of any draft locally for reuse. Use the pencil to edit a saved template without changing projects created from it.
2. In **Scope simulator → Edit scope**, customize the three packages, their features, currency, prices and durations. The currency follows recognized budget units when available; changing it does not convert values. Estimates stay unset until you enter them. The **Preview** tab changes the sample layout, brand, headline, about and contact text and items. Choose a demo interaction for each package, independently of its feature list. **View scope** compares the actual proposals. Reanalyzing an edited brief lets you keep your customized scope or generate new suggestions.
3. In **Alignment**, set private expectations. **Share** creates a snapshot of the project name, preview, packages, estimates and edited questions tied to open findings. It preserves the prompts, choices and required flags. Clients can skip optional questions. Standalone custom questions belong to the question list and Forms, not Alignment.
4. Open **Client view** or copy the **full** link to a private window. Choose another package, answer and submit. Refocus the workspace. It checks the active project's linked reply on focus and every 12 seconds. Compare differences, inspect risks in **Pre-mortem** and use **Accept client answer** only for agreed decisions.

## Managing review links

A review is a snapshot, not a live document. Editing the question draft does not rewrite a sent review. The workspace compares replies against the questions sent, not a later draft. Use **Alignment → Manage shared links** in the project version that created the link.

| Action | Effect |
|---|---|
| **Disconnect current review** or save a changed shared scope | Detach the old snapshot and stop syncing its feedback. The old URL still works. Share again to send a fresh snapshot. |
| **Revoke link → Confirm revocation** on a current or previous review | Delete that unexpired review and its reply from the server using the owner's browser. Other links, accepted decisions and Google Forms are independent. |
| Wait 30 days from creation | Access expires, including replies. Editing a reply does not extend the deadline. Expiry blocks access immediately. Review storage attempts cleanup on first use and at most hourly on subsequent requests. No requests means no purge until the service is used again. |
| Delete the project or clear site data | Lose local edits and owner credentials, **not** the server copy. Revoke unwanted links in each version first. |

## How it works

- `app/page.tsx` and `components/Workspace.tsx` — browser UI, local storage, project versions and review synchronization. Older workspace answers that may contain private guesses are treated as private notes and expectations; review them before confirming.
- `lib/model.ts`, `lib/report.ts`, `lib/brief.ts` and `lib/pdf.ts` — resolve findings separately from task completion, derive the current question draft and render client Markdown, internal Markdown and PDF. Resolving a finding hides its linked prompt from the current draft; reopening can restore its edited wording.
- `backend/analyze/route.ts` and `lib/analyze.ts` — local multinomial Naive Bayes intent classifier trained on a small bundled vocabulary, regex requirements and `chrono-node` date extraction. An optional API call extracts additional findings. Zod validates structured data; non-missing quotes must exist verbatim in the input. Exact matches validate the text, not its meaning. The local analyzer includes English, Hindi, Hinglish and Spanish patterns (`lib/language.ts`) for common requests. It preserves original offsets and does not translate. It can miss or misclassify details; review each explanation before use.
- `lib/model.ts` — reusable scope definitions and risk rules. Nine template families power the prototypes. No arbitrary code is generated or run. Prototype actions are simulated, with no real orders, invites, or payments. Demo photography is sourced from Unsplash and served locally. The bakery hero combines [croissants](https://images.unsplash.com/photo-1623334044303-241021148842) and [crumbs](https://images.unsplash.com/photo-1597733153203-a54d0fbc47de).
- `backend/app.ts` and `backend/rate-limit.ts` — API routing, JSON and body limits, no-store responses and per-process request limits. On `429`, wait for `Retry-After`. These counters are not shared across instances.
- `backend/review/route.ts`, `lib/review-store.ts` and `app/review/[id]/page.tsx` — `POST /api/review` validates and stores a snapshot and returns the ID, expiry and separate owner and reply tokens. For new reviews, `GET /api/review?id=<id>` accepts either token, `PUT` requires the reply token and replaces the latest package selection and answers, and `DELETE` requires the owner token. The browser reads the reply token from `#reply=…` and sends it as a bearer token, not a query parameter. The store keeps token hashes. Final approval uses a separate `POST` with `signoff` text (≤45,000 characters), no scope and empty questions. A reply-token `PUT` with `{approval: {name, approved: true}}` records the server timestamp and name once; later attempts return 409. Authentication controls link access, not signer identity.

The workspace and client review feature a silent, 24-second motion-graphics demo (`public/briefready-demo.mp4`). It uses a fictional brief and shows the direct Google Forms flow. `components/ProductDemo.tsx` loads the video only when opened. The cover artwork (`public/demo-*.webp`), film and Newsreader and Inter fonts are served locally.

## Testing

From `BriefReady/` after `npm ci`, stop development servers before the local release checks. Use a clean shell with no provider or deployment secrets. The suite uses Node's test runner through `tsx`, not a running web server.

```sh
npm test
npm run build
npx tsc --noEmit
ESLINT_USE_FLAT_CONFIG=false npx eslint app components backend lib tests --ext .ts,.tsx
```

The last line uses POSIX shell syntax. In PowerShell, set `$env:ESLINT_USE_FLAT_CONFIG = 'false'` first, then run the `npx eslint` command.

- File-backed review tests use `.data/`. For PostgreSQL, set **`TEST_DATABASE_URL`** in the test process environment to a **disposable local database** and rerun `npm test`. Without it that path is skipped. Tests create and alter `briefready_reviews` and write and remove fixtures. Never use a deployed database.
- For a focused run, use `npx tsx --test tests/decisions.test.ts tests/workspace.test.ts tests/review.test.ts` for decision handling, version isolation and the review lifecycle. Review tests simulate elapsed time, so no month-long wait is needed. Mocked provider calls are not end-to-end Google or OpenAI checks.
- After building, run `npm run start:api` and `npm start` in separate terminals. Use the [acceptance cases](docs/judging-audit.md#acceptance-cases) with synthetic content and a second browser profile for the client. Record the revision, environment, actual outcomes and skipped paths separately.

## Deploy to Vercel + Render

Vercel serves the Next.js frontend, including `/review/<id>`. `next.config.ts` forwards `/api/health`, `/api/analyze` and `/api/review` to the standalone Render web service. All user-submitted analysis, review validation and database operations run there. The workspace opens without waiting for Render. Sample briefs use the same analysis endpoint as pasted messages. Browser requests stay on the frontend origin; no CORS setup is needed.

### 1. Render: API + Postgres

- In [Render](https://dashboard.render.com/), choose **New → Blueprint**, connect the GitHub repository and select `main`. Set **Blueprint Path** to `BriefReady/render.yaml` (not the repository root). Review and apply the plan. This creates `briefready-api` and `briefready-db` in the same region and sets the API's `DATABASE_URL` automatically. Postgres is accessible only over Render's private network.
- If you **already have a Render database**, skip the Blueprint. Instead create a **Web Service** in the same region and workspace. Choose Node, root directory `BriefReady`, build `npm ci --omit=dev`, start `npm run start:api`, health check `/api/health`. Set `DATABASE_URL` on this service to the database's **Internal Database URL**. Reuse the same database to retain reviews. Render supplies `PORT`.
- Copy the **web service URL**, e.g. `https://your-api.onrender.com`. Open its `/api/health` path and check for `"ok":true`. The API doesn't serve a homepage. Its optional `OPENAI_API_KEY` and `OPENAI_MODEL` belong only on Render. For a public demo, leave the key unset unless you have usage controls.
- [Free service limits](https://render.com/docs/free): the API can take about a minute to wake after inactivity, and free Postgres expires after 30 days. For longer retention use a paid database. If your workspace already has a free database, use the manual option above or review plan costs first.

### 2. Vercel: frontend

1. [Import the same GitHub repo](https://vercel.com/new). Choose **Next.js**, root directory `BriefReady`, Node 22 and default build settings. Use `main` for production.
2. Add `BACKEND_URL` with the HTTPS **web service origin** copied above, without `/api`, credentials or a path. Do not use the database URL. Deploy. The value is read at build time; redeploy after changing it. For Preview builds set a separate `BACKEND_URL` for the Preview environment.
3. If migrating, remove `DATABASE_URL`, `OPENAI_API_KEY` and `OPENAI_MODEL` from Vercel. For direct Google Forms creation, add the production HTTPS origin to the Google OAuth client's **Authorized JavaScript origins**, set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` on Vercel and redeploy. Otherwise use Apps Script.

### 3. Check the deployed app

Open `/api/health` on the Vercel production domain; it should match Render. Analyze a sample brief, use **Alignment → Share**, open the full link in a private window, submit feedback and refocus the workspace. The reply should appear and survive an API restart. Revoke the test link and check that it no longer loads. The first review request creates `briefready_reviews` if needed and adds missing `owner_hash` and `reply_hash` columns. A 503 on sharing means you should check Render's logs, `DATABASE_URL`, table creation and alteration permissions and database status. The Render service never falls back to ephemeral files.

## Privacy and demo boundaries

- Use sample data only. Anyone using the same browser profile may access local projects and link credentials. Deploying does not migrate local projects or `.data/` files. Analysis does not save the original chat to the review store.
- **Treat the whole review URL as a secret.** Anyone with it can read the snapshot and replace the latest reply. It does not verify the respondent's identity. The raw message, private expectations, review notes and owner token are not part of the shared snapshot. Names, preview content, estimates and question text or choices can still reveal sensitive details. Inspect them first.
- Pre-token reviews remain accessible by ID until expiry and have no owner key. For early removal of legacy reviews or lost-key cases, an operator must remove the matching `briefready_reviews` row or local `.data/<id>.json` file. Revocation cannot recall copies, downloads or Google Forms; manage forms separately in Google Drive.
- Before accepting confidential data, evaluate identity and access controls, automated retention and deletion, monitoring and abuse prevention. Review the public [privacy](app/privacy/page.tsx) and [terms](app/terms/page.tsx) pages against your deployment.
