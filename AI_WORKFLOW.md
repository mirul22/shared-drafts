# AI workflow note

For the Ajaia AI-Native Full Stack Developer assessment.

## Tools

- **Claude Code (Claude Opus)** wrote most of the code, tests and first drafts of these notes, and drove a browser to test the app.
- **A second AI reviewer** with no knowledge of the reasoning read the finished code and tried to break it.
- **UI/UX Pro Max**, a design helper, for early style ideas.

## Who decided what

**My calls**
- Put the core online first, then use the time left for the stretch items.
- Limit the extras to one or two standout features, so the deliverables weren't at risk.
- Use shadcn for the screens.
- Work in branches and pull requests, with checks on each one.
- Stop adding features and review the whole product against the brief before submitting.

**AI's work**
- Proposing options with their costs, writing the code and tests, running the checks and drafting the notes.

## Where AI helped most

- **Speed on the base.** The first working version, with tests, took well under an hour. That left time for the hard part, two people editing at once.
- **Tests that are easy to skip.** A forged session cookie, a fake `.docx`, two saves at the same moment, and 2,000 random pairs of edits for the merge.
- **A cold second review.** It found bugs that passing tests had missed.

## What was changed or rejected

| AI output | What happened |
|---|---|
| The design helper suggested a soft 3D look in lavender with a testimonials page. | Rejected. An editor should be quiet. |
| The Next.js starter turned on new caching options. | Removed. Old content is a real risk in an editor. |
| The linter advised in-app page changes. | Turned off, with the reason in the config. A cached page could hold an old version. |
| Live typing with a socket server was an option. | Rejected for this scope. Merging covers most of the need without another service. |
| The first merge could bring back a line that someone had changed. | Fixed. It now asks when it isn't sure. The random test was made stricter so it would catch this. |
| If a save worked but its answer was lost, the retry treated your own text as another person's. | Fixed, with a browser test that fails without the fix. |
| Someone else's edits above and below yours could break your undo. | Fixed by changing only the blocks that differ. |

The last three were AI mistakes in code whose tests all passed. Passing tests were not taken as proof.

## How it was checked

- **43 unit and database tests**, run on a real Postgres engine: access, saving, merging, history, comments and import.
- **11 browser tests**, 6 of them with two people signed in at once: merging, a clash, a lost connection, history, comments and export.
- **25 checks over HTTP** against the live app, including a stranger, a viewer, an editor and the owner.
- **By hand in a browser:** formatting after reload, phone width, light and dark.
- Type check, lint and all tests run on every pull request.
