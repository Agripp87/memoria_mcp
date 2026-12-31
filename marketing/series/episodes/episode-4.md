# Episode 4: Which assistants can use it?

Length: 18:36. Captions: [`episode-4.srt`](episode-4.srt).

## Text for under the video

```text
Three assistants from three companies, one folder. What MCP gives each of them, what the model really gets to see, and what the protocol's July 2026 revision changes.

Episode 4 of 5. Clara and Ben are AI voices, reading a script. The Memoria project makes this series, and it shows its own server: Memoria 0.3.3, run on 31 December 2026.

Every claim has a line in the fact sheet, with its source or the command that was run:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/facts.md
Transcript:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/episodes/episode-4.md
Memoria, open source:
https://github.com/Agripp87/memoria_mcp

Chapters
0:00 Three assistants, one folder
0:29 Today's question
1:10 What MCP gives you, and what it leaves to you
2:57 One folder, three assistants
5:30 The note that never arrived
6:57 Test with someone else's client
8:12 How to look for yourself
9:49 What a login adds
12:06 The side door
13:58 The spec moved. This server hasn't yet.
15:42 What still differs
17:39 The question to take with you

Pages quoted
Anthropic, announcement of MCP: https://www.anthropic.com/news/model-context-protocol
Anthropic, donation of MCP: https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation
MCP blog, 28 July 2026: https://blog.modelcontextprotocol.io/posts/2026-07-28/
MCP blog, release cycle: https://blog.modelcontextprotocol.io/posts/mcp-release-cycle/
Claude connector docs: https://claude.com/docs/connectors/building
Anthropic docs, tool use: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
```

## Clips

| Clip | Title | Length | In the episode | First line |
|------|-------|--------|----------------|------------|
| 4.1 | What MCP gives you, and what it leaves to you | 1:47 | 1:10 | MCP lets one memory serve several AI assistants. It doesn’t make them use it in the same way. |
| 4.2 | The note that never arrived | 1:27 | 5:30 | This server had a note for AI assistants, on how to use its memory. We tried three of them, and the model never got it. |
| 4.3 | Test with someone else's client | 1:16 | 6:57 | One word in one tool could have broken every request from another company’s assistant. |
| 4.4 | The spec moved. This server hasn't yet. | 1:44 | 13:58 | MCP changed in July 2026, and this server doesn’t speak the new version. Here’s why it still works, and why it still has to move. |

## Transcript

A code such as [C3] is a row of the [fact sheet](../facts.md).

### 0:00 Three assistants, one folder

**Clara:** One assistant writes a decision down. Two others, from two other companies, find it. And nobody copied anything. [E8]

**Ben:** That part works. What didn’t work was harder to see. The server had a note for the model, on how to use this memory. We tried three assistants with the old version, and none of them had passed it on. [E9]

**Clara:** And was there an error?

**Ben:** No. Everything looked fine.

### 0:29 Today's question

**Clara:** This is Five Questions for Any AI Memory. I’m Clara, that’s Ben. We’re AI voices, and we’re reading a script. Every claim has a line in a public fact sheet, and the link is under the video.

**Ben:** Our example is Memoria, an open-source memory server for AI assistants. The Memoria project makes this series.

**Clara:** Today’s question: which assistants can use it?

**Ben:** And how was that tested. First, what the protocol does for you, and what it doesn’t. Then the note that got lost. Then what changes when the server isn’t on your own machine. And at the end, a date you should ask for.

### 1:10 What MCP gives you, and what it leaves to you

**Clara:** MCP lets one memory serve several AI assistants. It doesn’t make them use it in the same way.

**Ben:** MCP is the Model Context Protocol. Anthropic announced it in November 2024, and in December 2025 it went to a fund under the Linux Foundation. ChatGPT, Cursor, Gemini, Microsoft Copilot and Visual Studio Code have adopted it. [E1, E2]

**Clara:** And what does it give me?

**Ben:** Two things that used to be different everywhere. One way to ask a server which tools it has, and one way to call them. Memoria, an open-source memory server for AI assistants, answers with 17 tools. Search, read, write, and so on. [E11]

**Clara:** And what does it leave to me?

**Ben:** More than you’d think. Whether the model calls a tool at all. Anthropic’s documentation says that Claude decides that on each turn. Whether somebody asks you first. Codex asks before each call, unless you change that. And how much of the list the model gets to see. [E19, E17]

**Clara:** Doesn’t it get all of it?

**Ben:** We checked. We put a small program in the place of the model. It writes down what each client sends. Gemini CLI sent all 17 tools, with their full descriptions. Claude Code sent the 17 names. And Codex CLI sent one line about the server, and none of the tools. With those two, the model has to look a tool up before it can use it. [E11]

**Clara:** The same server, and each of the three does it in its own way.

**Ben:** And that’s three clients on one day, without a real model behind them. The next version can do it differently again. [E8]

**Clara:** So what do I do with that?

**Ben:** Connecting is the protocol’s job. Checking that it works is yours.

### 2:57 One folder, three assistants

**Clara:** Then let’s see it work.

**Ben:** One folder of notes, on one machine. And three clients. Claude Code from Anthropic, Codex CLI from OpenAI, and Gemini CLI from Google. Each of them starts its own server, and all three servers work on the same folder. [E8, E20]

**Clara:** And which models are behind them?

**Ben:** None. The small program is in their place again. We call it the stand-in. It makes the one tool call that we tell it to make, and it keeps a copy of everything it was sent. So this shows that the parts fit together. It doesn’t show that a model would have thought of searching. [E8]

**Clara:** Good. Go ahead.

**Ben:** We tell Codex to write a decision down: failed webhooks are tried again for 24 hours, and then we stop. It calls the write tool, and there’s a new file in the folder. [E8]

**Clara:** And that’s a plain text file.

**Ben:** Like all the others. Now Claude Code. “How long do we keep retrying a failed webhook?” It’s the first result. The same question in Gemini CLI. First again. [E8]

**Clara:** And nobody exported anything.

**Ben:** No. There’s one folder, and they all read it.

**Clara:** And if I switch to a different assistant next year?

**Ben:** Then you add the server to the settings of the new one, and the notes stay where they are.

**Clara:** What if all three are open at the same time?

**Ben:** Then you have three servers on one folder. The first one holds a lock and does the background work. The others say so when they start, and they can still read and write. [E20]

**Clara:** And if two of them write at the same moment?

**Ben:** We tried that, too. Two servers on one folder. We send them 40 notes at once, 20 to each. All 40 are saved. And each server finds the notes that went to the other one. [E22]

**Clara:** Every time?

**Ben:** Every time we ran it. But those were 40 different notes. If both change the same note, only one version is left. And both servers had answered: “Written.” [E22]

**Clara:** So which assistants can I use this with?

**Ben:** Five are listed as tested. And that word doesn’t mean the same thing for each of them. Claude Code, Codex and Gemini CLI: you’ve just seen that, with the stand-in. claude.ai: the set-up is in the README, and we didn’t run it for this series. Cursor: somebody checked the start in a terminal, but not the tools screen in Cursor itself. [E8]

**Clara:** And the last line?

**Ben:** That’s Kimi Code. The documentation says: this should work, but nobody has run it. [E8]

**Clara:** I’d like to see that sentence more often.

**Ben:** It tells you more than a logo does.

### 5:30 The note that never arrived

**Clara:** This server had a note for AI assistants, on how to use its memory. We tried three of them, and the model never got it.

**Ben:** It’s Memoria, an open-source memory server for AI assistants. The note says when to search, and what’s worth writing down. Up to version 0.3.2, it went out in a field called “description”. That’s where a server says what it is. The field for instructions was empty. [E9]

**Clara:** And nobody noticed?

**Ben:** There was nothing to notice. The server started, all 17 tools were there, and there was no error. [E9]

**Clara:** So how do you find something like that?

**Ben:** At the other end. We put a small program in the place of the model, and it writes down what the assistant sends. This is Codex, with the old version. Here’s everything the model is told about this server: its name. [E9]

**Clara:** That’s all?

**Ben:** That’s all. It doesn’t see a tool until it looks for one. And this is the new version. There’s the note. At first, Codex only passes on about 250 characters. So the important part has to come first. [E9]

**Clara:** And the other two?

**Ben:** The same story. With the old version, none of the three passed the note on. With the new one, all three do. [E9]

**Clara:** So now the model does what it says.

**Ben:** It can. It’s still a suggestion, and there are more assistants than these three. [E9]

**Clara:** And for my own server?

**Ben:** Don’t stop at what your server sends. Check what the model receives.

### 6:57 Test with someone else's client

**Clara:** One word in one tool could have broken every request from another company’s assistant.

**Ben:** The tool belongs to Memoria, an open-source memory server for AI assistants. Each of its 17 tools comes with a schema. That’s the form that says which values it takes. And in version 0.3.2, one of them had the word “propertyNames” in it. [E10]

**Clara:** Is that a mistake?

**Ben:** No, it’s a normal part of JSON Schema. But the changelog says that some model APIs reject it. And we looked at what Gemini CLI sends to the model. It passes our form on, with that word in it. [E10]

**Clara:** So that one tool doesn’t work.

**Ben:** It’s worse than that. Gemini CLI sends all 17 tools in one request. If the API refuses one of them, it refuses the whole request. Even if you only asked about the weather. [E10, E11]

**Clara:** Did that happen to anybody?

**Ben:** We don’t know. It was found with a stand-in for the model, and it was never tried against Google’s own service. Since version 0.3.3, the word is gone. The tool takes the same values as before, so nobody lost anything. [E10]

**Clara:** And how do I find something like that in mine?

**Ben:** Your own client is the one test you’ve already passed. Run somebody else’s.

### 8:12 How to look for yourself

**Clara:** You keep talking about that small program. Can I have it?

**Ben:** It’s in the folder next to the fact sheet, and it’s about 60 lines long. All three clients let you change the address of the model. You put in the address of a little web server on your own machine. It answers the way a model would, and it saves every request to a file. [E23]

**Clara:** And the client doesn’t mind?

**Ben:** Two of them print an error, and then they carry on. But keep the name of a real model. We made one up at first, and Codex sent something quite different: all 17 tools, in full. [E23]

**Clara:** And what do I look for in there?

**Ben:** Three things. Is every tool there, or a way to find it? Is the server’s note there? And did the forms for the tools arrive the way you wrote them?

**Clara:** What surprised you?

**Ben:** The size. We asked one short question, 38 characters. The main request to the model was more than 50,000 bytes long. In all three. Most of that is the client itself: its instructions, and its own tools. In Gemini CLI, a bit more than a quarter of it was Memoria. In Claude Code, 2%. In Codex, half a percent. [E23]

**Clara:** Because those two leave the descriptions out.

**Ben:** Yes. They pay with an extra step, and Gemini CLI pays with space.

**Clara:** Anything I should be careful with?

**Ben:** Use a made-up key and an empty home folder. Then your own keys and settings stay out of that file. But read it before you share it. The path of your folder is in there, for one. And write down the version of the client. After the next update, all of this can look different. [E23]

### 9:49 What a login adds

**Clara:** So far, all of this was on one machine. What if I want it in the browser, in claude.ai?

**Ben:** Then nobody starts the server for you. It has to be running already, at an address that claude.ai can reach. And unless you limit that, so can anybody else.

**Clara:** So it needs a lock.

**Ben:** It does, and MCP uses OAuth for that. We’ll go through it one request at a time. The server is ours, and we play the client. First we just knock, without a token. 401. But the answer says where to find the sign-in details. [E12]

**Clara:** So a client can work out the rest by itself.

**Ben:** Here’s what it finds. One address to ask for a code, one to swap that code for a token, and one where a new client can register. [E12]

**Clara:** Then register.

**Ben:** We say that we’re called “demo”. And the server says: your ID is “memoria”. Every client gets the same one. And look at what’s not in the answer. There’s no secret. [E18]

**Clara:** Which secret?

**Ben:** Hold that thought. We ask for a code. Refused. The server wants a code challenge. That’s from a method called PKCE. We make up a long random value, and send only a fingerprint of it. Later we have to show the value itself. Then a stolen code is no use to anybody else. So we ask again, with the fingerprint. And there’s our code. [E12]

**Clara:** Wait. Where was the login page?

**Ben:** There wasn’t one.

**Clara:** Anybody can get this far?

**Ben:** By default, yes. And now it gets interesting. We take the code to the token address, without the secret. “Invalid client.” And with the secret, and our random value. There’s the token. It’s good for 24 hours. [E13, E12]

**Clara:** So everything before that was politeness, and the secret is the lock.

**Ben:** That’s about it. You paste it into claude.ai once, when you add the connector. And whoever else has it is in. So treat it like a password. The project’s security page says the same. [E13]

**Clara:** And the clients in a terminal? Do they have to do all that?

**Ben:** No. They can send one fixed key instead. That’s a single line in their settings. And that key opens everything as well. What that means for a company is in episode five. [E24]

### 12:06 The side door

**Clara:** That’s a bit thin. One secret, and no person in between?

**Ben:** There’s a setting for that. With it, somebody has to approve before the server hands out a code. [E13]

**Clara:** And does it work?

**Ben:** Today, yes. For about two weeks in October, it didn’t. [E14]

**Clara:** Tell me.

**Ben:** The setting came into the code on 13 October. We took the code from that time and switched the setting on. We ask for a code. “Authorization requires operator approval.” Good. [E14]

**Clara:** So it works.

**Ben:** There’s a second way to get a token. It’s meant for programs that run without a person, and it only needs the secret. So we try that one. And there’s a token. [E14]

**Clara:** So the front door asks for approval, and the side door doesn’t.

**Ben:** And the setting was made for the day when the secret leaks. [E13, E14]

**Clara:** What about the person who’s supposed to approve?

**Ben:** They couldn’t. The sign-in starts on another website, claude.ai. And coming from there, the browser held back the cookie that proves who they are. [E14]

**Clara:** So it kept out the right person, and let in the wrong one. And there was no test?

**Ben:** There was a test, and it passed. It put the cookie in by hand. And there was a third problem: if you started the server with Docker Compose, the setting never reached it. So it was off, and nothing told you. [E14]

**Clara:** One setting, and three ways for it not to work.

**Ben:** All three were fixed before the next npm release, so no published package had them. But the code was on GitHub, and that’s where the Docker Compose file comes from. This is the same request today. Refused, as long as the approval step is on. [E14]

**Clara:** How would I have found that?

**Ben:** By trying it from outside, on the server that’s running. Write down each way there is to get a token. Then switch the approval on, and try them all. In a real browser, too.

### 13:58 The spec moved. This server hasn't yet.

**Ben:** MCP changed in July 2026, and this server doesn’t speak the new version. Here’s why it still works, and why it still has to move.

**Clara:** And which server is that?

**Ben:** Memoria, an open-source memory server for AI assistants. The versions of MCP are dates. The current one is from 28 July 2026. Ask Memoria for that one, and it answers with the one before, from November 2025. [E3, E5]

**Clara:** What’s the difference?

**Ben:** A big one, for a server. The greeting at the start of a connection is gone. So is the header that holds a session together. And the way Memoria lets new clients register is on its way out. [E3]

**Clara:** Then why does it still work?

**Ben:** Because clients can go back a version. We took the official library for TypeScript, and told it: the newest version, or an older one if you have to. It connected with the November version, and listed all 17 tools. Then we told it: only the newest. And it refused. [E6]

**Clara:** So it works as long as the other side is patient.

**Ben:** Yes. And for signing in, Claude’s own documentation lists three versions. The newest of them is November 2025. [E7]

**Clara:** Then why bother?

**Ben:** Because of that registration. The project behind MCP says the old way “will be removed in a future version”. The next version is planned for 30 March 2027. That’s too early, because MCP gives at least twelve months’ notice. After July 2027, it can go. [E3, E4]

**Clara:** And if I’m watching this next summer?

**Ben:** Then check it again. All of this was true on the date on your screen.

**Clara:** So when a product says it supports MCP, ask for the date.

### 15:42 What still differs

**Clara:** Say I use three assistants with one memory. What will I trip over?

**Ben:** Sync, for one. The scripts that carry your notes between two machines run by themselves only with the Claude Code plugin. For the others, you schedule them yourself. [E16]

**Clara:** What else?

**Ben:** Who asks you. Codex asks before each call. And when it runs without a person, it refuses, unless you’ve allowed it. Gemini CLI switches the server off in every folder that you haven’t marked as trusted. [E17]

**Clara:** I don’t mind that.

**Ben:** No, that’s sensible. You just have to know, or you’ll look for a bug. And then there’s the price. In Gemini CLI, 17 tools are 15 kilobytes. And they go along every time it asks the main model. [E11, E23]

**Clara:** Can I switch some off?

**Ben:** In some clients, yes. Cursor lets you do it one by one. And here’s one that we found while we made this episode. We let the server start 12 seconds late. Gemini CLI waited for it. Claude Code didn’t, but it told the model that the server was still starting. And Codex went ahead, and told nobody. For Codex, one second late was enough. [E8, E21]

**Clara:** Nobody? Not even me?

**Ben:** This is what’s on the screen at the end. There’s a question, and an answer. We ran it from a script, without a person. And then nothing tells you that the memory wasn’t there. [E21]

**Clara:** That’s the lost note again.

**Ben:** The same kind of problem. It doesn’t fail, it’s just not there. In Codex, one line in the settings changes that. With “required”, it waits. And if the server doesn’t come, it stops and says so. [E21]

**Clara:** And how do I notice, in general?

**Ben:** With a fact that nobody can guess. Tell one assistant: “The office plant is called Gerald.” Then open the other one, and ask for the name of the plant.

**Clara:** And if it doesn’t know Gerald?

**Ben:** Then something between those two isn’t working. And you found out before it mattered.

### 17:39 The question to take with you

**Clara:** So, the question to take with you. Which assistants were tested, how, and on which version?

**Ben:** For Memoria: Five are listed. We ran three of them for this episode, with a stand-in for the model. And it speaks MCP from November 2025. That’s one version behind. [E5, E8]

**Clara:** And when I ask somebody else?

**Ben:** Three things. Which assistants have you run this with, and how? Which version of MCP? You want a date. And what does the model get to see?

**Clara:** And if they show me a wall of logos?

**Ben:** Then pick yours, and ask them to run it while you watch.

**Clara:** Next time, the last question. What if someone else writes to it?

**Ben:** We planted a false note in this memory. It was saved without a warning. And when we asked, it came first. [F6]

**Clara:** The fact sheet, the commands and the full transcript are linked below. Thanks for watching.
