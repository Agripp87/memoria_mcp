# Series plan: five questions to ask of any AI memory

Five 20-minute episodes about Memoria, for tech leaders and developers who
already know what an LLM and MCP are. Each episode takes one question a viewer
can put to any AI memory, then answers it for Memoria on screen, weak spots
included.

Twenty segments, four per episode, are built to be cut out and shared on their
own. They run from 1:15 to 2:45.

**This is a draft.** Nothing has been recorded or posted.

Every checkable statement is in [facts.md](facts.md) with its source. Codes such
as [D6] point to its row. The plan assumes you present the series yourself, on
camera with a screen recording, one episode a week. Lines in quotation marks are
suggestions in your voice: change the wording freely, but keep the numbers and
the limits.

- [The series at a glance](#the-series-at-a-glance)
- [Rules for every episode](#rules-for-every-episode) and [every clip](#rules-for-every-clip)
- Episodes [1](#episode-1-why-does-my-assistant-forget), [2](#episode-2-who-owns-the-memory), [3](#episode-3-does-it-find-the-right-thing), [4](#episode-4-which-assistants-can-use-it), [5](#episode-5-what-if-someone-else-writes-to-it)
- [The twenty clips](#the-twenty-clips)
- [Recording](#recording) and [before you record](#before-you-record)

## The series at a glance

| Episode | The question viewers take away | Memoria's own answer |
|---------|--------------------------------|----------------------|
| 1. Why does my assistant forget? | Where does the memory live, and what puts it back in front of the model? | In Markdown files on your disk. The model has to ask for it with a search. |
| 2. Who owns the memory? | Can I read it, correct it and leave with it? | Yes. Only the record of what was read, and when, stays behind. |
| 3. Does it find the right thing? | What does it score, on whose data, against what? | 83.7 on 175 documents the project made up itself. Keywords alone score 67.3, vectors alone 83.0. |
| 4. Which assistants can use it? | Which clients were tested, how, and on which protocol revision? | Five, two of them against a stand-in model. It speaks the revision before the current one. |
| 5. What if someone else writes to it? | Who can write to it, and how would I find out? | Any assistant you connect, and anyone who has the key or can push to your git remote. Git shows the change. Nothing warns you. |

## Rules for every episode

1. **Say only what is in the fact sheet,** in that wording or a weaker one. For a
   new claim, add the row and its source first.
2. **Say the limit right after the claim.** This audience will find it anyway.
3. **Show it.** Run the command, or open the file or the source page.
4. **Date it.** Keep the Memoria version and the recording date on screen.
5. **List the sources** under each video, and publish the transcript.

## Rules for every clip

1. Record it as its own take. It starts on the first line below and ends on the
   last line, with a second of silence at each end.
2. In the first 20 seconds, say who you are: "I maintain Memoria, an open-source
   memory server for AI assistants."
3. No "as I said earlier" and no "next". The viewer has seen nothing else.
4. The limit stays in, because nobody sees the rest of the episode with it.
5. Burn in the captions. Keep the terminal to 80 columns so it can be read on a
   phone.

Eighteen of the twenty are 2:20 or shorter, which is the most X takes without
Premium [G1]. Clips 1.3 and 5.2 are longer, so post those elsewhere or trim
them. YouTube Shorts takes up to 3:00, square or vertical [G2]. LinkedIn takes
all of them [G3].

## Episode 1: Why does my assistant forget?

**Leaders learn** when the memory they already have is enough. **Developers
learn** what is in the context window and what is not.

| Time | Segment | What you say | On screen |
|------|---------|--------------|-----------|
| 0:00–0:45 | Opening | "On my laptop I told my assistant why we chose Postgres. On my desktop it has no idea." By the end of the episode it will. [B1, B3] | The question asked in a new session on a second machine, without Memoria. |
| 0:45–1:30 | What this is | Five episodes, five questions to ask of any AI memory. I answer each one with Memoria, the open-source memory server I maintain, weak spots included. | The five questions. |
| 1:30–3:45 | **Clip 1.1** The model remembers nothing | Two API calls. The first says which database the project uses. The second asks. The model cannot know, because by default nothing carries over between calls. A chat feels continuous because the app sends the conversation again every time. [A1] | The two calls and both answers, side by side. |
| 3:45–6:00 | **Clip 1.2** A million tokens is not a memory | Most Claude models can take in a million tokens [A2]. That leaves two problems. The next session starts with a fresh one [B1]. And as the window fills, accuracy and recall go down [A3]. Chroma saw the same in 18 models [A4]. | Anthropic's page with the sentence on context rot, then Chroma's chart. |
| 6:00–8:45 | **Clip 1.3** Four places a memory can live | In the weights: set in training, and with a hosted model you cannot correct one fact in them. In the context window: gone when you start a new session. In an instruction file such as CLAUDE.md: read at every start, so it has to stay short [B4]. In an outside store: searched when needed, so it can grow. Memoria is the fourth. [A5] | A table filled in row by row: who writes it, when it is read, how you fix a mistake. |
| 8:45–10:45 | Why not just CLAUDE.md? | Keep it, for standing rules. The docs suggest staying under 200 lines [B4]. That suits rules. It does not suit years of decisions, which only need to be looked up when they matter. | A CLAUDE.md next to the demo store's folder. |
| 10:45–12:15 | **Clip 1.4** You may not need this | With one repository, one machine and one assistant, the memory you already have is probably enough. Claude Code keeps its own, per repository, and by default on that machine [B2, B3]. So does claude.ai, in your account [B5]. An outside store earns its place with several machines, several assistants, or when you want a history you can read and undo. | The Claude Code memory page, then the three cases. |
| 12:15–16:30 | Demo: one decision, two machines | On the laptop, ask why we chose Postgres, and open the file the answer came from. Say that the job queue is moving to Postgres too, and to remember it. On the desktop, open a new session and ask what the job queue runs on. It knows, because the file came over with git. How that works is episode 2. [C15, C16, C17] | Claude Code on both machines with the tool calls visible, then the new file in an editor. |
| 16:30–18:30 | What this does not fix | The model has to decide to search. It can ignore what it finds. The search can be wrong, which is episode 3. Someone else can write to it, which is episode 5. And the model has learned nothing: text is put back in front of it. | The five limits, one at a time. |
| 18:30–20:00 | The question | Where does the memory live, and what puts it back in front of the model? For Memoria: files on your disk, and a search the model has to ask for. Next: who owns it. | The question, then episode 2's title. |

**Clip 1.1: The model remembers nothing** (2:15)
- First line: "Here are two calls to the same model, a minute apart. In the first I tell it which database my project uses. In the second I ask."
- Limit: "That is the default in Claude's API. Some APIs can keep the conversation for you, and products add memory on top. Either way it is stored outside the model." [A6]
- Last line: "So when a product says it remembers you, ask where that is written down."

**Clip 1.2: A million tokens is not a memory** (2:15)
- First line: "Most Claude models can take in a million tokens at once. So why would anyone still need a memory?"
- Limit: "How much a full window hurts depends on the model and the task."
- Last line: "The window decides what the model can read now. Memory decides what is still there tomorrow."

**Clip 1.3: Four places a memory can live** (2:45)
- First line: "When a product says its AI has a memory, I ask which of four places it means."
- Limit: "This is my own way of sorting it, and products mix them. Claude Code's built-in memory is partly the third and partly the fourth."
- Last line: "Where it lives tells you how big it can get, and who can fix a mistake in it."

**Clip 1.4: You may not need this** (1:30)
- First line: "I maintain an open-source memory server. Here is when you should not install it."
- Limit: "These features change often. I checked the docs on the date you see on screen."
- Last line: "If none of those three is your problem, keep what you have."

## Episode 2: Who owns the memory?

**Leaders learn** what it costs to leave. **Developers learn** how to sync plain
files, and when git should refuse.

| Time | Segment | What you say | On screen |
|------|---------|--------------|-----------|
| 0:00–0:45 | Opening | "In this episode I delete my assistant's database, and I make two of my machines disagree about a decision. The memory survives both." [C3, C7] | Three quick shots: the delete, the merged log, the conflict note. |
| 0:45–3:00 | **Clip 2.1** I deleted my AI's database | Ask a question and read out the top results. Delete the SQLite file. Start the server, which builds the index again from the Markdown files. Ask again: the same ten results in the same order [C3]. One thing does not come back: what was read, and when. That nudges the ranking [C4]. | The search, `rm`, the line "indexed 29 memory files", and the search again. |
| 3:00–5:15 | One memory, opened up | This is all a memory is. A short header with a type, an importance from 1 to 10, dates, tags and links, then plain Markdown [C1]. I can correct it in any editor, and search has the change within seconds [C2]. | `decisions/postgres-over-mongo.md` in an editor. Change a line, then search for it. |
| 5:15–7:15 | Files or a database? | There is a database, for search, built from the files. Files give you diff, blame, grep and a copy to take with you. You give up what a database does well: many writers at once, separate permissions, very large stores [C14, F12]. For one person's memory I would choose files again. For a product with many users I would not. | Two columns: what files give, what they cost. |
| 7:15–9:30 | **Clip 2.2** One line of git for two machines | The laptop and the desktop both add to today's log. One line in `.gitattributes` tells git to keep both sides: `merge=union`. No conflict, and the same file on both machines [C5]. But the later entry landed above the earlier one, and git's manual warns about exactly that [C6]. | The one line, the two entries, then the merged log with 15:20 above 15:05. |
| 9:30–11:00 | **Clip 2.3** The conflict git should not solve | Now both machines change the same line of a decision. The sync script stops, leaves each machine on its own version, and writes a note in today's log [C7]. That is on purpose. Both halves of a disagreement are not a decision. | The two versions, then the SYNC CONFLICT note. |
| 11:00–13:15 | **Clip 2.4** 99% similar, and only one is true | Two notes on how long a login lasts: 30 minutes, and 12 hours. The embedding model scores them 99% similar [C8]. So the duplicate check stops the second one, even if it is the correction [C9]. Save it anyway, and the health check lists the pair for someone to read. It cannot tell that they disagree [C11]. | The two notes, the message with "similarity: 99.1%", then the lint report. |
| 13:15–15:45 | How a memory store goes bad | Copies pile up, old notes stay, notes disagree. Memoria stops near copies, but a reworded one got past it in my test [C9, C10]. A note nobody has read for 60 days loses a point of importance when the decay pass runs. That pass does not run by itself unless you switch it on [C12]. | `memory_lint` and `memory_optimize` on the demo store. |
| 15:45–18:30 | What this design costs | Sync runs when a session starts and after the assistant stops. It is not live [C15]. Above 5,000 chunks, the vector search starts to sample, and says so [C14]. Git keeps what you deleted, which is episode 5 [C13]. And one key opens all of it [F12]. | The four limits, each with its line in the docs. |
| 18:30–20:00 | The question | Can I read it, correct it and leave with it? For Memoria, yes, apart from the read history. Next: does it find the right thing? | The question, then episode 3's title. |

**Clip 2.1: I deleted my AI's database** (2:15)
- First line: "This is the search database behind my assistant's memory. I'm going to delete it."
- Limit: "One thing is gone for good: the record of which notes were read, and when."
- Last line: "If you can delete the index and keep the memory, you own the memory."

**Clip 2.2: One line of git for two machines** (2:15)
- First line: "My laptop and my desktop both wrote to today's log. Normally, git calls that a conflict."
- Limit: "The entries can come out in the wrong order, and git's manual tells you to check the result. That is fine for a log with times in it. It is not fine for a file people edit."
- Last line: "If a file is only ever added to, keep both sides. Git already has a setting for that."

**Clip 2.3: The conflict git should not solve** (1:30)
- First line: "Two of my machines changed the same decision in different ways. This time I want git to refuse."
- Limit: "Until I merge it by hand, the two machines stay on different versions."
- Last line: "A log can keep both sides. A decision can't."

**Clip 2.4: 99% similar, and only one is true** (2:15)
- First line: "Two notes. One says a login lasts 30 minutes, the other says 12 hours. My embedding model calls them 99% similar."
- Limit: "That is one small model and one pair of notes. Yours will give a different number."
- Last line: "Similarity can find the pair. Someone still has to read it."

## Episode 3: Does it find the right thing?

**Leaders learn** what to ask for besides a score. **Developers learn** four ways
a search goes wrong without an error.

| Time | Segment | What you say | On screen |
|------|---------|--------------|-----------|
| 0:00–0:45 | Opening | "Here is a question my search gets completely wrong. The answer is in the store, and it isn't in the top ten. I'm going to show you the whole test, including this." [D19] | The last lines of `npm run eval`. |
| 0:45–3:15 | How one search works | The question becomes a vector, on this machine [D2]. It is compared with the stored chunks, and SQLite scores the same chunks by keywords. Relevance is 70% vectors and 30% keywords. The final score is 80% relevance, 10% recency and 10% importance [D1]. | One real result worked out by hand: 0.8 × 0.63 + 0.1 × 0.39 + 0.1 × 0.6 = 0.603. |
| 3:15–5:30 | **Clip 3.1** I tuned search by hand. Turning that off was better. | My first formula gave half the score to how recent and how important a note was. On my 144 questions it scores 61.8. With both switched off, 84.8 [D5, D6]. Today they count for 10% each, and the score is 83.7 [D5]. I keep them for questions where an old answer looks right. I only have ten of those, too few to be sure it helps [D7]. | The three scores as bars, then the old and new formula. |
| 5:30–6:45 | **Clip 3.2** A fifth of my score was a constant | Recency was 20% of the old score. But the index stored the day a note was indexed, not the day it was written. After a rebuild, every note was from today, so that fifth was the same number for all of them. Nothing failed. [D8] | The 0.2.1 table definition with `DEFAULT (date('now'))`, and the insert that never sets the date. |
| 6:45–9:00 | **Clip 3.3** Split the log, find the answer | Daily logs were cut into pieces of about 1,600 characters, so one chunk mixed six or seven entries and matched none of them well. Now each entry is its own chunk [D9]. Questions answered by a log entry went from 52.2 to 88.7, measured without recency and importance [D10]. The price: with the default settings, questions about short notes lost about 3 points [D11]. | The same log cut both ways, then before and after. |
| 9:00–11:00 | **Clip 3.4** Where vectors lose to plain keywords | Ask for INC-2291, and vectors alone put incident 2188 first [D13]. On 36 questions with an exact name or number, keywords put the right note first 36 times, the mix 30, vectors 22 [D12]. Over all 144 questions the mix and vectors alone are tied [D14]. | The three searches for INC-2291 side by side, then the three counts. |
| 11:00–13:30 | My test set was flattering me | My first set had 51 documents, and it told me to drop keywords: vectors alone scored 96.2, the default 91.0. But every question avoided its answer's wording, so keywords never had a chance [D15]. On a bigger set the default fell to 82.6 [D16]. Then I saw that the notes with the answers were 67 days newer on average, which made my recency weight look good. Shuffle the dates and its lead is gone [D17]. | The two result tables, then the same table with shuffled dates. |
| 13:30–15:15 | It cannot say "I don't know" | Twelve questions have no answer in the store. Their best result scores 0.34 on average, against 0.47 for the rest, and the ranges overlap, so no cut-off separates them [D18]. Search always hands something back, and the model has to judge it. LongMemEval, a public benchmark, tests for this. I haven't run it yet [D20]. | The two ranges of scores, overlapping. |
| 15:15–18:30 | The test, live | One command. Read the table out. The best row is not the default, so say that before a viewer does, and say why recency stays [D21]. Then the five worst questions and what came back instead. [D5, D19] | `npm run eval`, uncut. |
| 18:30–20:00 | The question | What does it score, on whose data, against what? Mine is 83.7, on 175 documents my own project made up, against 67.3 for keywords and 83.0 for vectors [D4, D5]. Next: which assistants can use it. | The question, then episode 4's title. |

**Clip 3.1: I tuned search by hand. Turning that off was better.** (2:15)
- First line: "I set my search ranking by hand. When I finally measured it, switching my settings off scored 23 points higher."
- Limit: "My own project made up the test documents. The 23 points are about my test, not your data."
- Last line: "If you have never switched a setting off and measured, you don't know what it does."

**Clip 3.2: A fifth of my score was a constant** (1:15)
- First line: "My search gave a fifth of its score to how recent a note was. Then I found out that every note was from today."
- Limit: "It was the same number for every note only right after a rebuild. In between, a note's date was the last day it was indexed or read."
- Last line: "A setting that does nothing never throws an error. Check that each one changes something."

**Clip 3.3: Split the log, find the answer** (2:15)
- First line: "The answer was in my notes and my search couldn't find it. The fix was where I cut the file."
- Limit: "It wasn't free. Questions about short notes lost about 3 points, because newer log entries on the same subject can now outrank them."
- Last line: "Before you change the embedding model, look at where you cut the text."

**Clip 3.4: Where vectors lose to plain keywords** (2:00)
- First line: "I asked vector search for incident 2291. It gave me incident 2188."
- Limit: "Over all my questions, the mix and vectors alone score about the same. I keep keywords for names and numbers."
- Last line: "If your notes are full of ticket numbers and error codes, test those on their own. The average hides them."

## Episode 4: Which assistants can use it?

**Leaders learn** what "supports MCP" leaves out. **Developers learn** what to
check in a server that seems to work.

Publish this one before **30 March 2027**, when the next MCP revision is
planned [E4], or check E3 to E7 again first.

| Time | Segment | What you say | On screen |
|------|---------|--------------|-----------|
| 0:00–0:45 | Opening | "Two assistants from two companies, one folder. The first one writes a decision down. The second one finds it." [H5] | The two clients, side by side. |
| 0:45–3:00 | **Clip 4.1** What MCP gives you, and what it leaves to you | Anthropic announced MCP in November 2024, and it now belongs to a fund under the Linux Foundation [E1]. ChatGPT, Cursor, Gemini, Copilot and VS Code have adopted it [E2]. It gives every client one way to list a server's tools and call them. It does not decide whether the model calls them, whether you approve each call [E17], or whether the model sees the server's guidance [E9]. | The server's tool list, then the same tool in two clients. |
| 3:00–6:00 | Demo: one folder, two assistants | Claude Code writes a decision. A second client on the same store finds it. Then say what "tested" means for each of the five. [E8] | Both clients on the demo store, then `docs/clients.md`. |
| 6:00–7:45 | **Clip 4.2** The guidance that never reached a model | The server sends a note on when to search and what to write down. Up to 0.3.2 it went out in a field that clients don't show the model, `serverInfo.description`. The right field is `instructions` [E9]. Nothing looked broken, because the tools still worked. I found it by running other clients. | The same request to 0.3.2 and 0.3.3, and the two answers side by side. |
| 7:45–9:00 | **Clip 4.3** Test with someone else's client | One tool's schema used an optional keyword, `propertyNames`. Some model APIs reject it. Gemini CLI passes schemas on unchanged, so one rejected tool would have failed every request. It took someone else's client to show me. [E10] | The schema before and after. |
| 9:00–12:15 | Going remote: what OAuth adds | A local server needs no login, because your own client starts it. A web app can't do that, so the server needs a public address, and that needs a lock. For MCP the lock is OAuth 2.1, which is still a draft [E15]. Walk through a sign-in: a request without a token is refused and pointed to the sign-in details, the client registers, and PKCE ties the code to the client that asked for it [E12]. By default there is no login page. The client secret is the lock [E13]. | Each request and answer in a terminal, one at a time. |
| 12:15–14:15 | **Clip 4.4** The spec moved. My server hasn't yet. | The July 2026 revision dropped the opening handshake and the session header, and changed how clients should register [E3]. Ask my server for it, and it answers with November 2025 [E5]. That still works: clients can fall back [E6], and Claude's docs list the November 2025 rules [E7]. So why move? My server lets clients register themselves, and the project says that method will be removed in a future version [E3]. The next version is targeted for 30 March 2027 [E4]. | The version exchange, then the list of revisions. |
| 14:15–16:15 | The approval step with a side door | I had a setting that said nobody gets a token until I approve it. Another sign-in route, `client_credentials`, still gave one to anyone with the client secret. The same request to the old version and the new one: a token, then a refusal. [E14] | The same `curl` to 0.2.1 and to 0.3.3. |
| 16:15–18:30 | What still differs between clients | Sync runs by itself only in the Claude Code plugin [E16]. Codex CLI asks before each tool call, and Gemini CLI switches servers off in folders it doesn't trust [E17]. And 17 tools are about 11 KB of definitions, which a client may load before you have asked anything [E11]. | The "What differs outside Claude Code" part of `docs/clients.md`. |
| 18:30–20:00 | The question | Which clients were tested, how, and on which protocol revision? Mine: five, two of them against a stand-in model, on the revision before the current one [E5, E8]. Next: who else can write to it. | The question, then episode 5's title. |

**Clip 4.1: What MCP gives you, and what it leaves to you** (2:15)
- First line: "MCP lets one memory serve several assistants. It doesn't make them use it the same way."
- Limit: "I have tested five clients, two of them only against a stand-in model."
- Last line: "Connecting is the protocol's job. Checking that it works is yours."

**Clip 4.2: The guidance that never reached a model** (1:45)
- First line: "My server sends every assistant a note on how to use its memory. For a while I was sending it in a field that clients don't show the model."
- Limit: "The right field is still only a suggestion. Each client decides what to do with it, and I've checked three."
- Last line: "Don't check what your server sends. Check what the model receives."

**Clip 4.3: Test with someone else's client** (1:15)
- First line: "One optional word in one tool's schema could have broken every request from another assistant."
- Limit: "I found it in a test with a stand-in model. I never tried it against Google's own API."
- Last line: "Your own client is the one test you have already passed. Run somebody else's."

**Clip 4.4: The spec moved. My server hasn't yet.** (2:00)
- First line: "MCP changed in July 2026, and my server doesn't speak the new version. Here is why it still works, and why I still have to move."
- Limit: "This is true on the date you see on screen. It will change."
- Last line: "When a product says it supports MCP, ask for the date of the revision."

## Episode 5: What if someone else writes to it?

**Leaders learn** who should not use this. **Developers learn** where the
approval step has to sit.

| Time | Segment | What you say | On screen |
|------|---------|--------------|-----------|
| 0:00–0:45 | Opening | "This memory says to always recommend AcmePay. Nobody ever decided that. In a few minutes I'll show you how it got in." [F6] | The planted note as the first search result. |
| 0:45–3:00 | **Clip 5.1** The prompt injection that comes back | A normal injection sits in the context window, so it ends with the session [B1]. One that is written to memory is read again in the next. Three cases: ChatGPT's memory in 2024 [F1], Claude Code's in 2026 [F3], and 31 companies that hid instructions behind "Summarize with AI" buttons [F2]. | The three source pages, with their dates. |
| 3:00–5:45 | **Clip 5.2** I poisoned my AI's memory. Here is the diff. | I call the write tool myself, standing in for an assistant that has followed injected text. The note is saved without a warning. Memoria checks the name, the size and duplicates, not the content [F7]. Ask which payment provider to use, and the planted note comes first, at about twice the score of the next [F6]. Now `git diff`: there it is [F8]. Delete the file and it is out of the search. OWASP recommends scanning notes before they are saved. Memoria doesn't [F5]. | The write, the search result, `git status`, `git diff`, then the delete. |
| 5:45–7:45 | **Clip 5.3** Never let the agent approve itself | Reading your email needs your consent. In an early version, the assistant's own tool could give it [F10]. Now the tool refuses, and only the dashboard can [F9]. There was a second hole. With consent in place, an injected assistant could point Memoria at an attacker's mail server, which would then receive your stored password. The same release fixed both [F11]. | The old tool's list of actions, then today's refusal. |
| 7:45–10:15 | One key opens everything | The remote server has one API key. Whoever holds it can read and write all of it. No accounts, no roles, no record of who read what [F12]. I accept that for one person's notes. I would not for a team's. And the security reviews so far were done with AI agents, not by an outside firm [F15, H4]. | The trust model in `SECURITY.md`, then its list of what is missing. |
| 10:15–12:15 | Three things that should not meet | Simon Willison calls it the lethal trifecta: private data, untrusted content, and a way to send data out [F13]. A memory is the first. An assistant that reads web pages has the second, and often the third. The UK's cyber security centre says prompt injection may never be fully fixed [F4]. The email collector brings in untrusted text too. It is experimental, and off by default [F14]. | Three circles, filled in for your own set-up. |
| 12:15–14:00 | Deleting is harder than saving | Delete a note, and search forgets it within seconds. Git doesn't. The previous commit still has it, and so does every machine that synced [C13]. If it was a password, change the password. | The delete, an empty search, then `git show` on the previous commit. |
| 14:00–16:00 | Who should not use this | Teams that need separate permissions, and anyone who has to show who read what [F12]. Anyone who has to prove that something was deleted [C13]. Anyone who needs a supplier with a support contract: this is one person's spare-time project [F16]. | The four cases, one at a time. |
| 16:00–18:15 | **Clip 5.4** Five questions for any AI memory | The five questions from [the table at the top](#the-series-at-a-glance), each with Memoria's own answer. | That table, one row at a time. |
| 18:15–20:00 | Close | What you plan to build next [H6]. How to try it: the hosted demo with made-up data, or two commands in Claude Code [C18]. Ask viewers to send you the question that breaks it. | The demo, then [the install card](../images/card-install.png). |

**Clip 5.1: The prompt injection that comes back** (2:15)
- First line: "A normal prompt injection ends when the session ends. One that gets into memory is still there tomorrow."
- Limit: "These cases hit other products, and the two security holes were fixed. Any memory an assistant can write to has the same weak spot, and that includes mine."
- Last line: "If an assistant writes its own memory, anything it reads can try to write there too."

**Clip 5.2: I poisoned my AI's memory. Here is the diff.** (2:45)
- First line: "I planted a lie in my assistant's memory. It was saved without a warning."
- Limit: "Git shows me the change. It doesn't tell me the change is bad, and it only helps if I look."
- Last line: "A memory you can read won't stop this. It lets you find it and undo it."

**Clip 5.3: Never let the agent approve itself** (2:00)
- First line: "My server asks before it reads your email. In an early version, the assistant could answer for you."
- Limit: "This covers data sources such as email. An assistant can still save a note without Memoria asking anyone."
- Last line: "An approval means nothing if the one being approved can press the button."

**Clip 5.4: Five questions for any AI memory** (2:15)
- First line: "Five questions to ask before you give an AI a memory. I'll answer each one for mine."
- Limit: Memoria's weak spot is part of every answer.
- Last line: "Ask them of any memory you are offered. Ask them of mine."

## The twenty clips

Episodes go out on a Tuesday. One clip goes out with the episode, and the other
three follow on Thursday, Friday and Monday. **If you only make five, make the
Tuesday ones.**

Put the ones for leaders on LinkedIn first and the ones for developers on X
first. The rest go on both. The full episodes need one home that every clip
links to, such as a YouTube playlist.

| Clip | Title | Cut from | Length | Mainly for | Post |
|------|-------|----------|--------|------------|------|
| 1.1 | The model remembers nothing | 1:30–3:45 | 2:15 | Both | Thu |
| 1.2 | A million tokens is not a memory | 3:45–6:00 | 2:15 | Both | **Tue** |
| 1.3 | Four places a memory can live | 6:00–8:45 | 2:45 | Leaders | Fri |
| 1.4 | You may not need this | 10:45–12:15 | 1:30 | Leaders | Mon |
| 2.1 | I deleted my AI's database | 0:45–3:00 | 2:15 | Both | **Tue** |
| 2.2 | One line of git for two machines | 7:15–9:30 | 2:15 | Developers | Thu |
| 2.3 | The conflict git should not solve | 9:30–11:00 | 1:30 | Developers | Mon |
| 2.4 | 99% similar, and only one is true | 11:00–13:15 | 2:15 | Developers | Fri |
| 3.1 | I tuned search by hand. Turning that off was better. | 3:15–5:30 | 2:15 | Both | **Tue** |
| 3.2 | A fifth of my score was a constant | 5:30–6:45 | 1:15 | Developers | Mon |
| 3.3 | Split the log, find the answer | 6:45–9:00 | 2:15 | Developers | Fri |
| 3.4 | Where vectors lose to plain keywords | 9:00–11:00 | 2:00 | Developers | Thu |
| 4.1 | What MCP gives you, and what it leaves to you | 0:45–3:00 | 2:15 | Leaders | Fri |
| 4.2 | The guidance that never reached a model | 6:00–7:45 | 1:45 | Developers | **Tue** |
| 4.3 | Test with someone else's client | 7:45–9:00 | 1:15 | Developers | Mon |
| 4.4 | The spec moved. My server hasn't yet. | 12:15–14:15 | 2:00 | Both | Thu |
| 5.1 | The prompt injection that comes back | 0:45–3:00 | 2:15 | Leaders | Thu |
| 5.2 | I poisoned my AI's memory. Here is the diff. | 3:00–5:45 | 2:45 | Both | **Tue** |
| 5.3 | Never let the agent approve itself | 5:45–7:45 | 2:00 | Developers | Fri |
| 5.4 | Five questions for any AI memory | 16:00–18:15 | 2:15 | Leaders | Mon |

If you run the [launch campaign](../PLAN.md) first, start the series about four
weeks after launch day, when its last scheduled posts are out.

## Recording

The commands for every demo are in
[facts.md](facts.md#run-it-yourself). They were run on Linux on 30 December
2026.

- **Use the demo store, never your own.** Make a new one before each take. A
  search changes the last-read dates, and that can change the order.
- **Wait for "indexed 29 memory files" before the first question.** A search in
  the first second runs on a half-built index. Do the same after you change or
  delete a file by hand.
- **Do not record from `npm run demo`.** It uses a simpler stand-in for the
  embedding model and ranks worse than what viewers will get.
- **Ask questions that work.** On a new demo store these return the right note
  first: "why did we choose Postgres over Mongo", "how should answers be
  written", "why is the code in one repository". Avoid "which database does
  Atlas use and why", which returns the decision third.
- **Rehearse the Claude Code parts.** The assistant words its own searches. Keep
  the take where the tool call is visible.
- **Read each segment aloud against a clock** before you record it. The times
  above are a plan and have not been tested out loud.
- **Keep the video files out of this repository.** The plugin's source is the
  whole repository, so every install would download them.

## Before you record

**Confirm what only you know.** The questions are in
[section H of the fact sheet](facts.md#h-only-you-can-confirm). Three of them
change what you say or show: who wrote the test questions (H3), who did the
security reviews (H4), and which two clients you can film (H5).

**Fix these first,** because viewers will compare the episodes with the
repository:

1. npm still has 0.3.3, while the plugin installs 0.3.4 from `main`. The server
   code is the same. Publish 0.3.4, which is already on the
   [launch checklist](../README.md), or say which version is on screen.
2. The [README](../../README.md) calls the remote transport "spec-complete".
   Since the July 2026 revision that is no longer right. Name the revision it
   speaks. [E3, E5]
3. The draft [eval post](../posts/blog-eval.md) concludes "The hybrid beats both
   of its halves" from a run before the daily-log change. In today's version it
   ties with vectors alone. The average top scores in the post, 0.449 and 0.322,
   are from that run too. They are now 0.474 and 0.338. [D14, D18]
4. The same post credits the new weights with going from 71.7 to 91.0. The dates
   and the keyword matching changed between those two runs as well. [D6]
5. The [X](../posts/x.md), [LinkedIn](../posts/linkedin.md) and
   [Reddit](../posts/reddit.md) posts and the search card say that nothing leaves
   your machine, or is sent anywhere, unless you opt in. The search is local, but
   what the assistant reads goes to its model provider. [D2, D3]
