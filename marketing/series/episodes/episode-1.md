# Episode 1: Why does my assistant forget?

Length: 18:43. Captions: [`episode-1.srt`](episode-1.srt).

## Text for under the video

```text
A model remembers nothing between two calls. Where can a memory live instead, and when don't you need one at all? With a decision that is written down on a laptop and found on a desktop.

Episode 1 of 5. Clara and Ben are AI voices, reading a script. The Memoria project makes this series, and it shows its own server: Memoria 0.3.3, run on 31 December 2026.

Every claim has a line in the fact sheet, with its source or the command that was run:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/facts.md
Transcript:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/episodes/episode-1.md
Memoria, open source:
https://github.com/Agripp87/memoria_mcp

Chapters
0:00 Two machines, one question
0:28 Five questions
1:48 The model remembers nothing
3:41 A million tokens is not a memory
5:40 Four places a memory can live
7:39 Why not just CLAUDE.md?
9:18 You may not need this
10:36 One decision, two machines
14:44 What this does not fix
16:47 What to do on Monday
17:44 The question to take with you

Pages quoted
Anthropic docs, working with messages: https://platform.claude.com/docs/en/build-with-claude/working-with-messages
Anthropic docs, context windows: https://platform.claude.com/docs/en/build-with-claude/context-windows
openai 7.83.0: https://www.npmjs.com/package/openai
Claude Code docs, memory: https://code.claude.com/docs/en/memory
Claude help centre: https://support.claude.com/en/articles/11817273-using-claude-s-chat-search-and-memory-to-build-on-previous-context
```

## Clips

| Clip | Title | Length | In the episode | First line |
|------|-------|--------|----------------|------------|
| 1.1 | The model remembers nothing | 1:53 | 1:48 | Here are two calls to the same model, a minute apart. The first one says which database a project uses. The second one asks. |
| 1.2 | A million tokens is not a memory | 1:59 | 3:41 | Most Claude models can take in a million tokens at once. So why would anyone still need a memory? |
| 1.3 | Four places a memory can live | 2:00 | 5:40 | When a product says its AI has a memory, there are four places it could mean. Take us through them. |
| 1.4 | You may not need this | 1:17 | 9:18 | Memoria is an open-source memory server for AI assistants. Here is when you should not install it. |

## Transcript

A code such as [C3] is a row of the [fact sheet](../facts.md).

### 0:00 Two machines, one question

**Clara:** Two machines, one question. What does the job queue run on? The laptop finds the answer straight away. Postgres, decided today. The desktop comes back with a coffee appointment. [C17]

**Ben:** Nobody made a mistake. The decision was written down on one machine, and the other one was never told. By the end of this episode it will know, and you’ll have seen how it found out.

### 0:28 Five questions

**Clara:** This is Five Questions for Any AI Memory. Five episodes, and each one gives you a question you can put to any product that says its AI remembers. I’m Clara. I ask what a tech lead would ask.

**Ben:** I’m Ben. I answer from the code and from test runs. And something you should know right away: we’re both AI voices, reading a script. So please don’t take our word for anything. Every claim in this series has a line in a public fact sheet, with its source. The link is under the video.

**Clara:** And who’s behind the series?

**Ben:** The Memoria project. Memoria is an open-source memory server for AI assistants, and it’s our example all the way through. So assume we like it. The rule we work under is that the limit comes right after the claim.

**Clara:** I’ll hold you to that. So what are the five?

**Ben:** Where does the memory live, and what puts it back in front of the model? Can I read it, correct it, and leave with it? What does it score, on whose data, and against what? Which assistants were tested with it, how, and on which version of the protocol? And who can write to it, and how would I find out?

**Clara:** And at the end of each episode, Memoria has to answer its own question.

**Ben:** With the weak spots included. Today is the first one. Why does my assistant forget?

### 1:48 The model remembers nothing

**Ben:** Here are two calls to the same model, a minute apart. The first one says which database a project uses. The second one asks.

**Clara:** And the second one can’t answer.

**Ben:** It can’t. Look at what’s in it. One message: which database do we use? The word Postgres was in the other call, and nothing connects the two. Anthropic’s own documentation says it in one sentence. “By default, the Messages API is stateless, so you send the full conversation history with each request.” [A1]

**Clara:** Stateless. Say that for the people who don’t write software.

**Ben:** It starts from zero every time. What it knows about your private project is what you put in that call. If it isn’t in there, the model doesn’t have it.

**Clara:** But I use a chat app, and it knows what I said five minutes ago.

**Ben:** Because the conversation gets sent again. You write a second message, and your first one goes along with it. You write a third, and everything before it goes too, including the model’s own answers. It feels like a memory. It’s a transcript that keeps getting read from the top. [A1]

**Clara:** Every single time?

**Ben:** Every time you press enter, for as long as it all fits. That’s why a long chat and a short chat feel the same to you, and are a very different amount of reading for the model.

**Clara:** Is that how every AI service works?

**Ben:** It’s the default in Claude’s API. Some services can keep the conversation for you. OpenAI’s Responses API can store a response, and your next call points back to it. And products build memory features on top. Either way, it’s stored outside the model. [A6]

**Clara:** So nothing I say changes the model itself.

**Ben:** Not while you’re talking to it. What changes is the text that gets put in front of it.

**Clara:** So when a product says it remembers you, ask where that is written down.

### 3:41 A million tokens is not a memory

**Clara:** Most Claude models can take in a million tokens at once. So why would anyone still need a memory? [A2]

**Ben:** Start with what that number measures. It’s the context window, and the documentation defines it as all the text a language model can reference when generating a response. So your instructions are in there. The conversation so far. Every file it opened, and everything its tools sent back. And the answer it’s writing. [A7]

**Clara:** And there’s a lot of room. So put everything in. Every decision, every note, all of it.

**Ben:** You could, and you’d meet two problems. The first one is that it gets cleared. From the Claude Code documentation: “Each Claude Code session begins with a fresh context window.” A bigger window is a bigger desk. It’s still empty the next morning. [B1]

**Clara:** So I’d have to load everything again, every morning.

**Ben:** Somebody has to, or something does it for you. And then you meet the second problem. A full window isn’t read as well as a short one. Anthropic’s documentation, word for word: “As token count grows, accuracy and recall degrade, a phenomenon known as context rot.” [A3]

**Clara:** And that’s the vendor’s own documentation.

**Ben:** It is. The same page as the million tokens. The next sentence is the useful one. “This makes curating what’s in context just as important as how much space is available.” [A3]

**Clara:** How bad does it get?

**Ben:** How much a full window hurts depends on the model and the task, so I won’t give you a number. If it matters to you, measure it. Take a question you know the answer to, and ask it with a short context and with a very long one.

**Clara:** Then the window isn’t competing with a memory at all.

**Ben:** They do different jobs. One is about size, the other is about time. The window decides what the model can read now. Memory decides what is still there tomorrow.

### 5:40 Four places a memory can live

**Clara:** When a product says its AI has a memory, there are four places it could mean. Take us through them.

**Ben:** One: the weights. That’s what the model picked up in training. You didn’t write it, and with a hosted model you can’t correct one fact in it. [A5]

**Clara:** So if it learned something wrong about my product, it stays wrong.

**Ben:** In that model, yes. You can only work around it, by putting the right answer in front of it. Which is place two, the context window. You and your tools fill it, the model reads it on every turn, and fixing a mistake is easy. You just say so. But it’s gone when you start a new session. [B1]

**Clara:** Three?

**Ben:** An instruction file. In Claude Code it’s called CLAUDE.md. A person writes it, it’s read at the start of every session, and if something in it is wrong, you edit the file. The documentation says to aim for under 200 lines. [B4]

**Clara:** Why so short?

**Ben:** Because all of it goes into the window, every time, whether today’s work needs it or not. So there’s a fourth place. A store outside the model: a database, a service, or a folder of notes. It’s only read when something searches it, so it can grow for years.

**Clara:** And the catch?

**Ben:** You just heard it. Something has to search, and the search has to find it.

**Clara:** Where does Memoria sit?

**Ben:** In the fourth place. It’s an open-source memory server, and its store is a folder of Markdown files on your disk. To fix a mistake, you edit the file. [C1, C2]

**Clara:** And real products fit neatly into one of the four?

**Ben:** No. This is our own way of sorting them, and products mix. Claude Code’s built-in memory loads an index when a session starts, and the documentation says Claude reads the other files “on demand”. That’s partly the third place and partly the fourth. [A5, B2, B6]

**Clara:** So the label on the box doesn’t tell me much. Where it lives does. It tells you how big it can get, and who can fix a mistake in it.

### 7:39 Why not just CLAUDE.md?

**Clara:** Let me push on number three. I already have a CLAUDE.md. It’s one file, it’s in the repository, everybody on the team can read it. Why isn’t that enough?

**Ben:** For rules, it is. Keep it. “Run the tests before you commit.” “We use tabs.” You want those in front of the model every single time.

**Clara:** And what doesn’t belong in there?

**Ben:** Decisions. A team makes them all the time, and every one of them has a reason. Why Postgres and not Mongo. What we gave up. What would make us change our minds. You need each one rarely, and you never know when.

**Clara:** And if I put them all in the instruction file, I’m past 200 lines pretty soon.

**Ben:** And then you start cutting. It’s tempting to keep the rule and cut the reason, because the rule is shorter. But the reason is what tells you when the rule has stopped making sense.

**Clara:** So rules go in the file that’s always read, and decisions go in the place that gets searched.

**Ben:** That’s the split. And this is what the second place looks like. It’s Memoria’s demo store, 29 files of made-up notes. Decisions. Feedback on how somebody likes to work. Projects, references, and a log for each day. [C1, C3]

**Clara:** And how much of that does the model see when a session starts?

**Ben:** None of it. It gets a list of tools it can call, and a short note on when to use them. If it never calls one, it never sees a word of this. [E9]

**Clara:** That sounds like a problem.

**Ben:** It’s the first limit on the list, and we’ll get to it. Before that, the more useful question is whether you need any of this at all.

### 9:18 You may not need this

**Ben:** Memoria is an open-source memory server for AI assistants. Here is when you should not install it.

**Clara:** That’s an unusual way to start.

**Ben:** It saves everybody time. If you work in one repository, on one machine, with one assistant, the memory you already have is probably enough. Claude Code keeps its own notes. The documentation says that’s on by default in local sessions, and kept per repository. They sit in a folder on that machine, by default in your home directory. [B2, B3]

**Clara:** And if I mostly use the chat app?

**Ben:** Then claude.ai has a memory too. It’s on by default on Free, Pro, Max and Ultra, and you can review it and edit it in the settings. [B5]

**Clara:** Fine. So who does need a separate store?

**Ben:** Three cases. You work on more than one machine, and they should know the same things. You use more than one assistant, and they should share one memory. Or you want a history: what changed, when, and a way to undo it.

**Clara:** These features change all the time, though. By the time somebody watches this, half of it could be different.

**Ben:** It could. We checked the documentation on the date you see on screen, so check it again on yours.

**Clara:** And if none of those three is your problem, keep what you have.

### 10:36 One decision, two machines

**Clara:** Back to the two machines from the start. One has the answer, one doesn’t. Show me the whole path.

**Ben:** A word on what you’re about to see. Everything you see in a terminal was run for this episode, on made-up notes. And there’s no chat in it. We call the memory server’s tools directly, so you see exactly what an assistant would get back.

**Clara:** Because a chat would dress it up.

**Ben:** And because then you can run it yourself. The commands are in the fact sheet. First question, on the laptop: why did we choose Postgres over Mongo? And the first result is the decision, with a score of 0.604. [C16]

**Clara:** What’s that number made of?

**Ben:** Mostly how well the text matches the question, plus a little for how recent and how important the note is. Episode three takes it apart. What I’d look at here is the line above the score. It’s a file name.

**Clara:** So this is the memory. That’s all it is.

**Ben:** That’s all it is. A short header: a type, an importance from 1 to 10, some dates, some tags. Then plain Markdown. The context, the decision, the trade-offs. [C1]

**Clara:** I like the last line. “Revisit if write volume 100 times.”

**Ben:** That’s the line I’d want under every decision. Now something new happens. The team decides that the job queue moves to Postgres too, and somebody tells the assistant to remember it. An assistant would call the write tool here. We call it ourselves. And it’s written. One file in the decisions folder.

**Clara:** On the laptop. The desktop still has no idea.

**Ben:** Here’s the desktop. What do we use for the job queue? And this is the coffee appointment from the start. A calendar entry from December 16th, with a relevance of 0.22.

**Clara:** Which means what?

**Ben:** That it’s a bad match. But look at how it’s presented: result number one. Nothing on that screen says “I don’t know”. The search hands back the closest thing it has, and the model has to notice that it’s no good. That gets its own segment in episode three. [D18]

**Clara:** All right. How does the desktop find out?

**Ben:** Not through a server in the middle. There’s a git repository in the middle. The laptop commits the new file and pushes it. The desktop pulls. That’s the whole mechanism. [C15]

**Clara:** And I have to remember to do that?

**Ben:** In Claude Code, with the plugin installed, the pull runs when a session starts, and the push runs after the assistant stops. By default, at most once every 15 minutes. So it isn’t live. If you get up and walk to the other desk, the note may not be there yet. [C15]

**Clara:** And with another assistant?

**Ben:** Then you schedule two shell scripts yourself. They’re the two scripts we just ran. Same desktop, same question, after the pull. First result: the job queue decision, 0.622. It was written on the other machine. [E16, C17]

**Clara:** So it knows.

**Ben:** And if you open the folder, it’s a file like any other. A short header, and one sentence. If that sentence is wrong, you fix it in an editor, on either machine, and the fix travels the same way. [C1, C2, C15]

**Clara:** But you’d still say the desktop knows, and not the model.

**Ben:** The desktop knows. The model doesn’t know anything yet. It would get these few lines of text back from the search, and it would read them, and then it could answer. That’s the second half of today’s question. Where does it live? In a file. What puts it in front of the model? A search result.

**Clara:** And my notes went through whose cloud?

**Ben:** Whichever git remote you chose. A private repository, a box in the office, that’s up to you. But two things to be clear about. Whoever can push to that remote can change your memory. And whatever the assistant reads back goes to whoever runs the model, like any other text in the conversation. [C15, D3]

**Clara:** So I wouldn’t say that nothing leaves my machine.

**Ben:** No. Please don’t say that.

### 14:44 What this does not fix

**Clara:** Now the list I’ve been waiting for. What does this not fix?

**Ben:** Five things. One. The model has to decide to search. Nothing in Memoria forces it to. If it doesn’t ask, the note might as well not exist.

**Clara:** Can I make it ask?

**Ben:** You can put a line in your instruction file. The server also sends every client a note about when to search, and that’s a suggestion. Episode four has the story of how that note went to the wrong address. [E9]

**Clara:** Two?

**Ben:** It can search, get the right note, and ignore it. It’s text in a window, next to a lot of other text.

**Clara:** I’ve met people like that.

**Ben:** Three. The search can be wrong. The project has a test for that, with 144 questions, and we’ll show you some it gets completely wrong. That’s episode three. [D4, D19]

**Clara:** And four is the one that worries me.

**Ben:** Four. Somebody else can write to it. If an assistant can save a note, then text that fools the assistant can save one too. Next week’s session reads it as if you’d written it. That’s episode five. [F6]

**Clara:** And the last one?

**Ben:** Five, and it’s the easiest one to get wrong. The model hasn’t learned anything. It’s the same model as before. You’ve put better text in front of it.

**Clara:** So when somebody says “it knows our codebase now”...

**Ben:** Then it has read something about your codebase, recently. That’s useful. It’s just a different sentence.

**Clara:** Is there another way to solve the first one? A product could push the memories in without waiting to be asked.

**Ben:** Some do. Claude Code’s built-in memory loads up to the first 200 lines of its index at the start of every session. So you don’t depend on a search. What you pay is space in the window, every time, for lines you may not need today. Loaded at the start: always there, so it has to stay small. Searched when needed: it can be large, and it can be missed. [B2]

**Clara:** So neither one is free.

**Ben:** Neither one is free. And if somebody shows you a memory with no limits, ask which of the two they’ve left out.

### 16:47 What to do on Monday

**Clara:** Say I’ve watched this far, and I don’t want to install anything yet. What do I do on Monday?

**Ben:** First, look at the memory you already have. In Claude Code it’s normally a folder called memory, under .claude, projects, in your home directory. Open the files, and read what it wrote down. [B3]

**Clara:** And if it wrote down something wrong?

**Ben:** Then you’ve just found out why it matters that you can read it. That’s the next episode, by the way. Second, find one decision that you’ve had to explain twice. Ask yourself whether one line in the instruction file would have covered it. If it would, write the line, and you’re done.

**Clara:** And if it wouldn’t?

**Ben:** Then go back to the three cases. Several machines, several assistants, or a history you can undo. If one of them is yours, you know what you’re looking for, and you know what to ask.

**Clara:** And if somebody asks that question about Memoria?

**Ben:** Then they should. So let’s do it.

### 17:44 The question to take with you

**Clara:** So here’s the question to take with you. Where does the memory live, and what puts it back in front of the model?

**Ben:** Memoria’s answer: in Markdown files on your disk, and a search that the model has to ask for.

**Clara:** And when I ask somebody else, what am I listening for?

**Ben:** A place and a moment. The place could be a file, a database, somebody’s cloud. The moment could be the start of a session, or a search, or every message. If you get both, you can work out the rest yourself: how big it can get, who can read it, how you’d fix a mistake.

**Clara:** And if I hear “it just learns about you”?

**Ben:** Then ask what text goes back in, and whether you can see it.

**Clara:** Next time: who owns the memory. We delete the database on screen, and we make our two machines disagree.

**Ben:** On purpose.

**Clara:** The fact sheet, the commands and the full transcript are linked below. Thanks for watching.
