# AI workflow note

## Tools

- **Claude Code (Claude Opus)** wrote most of the code, tests and first drafts of these notes, and drove a browser to test the app.
- **UI/UX Pro Max**, a design helper used through Claude Code.

## How the work was split

1. Turn the brief into a scope: two areas to do well, and a list of what to leave out.
2. Data and access rules first, with tests, before any screen.
3. Screens next.
4. Use the running app and try to break it.

## Where AI helped most

- The first version of the whole app, including tests, took well under an hour.
- Test cases that are easy to skip: a forged session cookie, a fake `.docx`, two saves at the same moment.

## What was changed or rejected

| AI or tool output | What happened |
|---|---|
| The design helper suggested a soft 3D look in lavender with a testimonials page. | Rejected. An editor should be quiet, so it uses neutral colours and one accent. |
| The Next.js starter turned on new caching options. | Removed. Old content is a real risk in an editor. |
| The linter advised in-app page changes. | Turned off, with the reason in the config. A cached page could hold an old version and cause false clashes. |
| The first share window put the cursor on "Close". | Fixed so you can type the email straight away. |
| The first "Switch user" could drop the last second of typing. | Fixed. It saves first. |

## How it was checked

- **23 automated tests** on access, saving and import, run on a real Postgres engine.
- **20 checks over HTTP** against the local and the live app, including stranger, viewer, editor and owner.
- **By hand in a browser:** formatting after reload, lost connection and recovery, a save clash, view only, phone width, light and dark.
- Type check, lint and production build.

## My own review

MY_REVIEW
