# Shared Drafts

A small document editor for teams: write, import a file, share it, and edit together without losing anyone's work.

**Built for the Ajaia AI-Native Full Stack Developer assessment** by Muhammad Amirul Ikmal Bin Mohd Ridzwan.

**Live app:** https://shared-drafts.vercel.app

| Question | Where it's answered |
|---|---|
| What was prioritized, and why? | [ARCHITECTURE.md](ARCHITECTURE.md) |
| What goes beyond the brief, and why? | [BEYOND_THE_BRIEF.md](BEYOND_THE_BRIEF.md) |
| How was AI used, and what was rejected? | [AI_WORKFLOW.md](AI_WORKFLOW.md) |
| What works, what doesn't, what's next? | [SUBMISSION.md](SUBMISSION.md) |

![A document with another person editing](screenshots/03-editor.jpg)

## Try it in two minutes

There are no passwords. Pick a person on the first screen.

| Person | What to look at |
|---|---|
| Ana Reyes | Owns "Welcome: start here". Can edit, share and delete it. |
| Ben Carter | Has that document under "Shared with me" and can edit it. |
| Chloe Tan | Has it too, but view only. Can still comment. |

1. Open the document as Ana. Open it as Ben in a private window.
2. Type in different paragraphs. Both edits are kept.
3. Type in the same paragraph within 5 seconds. The second person is asked what to do, and nothing is overwritten.
4. Open **Version history** to see who changed which words, and restore an older version.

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

## Files

- **Import:** `.txt`, `.md` and `.docx`, up to 2 MB. The file becomes a new document. Headings, bold, italic, lists and links are kept, and underline from Word.
- **Not supported:** tables and images. The text is kept and the app says so.
- **Export:** Markdown, or print and save as PDF.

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
| `lib/documents.ts` | Access rules, saving and history |
| `lib/merge.ts` | Combines two people's edits |
| `lib/collaboration.ts` | Who's here, and comments |
| `lib/import-file.ts` | Turns a file into a document |
| `lib/content.ts` | The allowed document format, shared by browser and server |
| `components/use-document-editor.ts` | Autosave, merging and updates in the open page |
| `app/api/` | Thin routes: check the session, check the input, call `lib/` |
| `tests/` | Database, merge and import tests |
| `e2e/` | The main flows in a real browser, with two people |
