# BriefReady

A Next.js 15 frontend on Vercel and an independent Node.js API on Render, in one TypeScript repository. The API uses Hono and PostgreSQL. Use Node.js 22.

## Run

```sh
cd BriefReady
npm ci
npm run dev
```

`npm run dev` starts the web UI at http://localhost:3000 and the API at http://127.0.0.1:4000. No credentials are needed for local use; shared reviews use `.data/`. To check production locally, stop the dev servers, run `npm test` and `npm run build`, then run `npm run start:api` and `npm start` in separate terminals. To include the Postgres persistence test, set `TEST_DATABASE_URL` to a disposable local database before running `npm test`.

No credentials are required. For additional model extraction, copy `.env.example` to `.env.local`, add `OPENAI_API_KEY`, optionally change `OPENAI_MODEL`, and restart. Only the server should have access to this key. When enabled, clicking Analyze sends the brief and local findings to OpenAI. Use sample content for a public demo.

## Start a brief

Paste a client message and select **Analyze brief**. The editable brief moves to the left (above the results on small screens), then the report and readiness score appear. **Watch guide** in the top right plays the 24-second walkthrough. Use the left menu (☰ on smaller screens) for projects, templates, attachments, help and profile settings. The BriefReady logo or **New project** returns to the centered editor without deleting saved reports.

## Readiness, PDF and Google Forms

1. Paste a client's WhatsApp message or email into **Client brief**, then select **Analyze brief**. Select a requirement to inspect its exact source or add your own answer. The readiness percentage is resolved decisions divided by all detected decisions; it is not client approval.
2. **Create Google Form** in the project header or **Review Google Form** in the report opens a draft of follow-ups for unresolved fields. Edit the title, prompts, optional/required flags and choices, or add/remove questions. Preview the exact content, then explicitly confirm. Nothing is sent to the client automatically.
3. **Download PDF** generates a report in the browser, with the project summary, score, evidence and current follow-ups. The complete original message and example prices are not included. If you have saved a custom scope, the PDF also lists the selected package and any estimates you entered, separately from confirmed requirements. Roboto fonts are bundled under `public/Roboto-LICENSE.txt`.

### Two ways to create a real Google Form

- **No Cloud setup**: after preview, select **Confirm & prepare script**. Copy the script into a new [Apps Script](https://script.new) project, save, run `createBriefReadyForm` once and approve Google's permissions. The log prints the Google Form edit URL and respondent link. Running it again makes a separate form.
- **Direct creation**: enable the Google Forms API in a Google Cloud project, configure OAuth consent (add test users if in testing), and create a **Web application** OAuth client with the exact JavaScript origin, e.g. `http://localhost:3000` for development and the deployed HTTPS origin for production. Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local` before starting or rebuilding. This is a public client ID, not a secret. The browser uses Google Identity Services and the `drive.file` scope. Only after **Confirm & create Google Form** and authorization does it create an unpublished form, add the approved questions, and publish it in the authorizing user's Drive. The token stays in memory. If the popup is blocked, allow popups or use Apps Script.

Check responder access in Google Forms before sharing. Google Forms collects responses directly; enter confirmed answers into the report manually. The separate BriefReady Alignment link still supports in-app replies. Editing a draft doesn't modify an already published Google Form.

### Public Google OAuth branding

The homepage links to `/privacy` and `/terms` in both the sidebar and mobile menu. The form preview links to `/privacy#google-forms`. These public pages render without JavaScript, a Google login or the API. Before publishing, review the text and contact options against your deployment, and keep them updated when data handling changes. On Google Auth Platform → Branding, use the production HTTPS homepage URL and the full URLs to `/privacy` and `/terms`. Verify domain ownership in Search Console if requested. Set the External audience to production and follow Google's verification prompts, then test with an account outside the tester list.

## Optional scope demo

1. Open **Templates → Bakery Website**. Select **Review findings**, expand a requirement, and inspect the highlighted quote. Alternatively, paste your own brief. New workspaces start empty. **Templates → New template** saves a copy of any draft locally for reuse. Use the pencil to edit a saved template without changing projects created from it.
2. In **Scope simulator → Edit scope**, customize the three packages, their features, currency, prices and durations. The currency follows recognized budget units when available; changing it does not convert values. Estimates stay unset until you enter them. The **Preview** tab changes the sample layout, brand, headline, about and contact text and items. Choose a demo interaction for each package, independently of its feature list. **View scope** compares the actual proposals. Reanalyzing an edited brief lets you keep your customized scope or generate new suggestions.
3. In **Alignment**, select your own answers. Choosing a style also changes the look of the simulator.
4. **Alignment → Share → Client view** opens a separate review. Choose a different tier and answer the questions. Submit, then return to the workspace to see differences. Client answers are checked on focus and every 12 seconds for the active project.
5. **Pre-mortem** highlights risks, including scope gaps, budget and schedule conflicts. Use the client's answers in Alignment, check readiness, and export Markdown.

## How it works

- `app/page.tsx` and `components/` — workspace, prototype interactions, comparison and export. Projects autosave to the current browser's local storage. **Projects → New project** starts a blank brief.
- `backend/analyze/route.ts` and `lib/analyze.ts` — local multinomial Naive Bayes intent classifier trained on a small bundled vocabulary, regex requirements and `chrono-node` date extraction. An optional API call extracts additional findings. Zod validates structured data; non-missing quotes must exist verbatim in the input. Exact matches validate the text, not its meaning. The local analyzer is English-focused and can miss or misclassify details. Review before use.
- `lib/model.ts` — reusable scope definitions and risk rules. Nine template families power the prototypes. No arbitrary code is generated or run. Prototype actions are simulated, with no real orders, invites, or payments. Demo photography is sourced from Unsplash and served locally. The bakery hero combines [croissants](https://images.unsplash.com/photo-1623334044303-241021148842) and [crumbs](https://images.unsplash.com/photo-1597733153203-a54d0fbc47de).
- `backend/review/route.ts` and `app/review/[id]/page.tsx` — creates a review snapshot on sharing, reads it by unguessable ID and records the latest response. The raw message and private choices stay out of that snapshot. The project name, preview settings, proposed packages, questions and client answers are visible to anyone with the link. Changing and reanalyzing the original brief or editing a shared scope resets the active link and answers; old links remain separate snapshots.

The workspace and client review feature a silent, 24-second motion-graphics demo (`public/briefready-demo.mp4`). It uses a fictional brief and shows the direct Google Forms flow. `components/ProductDemo.tsx` loads the video only when opened. The cover artwork (`public/demo-*.webp`), film and Newsreader and Inter fonts are served locally.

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

Open `/api/health` on the Vercel production domain; it should match Render. Analyze a sample brief, use **Alignment → Share**, open the link in a private window, submit feedback and refocus the workspace. The reply should appear and survive an API restart. The first review request creates `briefready_reviews`. A 503 on sharing means you should check Render's logs, `DATABASE_URL`, table creation permissions and database status. The Render service never falls back to ephemeral files.

## Demo boundaries

Use sample data only. Anyone with a review link can view the snapshot and change the reply. Projects live in the current browser and origin; deploying does not migrate local projects or `.data/` files. Clearing browser data or deleting a project does not delete a shared review. To revoke a link, remove its row by UUID from `briefready_reviews` (or its local `.data/<id>.json` file). Before accepting confidential client data, add authentication, response permissions, retention/deletion controls and rate limits.
