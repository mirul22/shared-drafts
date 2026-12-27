# Architecture note

## What was prioritized

The brief is broad, so the time went to two things that would hurt users most if they were wrong:

1. **Nobody loses their writing.**
2. **Nobody sees or changes a document they shouldn't.**

Everything else was ordered by how much it helps those two.

## How it fits together

Browser (React, Tiptap) → Next.js routes → Postgres

- **One app.** Next.js holds the screens and the API, so there is one thing to run and deploy.
- **Postgres in both places.** The live app uses hosted Postgres. Locally it uses PGlite, which is Postgres packaged to run inside Node, so reviewers install nothing and the tests run real SQL.
- **Documents are stored as structured JSON, not HTML.** The server checks each save against the same format the editor uses, so scripts can't be stored.

## What happens when two people edit

1. Every save says which version it started from.
2. If that is still the newest, it is saved, and the history entry is written in the same statement.
3. If not, the server refuses. The browser gets the newest version and merges the two edits, block by block.
4. If both people rewrote the same block, the person is asked. Nothing is guessed.

An open page also checks in every 5 seconds. That one request says "I'm here" and brings back new edits, people and comments.

## Key decisions

| Decision | Why | Cost |
|---|---|---|
| Each save carries a version number. An old version is refused. | Two people can't silently overwrite each other. | A refused save needs a merge and a second request. |
| Merge by block, in the browser | Most edits at the same time are in different places. The server stays simple. | Two edits in the same paragraph still need a person. |
| Check in every 5 seconds, not a live socket | Runs on free hosting with no extra service. | Edits arrive within about 5 seconds, not letter by letter. |
| Access is checked inside the database query. | There is no gap between checking and writing, and no route can forget it. | The queries are a little longer. |
| No access and "doesn't exist" give the same answer. | It doesn't reveal which documents exist. | The message is less specific. |
| History keeps whole versions, not only the changes. | Restore and compare are simple and can't go wrong. | It uses more storage. |
| Demo sign-in with three seeded people | Reviewers can test sharing right away. | **It is not real security.** Anyone with the link can pick any person. |

## Known limits

- If two people rename the document at the same moment, the later title wins and the app says so.
- A paragraph that looks like Markdown, such as "# not a heading", changes style if you export it and import it again.
- Only the newest 100 versions are listed.
- Comments keep a copy of the text they are about. They don't highlight it in the document.
- Very long document lists are not split into pages.

What was left out, and why, is in [BEYOND_THE_BRIEF.md](BEYOND_THE_BRIEF.md).

## Next 2 to 4 hours

1. Real sign-in, replacing only `lib/session.ts`.
2. Error monitoring on the live app.
3. Comments that highlight their text in the document.
