# Architecture note

## What I prioritized

The brief is broad, so I went deep on two things that would hurt users most if they were wrong:

1. **Nobody loses their writing.**
2. **Nobody sees or changes a document they shouldn't.**

## How it fits together

Browser (React, Tiptap) → Next.js routes → Postgres

- **One app.** Next.js holds the screens and the API, so there is one thing to run and deploy.
- **Postgres in both places.** The live app uses hosted Postgres. Locally it uses PGlite, which is Postgres packaged to run inside Node, so reviewers install nothing and the tests run real SQL.
- **Documents are stored as structured JSON, not HTML.** The server checks each save against the same format the editor uses, so scripts can't be stored.

## Key decisions

| Decision | Why | Cost |
|---|---|---|
| Each save carries a version number. An old version is refused. | Two people can't silently overwrite each other. | The second person has to resolve it. They can keep their text as a copy. |
| Access is checked inside the database query. | There is no gap between checking and writing, and no route can forget it. | The queries are a little longer. |
| No access and "doesn't exist" give the same answer. | It doesn't reveal which documents exist. | The message is less specific. |
| Autosave, one request at a time, with retry. | People expect it in an editor, and saves can't arrive out of order. | A little state to manage in `editor.tsx`. |
| Demo sign-in with three seeded people. | Reviewers can test sharing right away. | **It is not real security.** Anyone with the link can pick any person. |

## What I left out on purpose

- **Typing together live.** It needs a different sync method and a socket server. The version check is the safe step before it.
- **Real accounts and email invites.** You can only share with the three demo people.
- **Comments, version history, export, tables and images.**

## Known limits

- Another person's edits appear within about 5 seconds, not letter by letter. The page asks for a newer version while it is visible and you have nothing unsaved.
- Two people typing in the same few seconds still clash. One of them gets the choice to keep a copy.
- Very long document lists are not split into pages.

## Next 2 to 4 hours

1. Version history, since each save already has a number.
2. Real sign-in, replacing only `lib/session.ts`.
3. Browser tests for the editor. The clash and lost connection cases were tested by hand.
