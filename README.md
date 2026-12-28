# KI-Redaktions-Assistent

**An AI writing assistant that suggests changes and leaves every decision to you.**

[Deutsche Version](README.de.md) (with more technical detail)

This is a text editor for short German drafts, such as LinkedIn posts. You select a passage and say
what bothers you about it. The AI answers in a comment thread and suggests changes. Each change is
shown in the text, with a reason next to it, and you accept or reject each one separately.

![A draft with three open suggestions from the AI, next to the thread with the reasons](docs/screenshot.png)

You can try the demo suggestions **without an API key**. The user interface, the code comments and
the other documents are in German.

## AI product decisions

A language model makes mistakes. This project is about a product in which those mistakes are easy to
see, and in which nothing becomes part of your text until you accept it.

- **Small changes instead of a new text.** The model never rewrites the document. It returns single
  changes, each with a reason, and it may only change the passage you selected.
- **The code checks every answer.** If an answer has the wrong format, nothing is saved. If a single
  change does not fit, for example because the quoted text appears twice, only that change is
  dropped, and the thread says why.
- **Outdated suggestions are blocked.** If you edit the text of a suggestion before you decide, you
  can no longer accept it. The AI cannot overwrite your own work.
- **Comments instead of a chat window.** Every conversation belongs to a passage in the text. This
  works like comments in Google Docs, so most people already know how to use it.
- **The AI sees only text that is really there.** Its own open suggestions are left out of what it
  reads, so it does not treat them as already accepted.
- **Less reasoning, less waiting.** With the lowest reasoning setting, one measured request took 3.5
  seconds instead of 45, with the same number of changes.

## How it works

1. The server sends the model the draft, the selected passage and the conversations.
2. The model answers with a message and a list of changes in a fixed format. A change names the exact
   text to replace.
3. The code looks for that text inside the selected passage and marks the change in the document.
4. You accept or reject the change.

The hard part was step 3. The first design stored the position of each suggestion as numbers next to
the document. Four rounds of review found serious bugs in it, because the numbers could be wrong after
the text changed. Now a suggestion is a mark on the text itself, like bold or italic, and it moves
with the text. [ADR-0003](docs/adr/0003-vorschlaege-als-auszeichnung-im-dokument.md) (in German) has
the details.

The code for this is in [`src/ai`](src/ai) and [`src/suggestions`](src/suggestions), and the
instructions for the model are in [`src/ai/ai-context.ts`](src/ai/ai-context.ts).

Built with Next.js, TypeScript, Tiptap/ProseMirror, Prisma/SQLite, and the Vercel AI SDK with OpenAI.

## Running it

You need Node.js 22.22.2, 24.15, or 26.15.1 and newer. You do not need Docker or a database server.

```bash
npm install
npx prisma migrate dev   # creates the SQLite database
npx prisma db seed       # adds the demo draft with open suggestions
npm run dev
```

Then open <http://localhost:3000>. To ask the AI yourself, add a key to `.env.local`:

```
OPENAI_API_KEY=
AI_MODEL=                # optional, default: gpt-5
```

The key stays on the server. `npm run check` runs the type check, the linter and all tests.

## Limits

This is a demo, not a product. The main gaps:

- **There is no automated test of how good the suggestions are.** The tests use a fake model, so they
  check the code around the AI.
- The AI does not check its own suggestions, for example for invented numbers.
- A suggestion stays inside one paragraph. The AI cannot split or merge paragraphs.
- There is no login and no usage limit. Do not put it on the internet with your API key.
- If you open the same draft in two tabs, they overwrite each other.

The [German README](README.de.md#bekannte-einschränkungen) has the full list.

## Built with AI

The project was built with [Claude Code](https://claude.com/claude-code), using
[my own skills](https://github.com/jorgenschaefer/skills): I made the decisions in a conversation,
the AI split the work into tickets and built them test-first, and separate AI reviewers looked for
mistakes. The [German README](README.de.md#nutzung-agentischer-coding-tools) describes each step.

## License

[MIT](LICENSE)
