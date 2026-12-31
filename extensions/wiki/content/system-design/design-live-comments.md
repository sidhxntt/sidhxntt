---
title: "Design Live Comments"
slug: "design-live-comments"
section: "Real Use Cases"
group: ""
order: 4034
icon: "🏟️"
cover: "https://images.unsplash.com/photo-1603860779845-4f155beeef33"
coverPosition: "50%"
---

<callout icon="🏟️" color="blue_bg">
**Goal:** Show comments under a live video to everyone watching, within about a second.

- One comment, a million screens: delivery is the problem, not saving
- Nobody can read a thousand comments a second, so do not send them
- The video must go on, even if the comments stop
</callout>

<table-of-contents />

---

## In plain words

A football final is shown live, and a million people watch the same stream and type at the same time.

Imagine a stadium where everyone who speaks must be heard by everyone else. With 10 people that is a conversation. With a million it is impossible, and also **useless**, because no human can read a thousand comments a second.

So a good design does two things. It builds a speaker system, where one announcer passes a message to many loudspeakers and each loudspeaker reaches its own block of seats. And it accepts that in a full stadium **not every shout has to reach every ear**.

That second point is the surprise of this problem, and the thing to say early in an interview.

---

## What we are building

<columns>
<column>
### It must

1. Post a comment on a live video
2. Show new comments to all viewers, within about a second
3. Show the last comments to someone who just joined
4. Let moderators remove comments
</column>
<column>
### And it should be

- **Quick:** under 1 second is what "live" feels like
- **Able to take a crowd:** from 3 viewers to over a million on one video
- **Kind to the reader:** never faster than a person can read
- **Saved,** so a replay can show them again
</column>
</columns>

---

## Rough numbers

One big match: 1,000,000 viewers, 2,000 comments a second.

Sending every comment to every viewer means 2,000 × 1,000,000 = **2 billion messages a second**. No budget covers that.

A person can follow perhaps 5 to 10 comments a second. If we show at most 10, it is 10 million a second. If we also send them **in one bundle per second**, it is **1 million small bundles a second**. From impossible to a few hundred servers, just by thinking about the reader.

---

## Choosing how the server talks to the viewer

The server has to speak first, so asking again and again (polling) is wasteful.

| Way | Direction | Fits here? |
| --- | --- | --- |
| Ask every 2 seconds | Viewer asks | Simple and works with a CDN. Slower, good as a fallback |
| **Server-Sent Events** | Server to viewer only | Very good. Plain HTTP, and the browser reconnects by itself |
| WebSocket | Both ways | Works. More than we need, because a viewer reads much and writes rarely |

We use Server-Sent Events (SSE) for reading and an ordinary `POST` for writing. The options are compared in [Push vs Pull](/wiki/system-design/push-vs-pull).

---

## The design

### Step 1: one server

Viewers connect to a server. The server keeps a list "video → connections". A new comment is saved and sent to everyone on the list. Good for the first ten thousand viewers.

### Step 2: many servers

One server can hold perhaps 100,000 open connections if they are mostly quiet. For a million we need ten or more. New problem: a comment arrives at server 3, but viewers sit on all of them.

So the servers need a shared channel. Each server says **once**, "I have viewers of video 77". A comment is published to the channel of video 77, reaches the interested servers, and each passes it to its own viewers.

![One comment travels in two steps. Each server gets it once, whatever the number of its viewers](sd-livecomments-tree.svg)

![Flow diagram: Writer, Comment service, Database, Channel "video 77, Connection servers, Viewers](diagram:flow-fafd6dce2bad.svg)

### Step 3: the giant video

For most videos the design above is enough. For the final it needs three more ideas:

1. **Pick instead of send all.** From 2,000 comments a second, choose about 10: friends of the viewer, verified people, comments with many likes, and random ones to keep it honest
2. **Bundle.** One message per second with ten comments instead of ten messages
3. **Spread the viewers of one video** over many servers, and do not put them all on the same ones

<callout icon="🙋" color="yellow_bg">
<b>Always show people their own comment immediately,</b> even if it was not picked for others. The app adds it locally. Without this, people think it failed and send it again.
</callout>

---

## Somebody joins in the middle

A new viewer needs the last 50 comments, then the live flow, with no gap and no repeats.

1. First **open the live connection** and hold what arrives
2. Then load the last 50 by normal request
3. Join both lists and remove doubles by comment id

The other order leaves a hole: comments posted between "load" and "connect" are missed.

Every comment has an id that grows with time. When the connection breaks, the browser sends the last id it saw (SSE does this with a header called `Last-Event-ID`), and the server sends what was missed. If too much was missed, skip it. Nobody wants to catch up on 4,000 old shouts.

---

## Saving the comments

| Need | Choice |
| --- | --- |
| Very many small writes, never changed | A wide-column store such as Cassandra |
| "The newest 50 of video 77" | Key = video id, sorted by comment id |
| One video with ten million comments | Add a time part to the key: `(video 77, minute 42)`, so no part becomes too big |
| Replay | Save the second of the video at which it was written, and load by minute |

The last 50 comments of every live video also stay in memory, because everyone who joins asks for them.

---

## Removing a bad comment

It is already on a million screens, so deleting it in the database is not enough. A **"remove id 5531"** message travels the same way as a comment, and the apps hide it.

Before publishing: a word list and a quick model stop the obvious cases within milliseconds. Slower checks run afterwards and send a removal if needed. A person who writes too fast is slowed down, for example one comment every few seconds ("slow mode").

---

## When things go wrong

- **A connection server dies.** 100,000 viewers reconnect at once. Let each app wait a random moment first, and give the others spare room
- **The channel is slow.** Watching the video must never depend on comments. Show "comments are delayed" and go on
- **A slow phone** cannot keep up. Do not store an endless list for it. Drop old comments for that viewer only
- **A stream ends.** A million connections close together. That is normal, so do not let it set off alarms

---

## Deep dive (interview Q&A)

<toggle>
How does a connection server know which channels to listen to?

It counts its own viewers per video. The first viewer of video 77 makes it join the channel, and when the last one leaves, it leaves the channel. So a small video touches one server and a giant one touches all.
</toggle>

<toggle>
Redis Pub/Sub or Kafka for the channel?

**Redis Pub/Sub** is quick and forgets messages at once, which suits a live feed: a lost comment is no disaster. **Kafka** keeps everything, but a topic for each of a million live videos is a poor fit. A good mix: Pub/Sub for live delivery, and a log next to it for saving and analysis.
</toggle>

<toggle>
Do all viewers see the same comments in the same order?

Not exactly, and nobody can notice, because nobody compares screens. On one screen, order by comment id so it looks natural. If exact order for everyone were needed, as in a chat of ten people, you would choose a different design, see [Design WhatsApp](/wiki/system-design/design-whatsapp).
</toggle>

<toggle>
How would you test this before the final?

Make fake viewers that connect and read, ten thousand per machine, and raise the number until something breaks. Test the reconnect storm too: stop one server on purpose at full load.
</toggle>

<toggle>
How is this different from a normal comment section?

Under an article, comments are read later, need replies in a tree, and must all be there. Here they are read now, need no tree, and may be skipped. See [Design a Comment System](/wiki/system-design/design-a-comment-system).
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Saves comments, uses SSE or WebSocket, explains why polling is weak |
| Senior | Channel per video, servers that subscribe once, joining without a gap, bundling |
| Staff | Sampling for giant streams, reconnect storms, moderation after delivery, cost per viewer |

---

## Interview cheatsheet

- "2,000 comments × 1 million viewers is 2 billion a second, and no one can read that anyway"
- Read with SSE, write with POST
- One channel per video, each server joins once
- Pick 10, bundle once a second, always show your own
- Connect first, load history second, remove doubles by id
- Comments may fail, the video may not
