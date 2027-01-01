# Episode 2: Who owns the memory?

Length: 18:46. Captions: [`episode-2.srt`](episode-2.srt).

## Text for under the video

```text
We delete an assistant's database and ask the same question again. Then two machines disagree about a decision. What you can read, correct and take with you, and what a memory made of files costs.

Episode 2 of 5. Clara and Ben are AI voices, reading a script. The Memoria project makes this series, and it shows its own server: Memoria 0.3.3, run on 31 December 2026.

Every claim has a line in the fact sheet, with its source or the command that was run:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/facts.md
Transcript:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/episodes/episode-2.md
Memoria, open source:
https://github.com/Agripp87/memoria_mcp

Chapters
0:00 Deleted, and still there
0:18 Today's question
0:53 We deleted our AI's database
3:01 One memory, opened up
5:08 Files or a database?
7:29 One line of git for two machines
9:22 The conflict git should not solve
10:44 Two mistakes this script has made
11:50 99% similar, and only one is true
13:32 How a memory store goes bad
15:38 What this design costs
17:24 The question to take with you

Pages quoted
gitattributes manual: https://git-scm.com/docs/gitattributes
```

## Clips

| Clip | Title | Length | In the episode | First line |
|------|-------|--------|----------------|------------|
| 2.1 | We deleted our AI's database | 2:08 | 0:53 | This is the search database behind an assistant’s memory. We’re going to delete it. |
| 2.2 | One line of git for two machines | 1:52 | 7:29 | A laptop and a desktop both wrote to today’s log. Normally, git calls that a conflict. |
| 2.3 | The conflict git should not solve | 1:22 | 9:22 | Two machines changed the same decision in different ways. This time we want git to refuse. |
| 2.4 | 99% similar, and only one is true | 1:42 | 11:50 | Two notes. One says a login lasts 30 minutes, the other says 12 hours. The embedding model calls them 99% similar. |

## Transcript

A code such as [C3] is a row of the [fact sheet](../facts.md).

### 0:00 Deleted, and still there

**Clara:** In this episode we delete an assistant’s database, on screen. And then we make two machines disagree about a decision.

**Ben:** The memory survives both. And how it survives is the interesting part. [C3, C7]

### 0:18 Today's question

**Clara:** This is Five Questions for Any AI Memory. I’m Clara, that’s Ben, and we’re both AI voices reading a script. So every claim has a line in a public fact sheet, and the link is under the video.

**Ben:** Our example is Memoria, an open-source memory server for AI assistants. The Memoria project makes this series, so you’ll want to hear the limits too. They come right after the claims.

**Clara:** Today’s question sounds simple. Can I read it, correct it, and leave with it?

**Ben:** And the quickest way to find out is to break something.

### 0:53 We deleted our AI's database

**Ben:** This is the search database behind an assistant’s memory. We’re going to delete it.

**Clara:** Before you do, tell me what’s in it.

**Ben:** Everything a search needs. The notes, cut into pieces, and a list of numbers for each piece. It belongs to Memoria, an open-source memory server for AI assistants. And this is a demo, with 29 made-up notes. [C19]

**Clara:** So we need a question, to see if anything breaks.

**Ben:** Why did we choose Postgres over Mongo? Ten results, and the decision comes first. We save that list. Now the delete. And the folder is empty. [C3]

**Clara:** So right now, the assistant remembers nothing.

**Ben:** Right now it can’t search. The memory is 29 Markdown files in the folder next door, and nobody has touched those. So we start the server again. It finds no index, it reads the files, and it builds a new one. “Indexed 29 memory files.” That took a second or two. [C3]

**Clara:** Same question again?

**Ben:** Same question, and we compare the two lists. No difference. The same ten results, in the same order. [C3]

**Clara:** So nothing was lost.

**Ben:** I’d love to say that. Two things are gone for good. The record of which notes were read, and when. And what the clean-up had worked out from it. Both were only in the database. And they do count for something: a note that was read recently ranks a little higher. [C4, D1]

**Clara:** But it didn’t change anything here.

**Ben:** It couldn’t. The store was new, and nobody had read anything in it before that first search. In a store you’ve used for a year, the order could change. [C3, C4]

**Clara:** And which of the two do I back up?

**Ben:** The files. The search can be built from them again. The read history can’t, so copy the database too if you care about that. [C4]

**Clara:** I like this as a test, though. I can ask any vendor for it. Show me the index, show me the memory, and delete the first one while I watch.

**Ben:** If you can delete the index and keep the memory, you own the memory.

### 3:01 One memory, opened up

**Clara:** Then let’s look at what you didn’t delete. Open one.

**Ben:** This is the Postgres decision. At the top there’s a short header. A name, a type, an importance from 1 to 10, some dates, some tags, and links to related notes. Everything below that is plain Markdown. [C1]

**Clara:** And I don’t need the product to read it.

**Ben:** You’re reading it now. Any text editor opens it, and grep finds things in it.

**Clara:** What about the other direction? I already have a folder full of notes.

**Ben:** Then copy them in. This one has no header at all. A heading and two sentences. We put it into the references folder, and we ask who has to sign off a release. It takes a moment to be indexed, and then it’s the first result. [C23]

**Clara:** No import step.

**Ben:** Not for Markdown. A header does help. Without one, a note gets a middle importance, and no tags. But you can start with what you have. [C23]

**Clara:** Now let’s say a note is wrong. The team has moved to two database servers, and the Postgres note doesn’t know that.

**Ben:** Then you open it and you fix it. That’s what we did, while the server was running. “Postgres” becomes “Postgres, on two servers”. Before the change, a search for the number of database servers found nothing about two servers. 1.6 seconds after we saved the file, it did. [C2]

**Clara:** So I don’t have to talk the assistant into updating its memory.

**Ben:** You can ask it to. There’s a tool for that, and it writes to the same files. But you don’t need its help, and you don’t need its permission.

**Clara:** And if I want a note gone?

**Ben:** You delete the file. In the same test, the search had forgotten it after 1.6 seconds. Git hasn’t, and we’ll get to that. [C13]

**Clara:** One more. How do I know who wrote this? Me, or the assistant?

**Ben:** That’s a weaker spot. Git tells you when a line changed. The script that pushes puts the machine’s name into its commits, so there you know where a change came from. But your edits and the assistant’s edits get committed in the same way. If you want to tell them apart, commit your own changes yourself. [C20]

### 5:08 Files or a database?

**Clara:** Let me take the other side for a minute. I run systems with real databases. A folder of files sounds like a step back.

**Ben:** There is a database. It’s SQLite, and it’s the thing we just deleted. It’s built from the files, and it’s only there for searching. So the question isn’t files or a database. The question is which of the two is the original.

**Clara:** And if the files are the original, what does that get me?

**Ben:** Tools you already know. Diff shows you what changed. Blame shows you when. Grep works when you don’t trust the search. And leaving means copying a folder.

**Clara:** And the folder goes into git. Does the database go in too?

**Ben:** No. The template tells git to leave it out. Every machine builds its own, from the files. [C24]

**Clara:** Next question from my team: do we put this folder into our code repository?

**Ben:** The documentation says to keep it outside, and for a good reason. These notes are about you as much as they’re about the project. How you like your answers. What you did on Tuesday. In the code repository, all your colleagues would have them, and they’d stay in its history. So give the memory a private repository of its own. [C24]

**Clara:** But some of it, the whole team should know. The Postgres decision, for a start.

**Ben:** Then write that down where the team already looks. Memoria is built for one person’s memory, and not for a team’s. [F12]

**Clara:** Now the bill.

**Ben:** You give up what a database does well. Many people writing at the same moment. Different permissions for different people. Very large stores. [C14, F12]

**Clara:** How bad is each of those?

**Ben:** Two machines that change the same line get a git conflict. You’ll see one in a few minutes. There are no roles, so whoever gets in can read and write everything. And above 5,000 pieces of text, the vector search looks at a sample, and not at all of them. [C7, F12, C14]

**Clara:** So if I’m building a product for a thousand customers?

**Ben:** Then don’t build it like this. For one person’s memory on a few machines, we think files are a good trade. For a product with many users, use a database, and make the export as plain as these files.

**Clara:** And that’s what I’d ask for when I’m the customer. Not “do you have an export”, but “show me one”.

**Ben:** And open it yourself, with something they didn’t sell you.

### 7:29 One line of git for two machines

**Clara:** A laptop and a desktop both wrote to today’s log. Normally, git calls that a conflict.

**Ben:** It does. This is an ordinary repository. One new line on each side, at the same place in the file. And git stops, and tells you to fix it by hand. [C5]

**Clara:** For a decision, fine. But for a log?

**Ben:** For a log it’s the wrong answer. Memoria is an open-source memory server for AI assistants. It keeps one log file per day, and every machine adds to it. So the template for a new store has one line for that, in a file called .gitattributes. “merge=union”. It means that when both sides added something, git keeps both. [C5]

**Clara:** That’s all of it?

**Ben:** That’s all of it. So here’s the laptop, at 15:05: it moved the job queue. And the desktop, at 15:20: it raised the retry limit. Both of them push, and both of them pull. And here’s the log. Both entries. No conflict markers, and the same file on both machines. [C5]

**Clara:** Hold on. The 15:20 entry is above the 15:05 one.

**Ben:** It is, and that’s the price. The entries can come out in the wrong order, and git’s manual tells you to check the result. It says, “This tends to leave the added lines in the resulting file in random order and the user should verify the result.” [C6]

**Clara:** And you’re all right with that?

**Ben:** For a log with times in it, yes. You can still see what happened, and when. For a file that people edit, no. There, the order is part of what it says. So the rule covers the logs, and one index that the server writes by itself. The notes aren’t covered. [C5]

**Clara:** So it depends on what kind of file it is.

**Ben:** If a file is only ever added to, keep both sides. Git already has a setting for that.

### 9:22 The conflict git should not solve

**Clara:** Two machines changed the same decision in different ways. This time we want git to refuse.

**Ben:** The decision is a note in Memoria, an open-source memory server for AI assistants. The laptop says: revisit this if we write 20 times as much. The desktop says: never revisit, Postgres stays.

**Clara:** They can’t both be right.

**Ben:** And git can’t know which one is. So the laptop pushes. The desktop pulls, the two versions clash, and the script calls off the merge. Each machine keeps its own version. [C7]

**Clara:** Does it at least tell somebody?

**Ben:** It does. It writes a note into today’s log, on the machine that pulled. “Sync conflict”. It names the file, and it says what to do: merge it by hand, and commit. [C7]

**Clara:** And until I get around to that?

**Ben:** Until someone merges it by hand, the desktop doesn’t sync at all. We tried that with two more notes, one on each side. Neither of them got through. So that’s a real cost. Ask an assistant on the laptop and one on the desktop, and you can get two different answers. [C7]

**Clara:** I’d still take that over one file with both sentences in it.

**Ben:** So would we. Then the model would read “revisit” and “never revisit” in the same note, and it would have to pick.

**Clara:** A log can keep both sides. A decision can’t.

### 10:44 Two mistakes this script has made

**Clara:** Two folders and git. That sounds like an afternoon’s work.

**Ben:** The script itself says it wasn’t. At the top of the file there’s a list of design notes, “learned the hard way”. Two of them are worth stealing. An earlier version didn’t pull if there were local changes that hadn’t been committed.

**Clara:** That sounds careful. You don’t want to overwrite somebody’s work.

**Ben:** But it skipped one pull in three. So sessions started with old notes. Now it commits first, and pulls after that. Once something is committed, git can bring it back. [C22]

**Clara:** And the second one?

**Ben:** The second one is nastier. You’re fixing a conflict by hand, and you’re halfway through. A new session starts. The script sees changed files, and commits them. With the conflict markers still in the text.

**Clara:** And then it pushes them.

**Ben:** And then every machine has them. Since version 0.3.1, both scripts leave an open merge alone until you’ve finished it. [C22]

**Clara:** So if I’m writing my own?

**Ben:** Commit before you merge. And never commit in the middle of somebody else’s merge.

### 11:50 99% similar, and only one is true

**Clara:** Two notes. One says a login lasts 30 minutes, the other says 12 hours. The embedding model calls them 99% similar.

**Ben:** And it isn’t broken. An embedding model turns a text into numbers, so that texts about the same thing end up close together. These two are about the same thing. They differ in two words.

**Clara:** The two words that matter.

**Ben:** To you. Now watch what that does in Memoria, an open-source memory server for AI assistants. We save the first note. We save the second one, and it gets stopped. “Potential duplicates found.” 99.1%. [C8, C9]

**Clara:** But what if the second one is the correction?

**Ben:** Then it just stopped the correction. It can’t tell. So it asks: update the old note, add this one anyway, or skip it. We add it anyway. And now both are in the store, and one of them is wrong. [C9]

**Clara:** Who finds that out?

**Ben:** There’s a health check. And under “potential contradictions”, it lists exactly this pair. [C11]

**Clara:** So it does find contradictions.

**Ben:** It finds notes that look alike. If both of them said 30 minutes, they’d be on this list too. And it only goes through the 30 most important notes, so in a big store it can miss a pair. [C11]

**Clara:** Couldn’t a language model read the two and decide?

**Ben:** It could tell you that they disagree. It can’t tell you how long a login lasts. That has to come from somebody who knows the system.

**Clara:** And is 99% a normal number for this?

**Ben:** That is one small model and one pair of notes. Yours can give a different number. Similarity can find the pair. Someone still has to read it.

### 13:32 How a memory store goes bad

**Clara:** That was one bad pair. What does a store look like after a year?

**Ben:** Ours is made up, so we can’t show you a year. We can show you the three ways it goes wrong, and what the tools do about each. Copies. Old notes. And notes that disagree.

**Clara:** Copies first. It stopped the login note, so copies are taken care of.

**Ben:** Near copies are, if the assistant saves them. If you drop a file into the folder yourself, that check doesn’t run. And we tried the Postgres decision again, in different words. “We picked PostgreSQL for Atlas instead of a document store.” Saved, without a warning. [C9, C10]

**Clara:** The same decision, twice.

**Ben:** The check has a cut-off, at 85% similarity, and this one came in below it. It’s a number in the code, so you could lower it. Then you’d expect it to stop notes that only share a topic. [C9, C10]

**Clara:** But there’s a clean-up later, surely?

**Ben:** There’s a tool for it, with four passes. One of them is called “find duplicates”. And this is what it says. “The agent should read candidate files and decide whether to merge.” [C12]

**Clara:** So it doesn’t find any. It tells the assistant to go and look.

**Ben:** That’s right. And then there’s one for old notes. A note that nobody has read or changed for 60 days loses one point of importance when that pass runs. The assistant has to start it, or you switch on a timer, and the timer is off by default. On our demo store it did nothing, because nothing in there is that old. [C12]

**Clara:** So the tools don’t keep the store healthy.

**Ben:** They give you a place to start reading. This is the whole health check for our 29 notes and the two about the login. 18 things to look at. The pair you know. Six notes that no other note lists as related. Nine words that keep coming up in the logs and have no note of their own. [C21]

**Clara:** 18, for a demo.

**Ben:** And some of it is noise. One of those nine words is “example”. [C21]

**Clara:** Then I’d put it in the calendar. Ten minutes a month, open the folder, delete what’s wrong.

**Ben:** And that only works if there’s a folder to open.

### 15:38 What this design costs

**Clara:** Now all the limits in one place, please. What does this design cost me?

**Ben:** Four things. One: it isn’t live. The pull runs when a Claude Code session starts, and the push runs after the assistant stops. By default, at most once every 15 minutes. [C15]

**Clara:** And in between?

**Ben:** The other machine works with what it has. You can set that wait to zero, and then it pushes after every answer. But the other side still pulls when a session starts, unless you schedule the script yourself. [C15, E16]

**Clara:** Two?

**Ben:** Size. The vector part of a search looks at no more than 5,000 pieces of text by default. If the store is bigger, it looks at a sample. [C14]

**Clara:** Does it tell me?

**Ben:** The assistant’s search does. There’s a line in the result. The dashboard’s search doesn’t, in the version you see here. [C14]

**Clara:** Three is the one my security team would ask about.

**Ben:** Deleting. The search forgets a note within seconds. Git keeps the old version, and so does every machine that synced. If it was a password, change the password. We show that in episode five. [C13]

**Clara:** And four?

**Ben:** Access. If you run the server on the network, whoever has the key can read and write everything. There are no accounts, no roles, and no log of who read what. [F12]

**Clara:** That rules it out for some companies.

**Ben:** It does. Episode five has the list.

**Clara:** Would a database as the original fix those four?

**Ben:** Some of them. A database server can be live, and it’s built for size. Deleting is a question you’d still have to ask, because a backup can keep the old version too. And accounts and roles depend on who built it.

**Clara:** So neither one is the right answer.

**Ben:** Each one is right for somebody. It helps to know which one you’re buying.

### 17:24 The question to take with you

**Clara:** So, the question to take with you. Can I read it, correct it, and leave with it?

**Ben:** For Memoria: read it, yes, in any editor. Correct it, yes, and the search follows within seconds. Leave with it, yes, you copy a folder. What stays behind is the record of what was read, and what the clean-up made of it. [C1, C2, C4]

**Clara:** And when I ask somebody else, what am I listening for?

**Ben:** “Read” means the stored text, and not a summary of it. “Correct” means you change it yourself, and you don’t have to persuade the assistant. “Leave” means a file you can open without their product.

**Clara:** And if they say, “of course, you can export it at any time”?

**Ben:** Then ask for one. Today.

**Clara:** And I’d ask one more. What happens to my memory if you stop?

**Ben:** For Memoria, that’s a fair question. It’s one person’s project, in their spare time. If it stops, you don’t get fixes any more. You still have a folder of text, and the code is open source, under the Apache licence. [F16, C25]

**Clara:** Next time: does it find the right thing? We run the whole test, with the questions it gets wrong.

**Ben:** There’s one where the answer is in the store, and it doesn’t even make the top ten. [D19]

**Clara:** The fact sheet, the commands and the full transcript are linked below. Thanks for watching.
