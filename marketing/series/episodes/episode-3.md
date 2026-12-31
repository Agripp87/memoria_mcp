# Episode 3: Does it find the right thing?

Length: 21:02. Captions: [`episode-3.srt`](episode-3.srt).

## Text for under the video

```text
The whole test behind one memory's search, with the questions it gets wrong. What recency and importance did to the score, where plain keywords beat vectors, and why the first test was too kind.

Episode 3 of 5. Clara and Ben are AI voices, reading a script. The Memoria project makes this series, and it shows its own server: Memoria 0.3.3, run on 31 December 2026.

Every claim has a line in the fact sheet, with its source or the command that was run:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/facts.md
Transcript:
https://github.com/Agripp87/memoria_mcp/blob/main/marketing/series/episodes/episode-3.md
Memoria, open source:
https://github.com/Agripp87/memoria_mcp

Chapters
0:00 One it gets wrong
0:22 Today's question
1:04 How one search works
3:13 What the score means
4:10 We tuned search by hand. Off was better.
6:14 A fifth of the score was a constant
7:48 Split the log, find the answer
9:29 Where vectors lose to plain keywords
11:03 Who decided on 70 to 30?
12:26 Better, or just lucky?
13:40 The test was flattering us
15:27 It can't say "I don't know"
16:40 The whole test
18:51 A test with your own notes
19:59 The question to take with you

Pages quoted
LongMemEval: https://huggingface.co/papers/2410.10813
```

## Clips

| Clip | Title | Length | In the episode | First line |
|------|-------|--------|----------------|------------|
| 3.1 | We tuned search by hand. Off was better. | 2:04 | 4:10 | The project set its search ranking by hand. On today’s test, switching those settings off scores 23 points higher. |
| 3.2 | A fifth of the score was a constant | 1:34 | 6:14 | This search gave a fifth of its score to how recent a note was. Then the project found out that every note was from today. |
| 3.3 | Split the log, find the answer | 1:41 | 7:48 | The answer was in the notes, and five or six others came up before it. The fix was where we cut the file. |
| 3.4 | Where vectors lose to plain keywords | 1:34 | 9:29 | We asked vector search for incident 2291. It gave us incident 2188. |

## Transcript

A code such as [C3] is a row of the [fact sheet](../facts.md).

### 0:00 One it gets wrong

**Clara:** Here’s a question this search gets completely wrong. “How far back can the database be rewound after a mistake?”

**Ben:** The answer is in the store. It says 14 days. And it isn’t in the top ten. [D19]

**Clara:** So today we show you the whole test. Including that one.

### 0:22 Today's question

**Clara:** This is Five Questions for Any AI Memory. I’m Clara, that’s Ben. We’re AI voices, and we’re reading a script. Every claim has a line in a public fact sheet, and the link is under the video.

**Ben:** Our example is Memoria, an open-source memory server for AI assistants. The Memoria project makes this series. And today that matters more than usual, because it also wrote the test. [D4]

**Clara:** Today’s question: does it find the right thing? I don’t mean in a demo. In a demo, it usually does.

**Ben:** Then we need three things. How the search works. A test with numbers. And what’s wrong with the test.

### 1:04 How one search works

**Clara:** Start with a single search. An assistant asks for something. What happens?

**Ben:** First, the question is turned into a list of numbers. That’s called a vector. By default, that happens on your machine, with a small model that’s downloaded once. Then that vector is compared with the vectors of the stored pieces of text. Texts about the same thing usually end up close together. And at the same time, an ordinary keyword search goes over the same pieces. [D2, D1]

**Clara:** Why both?

**Ben:** Because they miss different things. A vector can find the boiler when you ask about the heating. Keywords find a ticket number that’s written exactly like that. You’ll see both of those today.

**Clara:** And then something has to pick a winner.

**Ben:** A score does. The match comes first: 70% from the vectors, 30% from the keywords. That’s the relevance. And the final score is 80% relevance, 10% how recent the note is, and 10% how important it is. [D1]

**Clara:** Can we do that once, with real numbers?

**Ben:** Sure. This is the question about Postgres and Mongo, on our demo store. The first result has a relevance of 0.63. Its importance is 6 out of 10, so that’s 0.6. And its recency is 0.40. Nobody has written or read that note for 40 days, and the number halves every 30 days. [D1]

**Clara:** So I multiply and add.

**Ben:** 0.8 times 0.63. Plus 0.1 times 0.6. Plus 0.1 times 0.40. That comes to 0.604, and that’s what the server prints. [D1]

**Clara:** It prints all of that?

**Ben:** With every result. So when something odd comes first, you can see which of the three put it there. In a minute, that’s going to help us.

**Clara:** And where does my text go while this is happening?

**Ben:** By default, the search itself stays on your machine. But what the assistant gets back goes to its model. If that’s a hosted one, your text goes there, like everything else in the conversation. [D2, D3]

### 3:13 What the score means

**Clara:** Before we get to the results: what does “84 out of 100” mean? I can’t picture that.

**Ben:** Take one question that has one right note. If the note comes first, the question gets 100 points. In second place, 63. In fifth, 39. And after the tenth place, nothing. Then you take the average over all the questions. [D26]

**Clara:** So it’s nDCG.

**Ben:** At ten, yes. If a question has more than one right note, they all count.

**Clara:** And in words I can use in a meeting?

**Ben:** The way it’s set up today, a right note comes first on 103 of the 144 questions. On 124, there’s one in the first three. And on 138, there’s one in the first ten. That leaves six where there isn’t. [D26]

**Clara:** That, I can picture.

**Ben:** Just remember that it’s a score for the search. It doesn’t tell you what the model does with the note.

### 4:10 We tuned search by hand. Off was better.

**Clara:** The project set its search ranking by hand. On today’s test, switching those settings off scores 23 points higher.

**Ben:** This is Memoria, an open-source memory server for AI assistants. And these were the settings. Half of the score was how well a note matches the question. 30% was how important the note is, and 20% was how recent. [D6]

**Clara:** That sounds sensible.

**Ben:** It does. Here’s what it did. We ran that old version again, and asked it why we chose Postgres over Mongo. The decision matches best, with 0.60. And it came second. The note above it matches less well, but its importance is 7 out of 10, and the decision only has 6. [D22]

**Clara:** So the importance beat the answer.

**Ben:** By a thousandth. And that’s one search. So the project wrote a test. Today it has 144 questions where we know which note is the right one. The score says how close to the top it lands. 100 would mean that it’s always first. The old settings, in today’s code: between 61 and 62. With importance and recency switched off: 85. [D4, D5, D6]

**Clara:** Then why are they still in there?

**Ben:** Because now they’re small. 10% each. And that scores 84. [D5]

**Clara:** So it’s lower than switched off.

**Ben:** A little, and that gap could be chance. Recency stays because of one kind of question: the old note looks right, but a newer one has replaced it. On those, it’s 89 with the two settings, and 77 without. [D7]

**Clara:** And how many of those questions are there?

**Ben:** Ten. That’s too few to be sure. And importance stays because this test can’t judge it. The ratings in it are made up. [D7, D21]

**Clara:** And whose notes are these?

**Ben:** The project made up the documents, too. So the 23 points are about this test, not your data. [D4]

**Clara:** Then what do I take home from it?

**Ben:** If you’ve never switched a setting off and measured, you don’t know what it does.

### 6:14 A fifth of the score was a constant

**Clara:** This search gave a fifth of its score to how recent a note was. Then the project found out that every note was from today.

**Ben:** This is an old version of Memoria, an open-source memory server for AI assistants. We built a new index, and asked one question. Look at the last number in each line. Recency: one, one, one, all the way down. [D22]

**Clara:** And how old are these notes really?

**Ben:** The one we asked for is 40 days old. Here’s why it didn’t know that. The table has a column for the date. And if nobody fills it in, it takes today’s. And this is the line that saves a note. Text, file, lines, vector, importance. No date. [D8]

**Clara:** So it’s the day the note was indexed, not the day it was written.

**Ben:** And nothing failed. There was no error, and the results looked reasonable. The number was just the same for all of them.

**Clara:** Was that always the case?

**Ben:** Right after every rebuild. In between, a note’s date was the last day it was indexed or read. Since version 0.3.0, indexing a note doesn’t make it new. This is the same store and the same question in a newer version, and the numbers are different. Reading a note still counts, and so does coming up in a search. That part is on purpose. [D8, D22]

**Clara:** So what’s the lesson? Write better tests?

**Ben:** This one’s cheaper than that. A setting that does nothing never throws an error. Check that each one changes something.

### 7:48 Split the log, find the answer

**Clara:** The answer was in the notes, and five or six others came up before it. The fix was where we cut the file.

**Ben:** This is one day in a log. It’s made up, for a test. Twelve entries, and one of them is from the landlord. The boiler gets serviced on the 22nd, and somebody has to let the engineer in. And the question was: “When is the heating engineer visiting the flat?” [D23]

**Clara:** That’s not hard to find.

**Ben:** Not for a person. But Memoria, an open-source memory server for AI assistants, doesn’t compare your question with a whole file. It compares it with pieces. And the old version made a cut about every 1,600 characters, wherever that was. So the boiler was in one piece with the dentist, the passport, a run along the canal, and the car insurance. Eleven entries in one piece. [D9, D23]

**Clara:** And one piece gets one vector.

**Ben:** One vector for eleven subjects. And it didn’t match our question well. Now there’s a cut at every entry. Same question, and the log went from sixth or seventh place to first. [D23, D9]

**Clara:** That’s one question, though.

**Ben:** So here are all 26 that are answered by a log entry. Before: 52. After: 89. 100 would mean the right note always comes first. And recency and importance are switched off here, so it’s only the matching. [D10]

**Clara:** And what did it cost?

**Ben:** It wasn’t free. With those two switched back on, questions about short notes lost about 3 points, because newer log entries on the same subject can now outrank them. [D11]

**Clara:** So before I go and buy a bigger model?

**Ben:** Before you change the embedding model, look at where you cut the text.

### 9:29 Where vectors lose to plain keywords

**Clara:** We asked vector search for incident 2291. It gave us incident 2188.

**Ben:** And that’s not a bug. An embedding model turns a text into numbers that stand for its meaning. And a ticket number doesn’t have much meaning in it. [D13]

**Clara:** What does a plain keyword search do?

**Ben:** It puts 2291 first. And so does the mix of the two. That’s what Memoria uses, an open-source memory server for AI assistants. [D13]

**Clara:** That’s one ticket. Is there more?

**Ben:** The project’s test has 36 questions that are just an exact name or number, or close to it. How often does the right note come first? With vectors and nothing else, 22 times. With keywords and nothing else, all 36. And with the mix, the way it’s set up today, 30. [D12]

**Clara:** So the keywords win, and the mix makes them worse.

**Ben:** On those 36. Now take the 51 questions that ask in other words than the note. Keywords score 35 out of 100. Vectors score 80, and the mix 73. [D14]

**Clara:** So it turns around completely.

**Ben:** And that’s why the total doesn’t tell you much. Over all the questions, the mix and vectors alone score about the same, 84 and 83. The project made these questions up, so yours will come out differently. [D4, D14]

**Clara:** Then why keep the keywords at all?

**Ben:** For names and numbers. If your notes are full of ticket numbers and error codes, test those on their own. The average hides them.

### 11:03 Who decided on 70 to 30?

**Clara:** 70% vectors, 30% keywords. Where does that come from?

**Ben:** At first, somebody picked it by hand. Since November, it’s been measured. This goes from keywords only, on the left, to vectors only, on the right. The exact names and numbers get worse as you go to the right. The reworded questions get better, almost to the end. [D27]

**Clara:** And the total?

**Ben:** It climbs. From 70 to 90 it’s about flat, and with vectors only, it drops to 80. 70% and 80% have the same score, 83.7. [D27]

**Clara:** Didn’t you say that vectors alone score 83?

**Ben:** Without recency and importance. In this chart, those two are always on. [D14, D27]

**Clara:** So how do you choose?

**Ben:** Not with the total. From 70 to 80, the reworded questions gain 3 points, and the exact ones lose 4. So it depends on what people ask. And a made-up test can’t know that. [D27]

**Clara:** And if I try a hundred settings and take the best? Something always wins.

**Ben:** By luck, yes. That’s why the questions are split into two halves. You choose a setting on one half, and you report it on the other. In November, both halves leaned to 80, by less than a point. Today, one leans to 70 and the other to 80. That’s too close to call, so it stayed at 70. [D27]

### 12:26 Better, or just lucky?

**Clara:** You keep saying “that could be chance”. How can you tell?

**Ben:** You draw the questions again. We have a result for each of the 144. Now draw 144 of them at random. Some come up twice, and some don’t come up at all. Then you work out the difference once more. [D29]

**Clara:** Just once?

**Ben:** Ten thousand times. It takes less than a second. And then you look at where most of the differences land.

**Clara:** Show me one.

**Ben:** The old settings, against both switched off. 95% of the draws say that switching them off gains between 17 and 30 points. On this test, that’s not luck. Now the search as it’s set up, against vectors and nothing else. Anything from 4 points worse to 5 points better. Zero is in the middle of that. So nobody won. [D6, D14, D29]

**Clara:** And the ten questions with the replaced notes?

**Ben:** From just below zero to plus 26. The two settings may well help there. But ten questions can’t tell you. [D7, D29]

**Clara:** So a difference without a range is half an answer.

**Ben:** Yes. And the range only covers the luck of the draw. It doesn’t tell you whether these questions are like yours. [D29]

### 13:40 The test was flattering us

**Clara:** Now the test itself. The project wrote the search, and it wrote the questions. How do I know that it isn’t made to win?

**Ben:** You don’t. And it did go wrong, twice. The first version had 51 documents and 26 questions. Vectors alone scored 96. The mix scored 91. [D15]

**Clara:** So the test said: throw out the keywords.

**Ben:** It did. But every question in it had been written to avoid the words in the answer. That was on purpose, to test the search by meaning. [D15]

**Clara:** And then a keyword search never has a chance.

**Ben:** So the second version has 175 documents and 144 questions, and some of them use the exact name or number, the way people often do. And there, the same search dropped from 91 to 83. [D16]

**Clara:** You said twice.

**Ben:** The dates. In the new set, the notes with the answers were 67 days newer than the others, on average. [D17]

**Clara:** Did anybody want that?

**Ben:** No. The project’s own write-up calls it an accident of authorship. But a search that prefers new notes looks good on it, whatever you ask. In November, the version with recency and importance won, 82.6 to 78.5. Then the dates were shuffled, and it lost, 77.0 to 78.5. [D17]

**Clara:** So most of that win came from the test, and not from the search.

**Ben:** Yes. And you only see that when you try to break your own test.

**Clara:** So when somebody shows me a benchmark they wrote themselves?

**Ben:** Ask what they did to break it. Did they shuffle the dates? Did they switch every setting off, one at a time? And are there questions that use the exact words, and questions that don’t?

### 15:27 It can't say "I don't know"

**Clara:** What happens when the answer isn’t in there at all?

**Ben:** You get results anyway. A search like this returns the closest notes it has. Even if none of them is close.

**Clara:** But then they’d have a low score.

**Ben:** That was the hope. The test has 12 questions with no answer in the store. Their best result scores 0.34 on average. For the questions that do have an answer, it’s 0.47. [D18]

**Clara:** So I draw a line between the two.

**Ben:** Where? The best of those twelve gets 0.42. And 46 questions with a real answer score less than that. [D24]

**Clara:** So a cut-off throws away good answers.

**Ben:** Or it lets the empty ones through. There’s no line that separates them. [D18]

**Clara:** So who decides that there’s nothing there?

**Ben:** The model. It reads the results, and it has to say: that’s not in here. And our test doesn’t measure that step.

**Clara:** Is there one that does?

**Ben:** LongMemEval is a public one. Declining to answer is one of the five things it tests. Memoria hasn’t been run on it, or on anybody else’s benchmark. [D20]

**Clara:** That’s a gap.

**Ben:** It is. So take the numbers in this episode for what they are: the project’s own.

### 16:40 The whole test

**Clara:** Then let’s see all of it. How do I run this myself?

**Ben:** In the repository. You install it, you build it, and then it’s one command. It needs no key, and after the model is downloaded, it took between 7 and 14 seconds here. The first row is what you get when you install it. 83.7. Keywords alone, 67.3. Vectors alone, 83.0. [D25, D5]

**Clara:** And the other columns?

**Ben:** The next two count the same thing in other ways. Then the time: 95% of these searches took 9 milliseconds or less, on this machine, with 175 documents. And the last column counts how often a wrong note that looks right came before the right one. Three times, out of 23. [D30]

**Clara:** The first row isn’t the best one, though.

**Ben:** No. The best one is importance without recency. 86.1. [D21]

**Clara:** So why isn’t that the default?

**Ben:** The lead could be chance. The importance ratings in this test are made up. And without recency, those questions about replaced notes go from 89 to 79. That’s ten questions, so that could be chance, too. [D21]

**Clara:** So it’s a judgement call.

**Ben:** It is. And it’s in the table, so you can make a different one.

**Clara:** And now the bad ones, please.

**Ben:** The test prints its five worst questions every time. Here’s the one from the beginning. “How far back can the database be rewound after a mistake?” [D19]

**Clara:** And where is the answer?

**Ben:** In a note called “Backups”. “Point-in-time recovery for 14 days”. It lands in 13th place, and the first result is a daily log. [D19]

**Clara:** Nobody wrote “rewound” in that note.

**Ben:** No. And this model didn’t make the connection. Two more. “How big may a code change be before it has to be broken up?” “Which database server should accountants’ reports query?” In all three, the question and the note share almost no words. [D19]

**Clara:** So what do I do about it?

**Ben:** Search again, in other words. An assistant can do that by itself, and it’s one more call. A bigger embedding model might help too, but we haven’t measured one.

### 18:51 A test with your own notes

**Clara:** I’m not going to write 144 questions. What’s the smallest test that’s still worth doing?

**Ben:** Twenty questions that you’ve really asked. For each one, write down which note should answer it. Make a few of them exact names or numbers. Pick a few where an old note is wrong by now. And add two or three that have no answer at all.

**Clara:** And then?

**Ben:** Then you count how often the right note is in the first three. That’s a number you can explain to anybody. After that, change one setting, and count again.

**Clara:** Only one?

**Ben:** Only one. This project once changed three things at the same time. The weights, the dates, and the way keywords match. The score went from 72 to 91, and you can’t tell from that which of the three did it. [D28]

**Clara:** But 20 questions aren’t many.

**Ben:** No. A small difference can be luck. But if one version finds 18 of them and the other finds 9, you’ll see that without statistics.

**Clara:** And if it’s a product I’m about to buy?

**Ben:** Then it’s the same test. Your notes, your questions, and you do it before you sign.

### 19:59 The question to take with you

**Clara:** So, the question to take with you. Does it find the right thing?

**Ben:** For Memoria: 83.7 out of 100. On 175 documents that the project made up itself. Against 67.3 for plain keywords, and 83.0 for vectors alone. [D4, D5]

**Clara:** You gave me three things there. A score, whose data it’s from, and what it’s compared with.

**Ben:** And if one of those is missing, ask for it. A score with nothing next to it doesn’t tell you whether the clever part does anything. And a score on the vendor’s data doesn’t tell you about yours.

**Clara:** I’d add one. Show me a question it gets wrong.

**Ben:** And if they don’t have one, they haven’t looked.

**Clara:** Next time: which assistants can use it? The server ran, all the tools worked, and there was still something wrong.

**Ben:** It had a note for the model. And the model never got it. [E9]

**Clara:** The fact sheet, the commands and the full transcript are linked below. Thanks for watching.
