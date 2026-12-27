# Shared Drafts

A small document editor: write, import a file, and share with view or edit access.

**Live app:** https://shared-drafts.vercel.app

## Try it in two minutes

There are no passwords. Pick a person on the first screen.

| Person | What to look at |
|---|---|
| Ana Reyes | Owns "Welcome: start here". Can edit, share and delete it. |
| Ben Carter | Has that document under "Shared with me" and can edit it. |
| Chloe Tan | Has it too, but view only. |

To see how a clash is handled, open the document as Ana, open it as Ben in a private window, and edit both. The second person to save is told, and can keep their text as a copy.

## Run it locally

You need Node.js 22 or newer. Nothing else: no database, no accounts, no settings.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data is kept in the `.data` folder. Stop the app and delete that folder to start fresh.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run test:browser   # builds the app, then uses it in Chrome
```

GitHub Actions runs all of these on every pull request.

## Importing files

- Supported: `.txt`, `.md` and `.docx`, up to 2 MB. The file becomes a new document.
- Headings, bold, italic, lists and links are kept. Underline is kept from Word.
- Tables and images are not supported. The text is kept and the app says so.

## Deploy

Deploy to Vercel and set two environment variables:

| Name | Value |
|---|---|
| `DATABASE_URL` | A Postgres connection string |
| `SESSION_SECRET` | A long random string |

Tables and demo accounts are created on the first visit.

## Where things are

| Path | What it does |
|---|---|
| `lib/documents.ts` | Every access rule and database query |
| `lib/import-file.ts` | Turns a file into a document |
| `lib/content.ts` | The allowed document format, shared by browser and server |
| `components/editor.tsx` | The editor and autosave |
| `app/api/` | Thin routes: check the session, check the input, call `lib/` |
| `tests/` | Access, saving and import tests |
| `e2e/` | The main flows, tested in a real browser |
