# Beyond the brief, and why

Shared Drafts was built for the Ajaia AI-Native Full Stack Developer assessment. This note covers what goes further than the brief asked, why, and what it cost.

## At a glance

| The brief asked for | What is here | Why it was worth it |
|---|---|---|
| Edit, save and reopen | Autosave that retries, survives a lost connection, and never sends two saves at once | Losing someone's writing is the worst thing an editor can do |
| Sharing | View or edit roles, changed or removed at any time, checked inside the database query | A hidden button is not access control |
| One small enhancement | **Smart merge:** two people can edit the same document, and both edits are kept | Sharing with edit access creates this problem, so the feature isn't finished without it |
| (stretch) Version history | **History that shows changed words** and can restore any version | "Who changed this, and can I get it back?" is the next question after sharing |
| (stretch) Collaboration, comments, export | Who's here, comments on selected text, Markdown and PDF | Small additions once the base was solid |
| At least one meaningful test | 43 unit and database tests, 11 browser tests (6 with two people signed in), all run on every pull request | The risky parts only break when two people act together |
| Setup instructions | `npm install`, `npm run dev`. No database or accounts needed | A reviewer's time shouldn't go into setup |

## The two that matter most

### Smart merge

**The problem.** Ana and Ben have the same document open. Both type. With a simple save, the last one wins and the other person's words are gone, with no message.

**The usual answers.** Live typing together solves it, but needs a socket server and a different way to store documents. Refusing the second save is safe, but makes people choose even when their edits have nothing to do with each other.

**What this does.** Every save says which version it started from. If a newer one exists, the app compares three versions: the one you started from, yours, and theirs.

- Different paragraphs or list items: both edits are kept, and the cursor stays where it is.
- The same paragraph: it stops and asks. Guessing would throw away someone's words.

**How it's checked.** One test makes 2,000 random pairs of edits and fails if new text is dropped, or if text someone removed comes back. Two browser tests run it with two people.

### Version history

- The history entry is written in the same database statement as the save, so there can't be a save without its history.
- Autosave runs every second or so. One person's saves within 5 minutes share one entry, so the list stays readable.
- Restoring is a normal edit. The version before it stays in the list, so a restore can be undone too.
- People with view access can't open it, because it can hold text that was removed on purpose.

## How the assignment's challenges were handled

| Challenge | Decision |
|---|---|
| **Ambiguous scope** | The brief lists many surfaces and no order. Two rules set the order: nobody loses their writing, and nobody sees a document they shouldn't. Work that served neither came last or was left out. |
| **Multiple surfaces** | Editor, import, sharing and saving use one document format, defined once in `lib/content.ts` and checked by the server on every save. |
| **Tight time** | The core was finished, tested and live before any extra was started. Each extra then had its own branch and pull request, so any of them could be dropped without touching the rest. |
| **Communicating trade-offs** | Every key decision in `ARCHITECTURE.md` has a cost next to it. Limits are listed in `SUBMISSION.md`. |
| **AI without outsourcing judgment** | `AI_WORKFLOW.md` lists what was rejected and what was wrong. AI output was treated as a draft that had to pass tests and a second review. |

The brief allows one small enhancement and lists several stretch ideas. More than one was built because the core was done early. They stayed small: one shared request covers presence, comments and new edits, and nothing needs a paid service.

## What was not built, on purpose

| Left out | Why |
|---|---|
| Letter by letter typing together | It needs a socket server and another storage format. Edits within about 5 seconds, plus merging, cover small teams. |
| Real accounts | Passwords would slow a reviewer down and prove little. Sign-in is in one file, so it can be replaced. |
| Tables and images | They touch the editor, import, export and merge. Import says clearly when something was dropped. |
| Highlights for comments | Keeping them attached while text moves is a bigger job. The comment keeps a copy of the text instead. |
