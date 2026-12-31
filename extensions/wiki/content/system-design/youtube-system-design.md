---
title: "YouTube System Design"
slug: "youtube-system-design"
section: "Real Use Cases"
group: ""
order: 4019
icon: "🕹️"
cover: "https://images.unsplash.com/photo-1604076947037-d909e2f10fca"
coverPosition: "50%"
---

<callout icon="📺" color="blue_bg">
**A library where anybody may put a book on the shelf, with a delivery entrance and a reading room that hardly touch.**

- Uploading: in pieces, then checked and packed in the background
- Watching: everything ready and nearby
- Sending the data is the largest bill
</callout>

<table-of-contents />

---

## In plain words

A library in which anybody may put a book on the shelf. Every minute hundreds arrive, in every language and format, some torn, some forbidden. And at the same time a hundred million people want to read, immediately, on every continent.

So the building has **two entrances**:

- **The delivery entrance:** accept books, check, bind, translate, label. That may take a while
- **The reading room:** everything is ready, near, and quick

They hardly touch each other. That is the ground plan of YouTube.

How films are packed and why the player can change the quality while running is explained in [Video Transcoding and Playback](/wiki/system-design/video-transcoding-and-playback). Here it is about the whole.

---

## What we are building

<columns>
<column>
### It must

1. Upload films, also very large ones
2. Watch them on every device
3. Title, description, search, views, likes
</column>
<column>
### And it should be

- **Playing within a second or two**
- **Never lose an upload**
- 100 million viewers a day
- Payable
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> live broadcasts, advertising, suggestions (see [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system)), comments (own page).
</callout>

---

## Rough numbers

**Beware of the trap.** "100 million users, one upload each a day" would be 100 million films a day, and after ten years 180 **exabytes**. Nonsense: hardly anyone uploads. Always ask *how many of them really do that?*

| | More realistic | |
| --- | --- | --- |
| Uploads | 1 in 200 people: 500,000 a day | 6 a second |
| Each 500 MB raw, all versions together about 1 GB | 500 TB a day | 180 PB a year |
| Watching | 5 films each of 5 minutes | 500 million a day, 6,000 starts a second |
| At the same time, in the evening | about 5 million | at 3 Mbit/s: **15 Tbit/s** |

Two numbers stand out. **The storage** grows for ever. And **15 Tbit/s** cannot be delivered by any one data centre.

---

## Overview

![Two entrances that hardly touch each other](sd-youtube-two.svg)

---

## The delivery entrance

![Flow diagram: Phone, Upload service, Steps, Check: readable? allowed? known?, Make versions, many at once, Preview pictures, Subtitles, Publish](diagram:flow-59f4e2a2dd87.svg)

1. **Uploading** goes directly to the storage, in pieces, and can be continued ([File Chunking](/wiki/system-design/file-chunking))
2. **Checking:** does it open at all? Is it a film that somebody else owns? (A fingerprint of picture and sound is compared with a list.) Forbidden contents: machine first, then people
3. **Making versions:** cut into scenes, a hundred machines at once. **The small version first,** then it can be watched after a minute or two
4. **Publish:** only now does the state change from "being processed" to "visible"

The steps depend on each other (a *graph*, not a line). A tool for workflows keeps the state of each film. If a step fails, only this one is repeated. After several failures it is put aside, and the author is told honestly what is wrong: "the sound cannot be read".

**Popular channels first:** two queues, so that a large batch upload does not hold up everybody.

---

## The reading room

1. The app asks for film `k3x9`: title, author, number of views, address of the **list** with all versions. From the cache, in 50 ms
2. The player fetches the list and then piece by piece, from the CDN nearby
3. It chooses the quality itself

**Why does it begin so quickly?** The first pieces are small and in low quality, and the app fetches them while you are still looking at the preview picture.

### Which films lie where?

A few films make up most of the views, and nearly everything else is hardly ever watched:

| | Where | Versions |
| --- | --- | --- |
| Very popular | In every CDN location, also in modern packing (AV1) | All |
| Normal | In some, fetched on request | Common ones |
| Hardly ever watched | Only in the main storage, cheap class | 360p and 720p, others only when requested |

This table decides about the bill. The most expensive thing is **sending**, then storage, and computing comes last. So it pays to compute a popular film again with a better codec: once an hour of computing, and then a third less data with each of ten million viewers.

---

## The data beside it

| | Where | Why |
| --- | --- | --- |
| Title, author, state | Database, divided by film | Always asked by the number of the film |
| "All films of this channel" | Second table, by channel | Another question |
| Search | Search engine, filled by changes | [Advanced Search Patterns](/wiki/system-design/advanced-search-patterns) |
| Views, likes | Counters of their own | Thousands of changes a second |

### Counting views

Not on every start, plus one in the database. The players send events, a stream adds them up per film and minute ([Distributed Counters](/wiki/system-design/distributed-counters)). And two different numbers:

- **The one on the screen:** quick, roughly
- **The one for the money:** only after bots have been removed, calculated at night from the raw data

That is why the number under a new film sometimes stands still for hours: it is being checked.

---

## How far did I watch?

The app reports the position every 10 seconds. So with 5 million viewers 500,000 small writes a second! Not into the main database, but into a quick key-value store, and always only the newest one counts. If one gets lost, you start 10 seconds earlier.

---

## When something fails

| Failure | What happens |
| --- | --- |
| A CDN location | The player gets a second address in the list and changes over by itself |
| A whole CDN | A second provider takes over. The share can be adjusted all the time |
| Making versions | Uploads wait in the queue. Nobody watching notices anything |
| Title database | Popular ones from the cache, playing goes on |
| Main storage of a region | Films lie in a second region |

---

## Deep dive (interview Q&A)

<toggle>
A film goes viral and has a million viewers in ten minutes.

For the CDN that is easy: always the same pieces. The danger lies at the first moment, when 200 locations ask the main storage for the same piece at the same time. So there is a middle level (*origin shield*): the locations ask it, and it fetches each piece only once.
</toggle>

<toggle>
The same film is uploaded a thousand times.

With exactly the same bytes: recognise the fingerprint of the file and store it only once, with a separate entry for each. If it was packed again, the fingerprint of picture and sound helps. Then the question is less about storage than about rights.
</toggle>

<toggle>
Somebody deletes a film. When is it gone?

Set the state to "deleted": the list is no longer given out, so nobody new can start it. Whoever is just watching still has valid addresses for some minutes. Then empty the CDN, and after a time limit delete the files. In urgent cases the CDN is emptied first.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Two paths, storage and CDN, versions in the background |
| Senior | Graph of steps, small version first, popular and rare films, counting views |
| Staff | Cost calculated, several CDNs, better codec for popular ones, rights and forbidden contents |

---

## Interview cheatsheet

- Delivery entrance and reading room
- Signed address, pieces, queue, versions
- Bandwidth is the largest item: viewers x bit rate
- Keep rare films cheaply, compute popular ones again
- Views: quickly for the screen, exactly for the money
