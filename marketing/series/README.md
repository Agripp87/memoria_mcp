# Five Questions for Any AI Memory

Five episodes and twenty clips for tech leaders and developers who already know
what an LLM and MCP are. Each episode takes one question you can put to any
product that says its AI remembers, and answers it for Memoria, weak spots
included.

**The video files are not in this repository.** The plugin's source is the whole
repository, so every install would download them. Everything else is here: what
is said, where it comes from, the captions, and the programs that draw the
videos. Nothing has been posted.

| Here | What it is |
|------|------------|
| [facts.md](facts.md) | Every claim with its source or the command that was run, and the commands for every demo. |
| [episodes/](episodes/) | A page for each episode: the text for under the video, chapters, clips and transcript. The captions for every episode and clip, as `.srt`. |
| [scripts/](scripts/) | What the two voices say, with the slide and the fact sheet rows for each line. |
| [src/](src/) | The slides, the captured output they show, and the programs that make the videos. |
| [PLAN.md](PLAN.md) | The plan the series was made from. |

## The episodes

| Episode | Length | The question to take with you |
|---------|--------|-------------------------------|
| [1. Why does my assistant forget?](episodes/episode-1.md) | 18:43 | Where does the memory live, and what puts it back in front of the model? |
| [2. Who owns the memory?](episodes/episode-2.md) | 18:46 | Can I read it, correct it and leave with it? |
| [3. Does it find the right thing?](episodes/episode-3.md) | 21:02 | What does it score, on whose data, against what? |
| [4. Which assistants can use it?](episodes/episode-4.md) | 18:36 | Which clients were tested, how, and on which protocol revision? |
| [5. What if someone else writes to it?](episodes/episode-5.md) | 19:42 | Who can write to it, and how would I find out? |

## The clips

Each clip is 1080×1920 and stands on its own, with the captions burned in and a
second of silence at each end. All twenty are under 2:20, the most X takes
without Premium ([fact sheet, G1](facts.md#g-where-a-clip-fits)).

| Clip | Title | Length | Mainly for | Post |
|------|-------|--------|------------|------|
| 1.1 | The model remembers nothing | 1:53 | Both | Thu |
| 1.2 | A million tokens is not a memory | 1:59 | Both | **Tue** |
| 1.3 | Four places a memory can live | 2:00 | Leaders | Fri |
| 1.4 | You may not need this | 1:17 | Leaders | Mon |
| 2.1 | We deleted our AI's database | 2:08 | Both | **Tue** |
| 2.2 | One line of git for two machines | 1:52 | Developers | Thu |
| 2.3 | The conflict git should not solve | 1:22 | Developers | Mon |
| 2.4 | 99% similar, and only one is true | 1:42 | Developers | Fri |
| 3.1 | We tuned search by hand. Off was better. | 2:04 | Both | **Tue** |
| 3.2 | A fifth of the score was a constant | 1:34 | Developers | Mon |
| 3.3 | Split the log, find the answer | 1:41 | Developers | Fri |
| 3.4 | Where vectors lose to plain keywords | 1:34 | Developers | Thu |
| 4.1 | What MCP gives you, and what it leaves to you | 1:47 | Leaders | Fri |
| 4.2 | The note that never arrived | 1:27 | Developers | **Tue** |
| 4.3 | Test with someone else's client | 1:16 | Developers | Mon |
| 4.4 | The spec moved. This server hasn't yet. | 1:44 | Both | Thu |
| 5.1 | The prompt injection that comes back | 2:03 | Leaders | Thu |
| 5.2 | We poisoned a memory. Here is the diff. | 1:47 | Both | **Tue** |
| 5.3 | Never let the agent approve itself | 1:42 | Developers | Fri |
| 5.4 | Five questions for any AI memory | 1:26 | Leaders | Mon |

An episode goes out on a Tuesday, together with its first clip. The other three
follow on Thursday, Friday and Monday. If you only post five clips, take the
Tuesday ones. Clips for leaders go on LinkedIn first, clips for developers on X
first, and every clip links to the full episode.

## Before you publish

**An AI assistant wrote and checked all of this, and the videos speak for the
project.** Read each script before its episode goes out.

Then go through [the list in the fact sheet](facts.md#on-the-day-you-publish).
Its first point matters most: merge this folder into `main`, because every video
sends people here.

The text for under each video is on the episode's page, ready to copy. Upload the
`.srt` with the episode. The clips have their captions in the picture already.

## How it was made

- **Two AI voices read a script.** Clara asks and Ben answers. They say what they
  are at the start of every episode, and it stays on the screen. Both come from
  the ElevenLabs voice library, where they are called Alexandra and Aabo.
- **The terminal scenes are not screen recordings.** They replay the output of
  real runs, and the typing is animated. Every line on the screen is in
  [`src/captures.json`](src/captures.json). Long output is shortened, and the
  slide does not always say so.
- **The assistants in episodes 4 and 5 ran without a real model.**
  [`src/stand-in-model.mjs`](src/stand-in-model.mjs) answered in its place, and
  the episodes say so.

## Change something

You need Python with `numpy`, `pillow` and `faster-whisper`, ffmpeg, Node with
Playwright and its Chromium, and the fonts Inter and JetBrains Mono. `work` is a
folder of your own, outside this repository. Put the two speech models
`whisper-base.en` and `whisper-small.en` in it, in the format faster-whisper
reads.

1. Change the line in `scripts/ep4.txt`. A new claim needs its row in
   [facts.md](facts.md) first.
2. Check the slides: `node src/check.mjs 4` compares the terminal lines with the
   captured output, and finds output that would appear before its command.
   `python3 src/cues.py 4 work/look` takes a picture of every slide.
3. `python3 src/voice.py 4 work need` prints the text that has no recording yet.
   Record it and save it as `work/tts/ep4/<block>.mp3`.
4. `python3 src/voice.py 4 work` puts the sound together, and lists every place
   where a voice said something else than the script.
5. `python3 src/film.py 4 work l` draws the episode, and
   `python3 src/film.py 4 work v 4.1` one clip.
6. `python3 src/notes.py 4 work` writes the page and the captions.

The recordings are in the ElevenLabs account that made them, one flow for each
episode. Without them, step 3 prints the whole episode, about 18,000 characters.
