---
title: "Design Instagram"
slug: "design-instagram"
section: "Real Use Cases"
group: ""
order: 4033
icon: "📸"
cover: "https://images.unsplash.com/photo-1588294566662-e2e7c54ded11"
coverPosition: "50%"
---

<callout icon="📸" color="blue_bg">
**Goal:** Share photos with your followers, and open a feed of their photos in an instant.

- The pictures are nearly all of the data, the feeds are nearly all of the work
- Upload directly to storage, and prepare the sizes in the background
- Ordinary posts are delivered in advance, posts of stars are added when you look
</callout>

<table-of-contents />

---

## In plain words

Think of a very popular photo album that a billion people share.

- **Adding a photo** is like bringing a film to a photo lab. You hand it in, get a receipt, and the lab makes small, medium and large prints while you do something else.
- **Looking at your feed** is like finding a personal album on your desk every morning, already filled with your friends' new pictures. Somebody prepared it while you slept.
- **The heavy pictures** are kept in shops near you, not in one warehouse on the other side of the world.

Those are the three jobs of the design: take in photos, prepare feeds, and deliver images fast. The text of the app is tiny. **The pictures are nearly all of the work.**

---

## What we are building

<columns>
<column>
### It must

1. Upload a photo or short video with a caption
2. Follow other people
3. Show a feed of new posts from people you follow
4. Like and comment
5. Show stories that disappear after 24 hours
</column>
<column>
### And it should be

- **Fast to open:** feed in under half a second
- **Never lose a photo** after saying "posted"
- **Always readable:** an old feed is better than an error
- **Relaxed about order:** a like count may be a few seconds old
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out on purpose:</b> direct messages (see [Design WhatsApp](/wiki/system-design/design-whatsapp)), ads, shopping, and how the ranking model is trained.
</callout>

---

## Rough numbers

| Assumption | Calculation | Result |
| --- | --- | --- |
| 500 million people a day, 100 million new photos a day | 100M ÷ 86,400 seconds | about **1,160 uploads a second** |
| Each person opens the feed 10 times a day | 5 billion ÷ 86,400 | about **58,000 feeds a second** |
| Original 2 MB plus smaller sizes 0.5 MB | 100M × 2.5 MB | **250 TB a day**, about 91 PB a year |
| The text of one post, 500 bytes | 100M × 500 B | only 50 GB a day |

What the numbers tell us: reading is about **50 times** more common than writing, and pictures are **5,000 times** bigger than their text. So store them in different places, and spend your effort on reading.

---

## The data

| Table | Main fields | Where | Why there |
| --- | --- | --- | --- |
| users | id, name, photo | SQL, split by user | Small and changes rarely |
| posts | id, author, caption, image keys, time | Wide-column or sharded SQL, by author | Huge, always read by author or id |
| follows | follower, followed, time | Stored twice, once per direction | "Whom do I follow" and "who follows me" are both needed |
| likes | post, user | Key-value, by post | One row per person stops double likes |
| feeds | user, list of post ids | Memory (Redis) | Read on every app start |
| the images | the files themselves | Object storage behind a CDN | Cheap, endless, near the user |

The feed holds only **ids**, not the posts. If someone edits a caption, nothing in a million feeds has to change.

---

## Uploading a photo

A simple design sends the photo to our server, which saves it. That fails quickly: 1,160 uploads a second of 2 MB would push more than 2 GB a second through servers that should be answering small requests.

So the app sends the file **straight to storage**, using a link that we sign and that works for a few minutes only.

![Flow diagram: App, Post service, Object storage, Image workers](diagram:flow-b930ccf3c1e1.svg)

- **Several sizes** because a small grid picture does not need 2 MB. The phone asks for the size it needs
- **Remove hidden data:** photos from a phone can contain the exact place they were taken
- **Bad network?** Upload in pieces and continue from the last good piece, see [File Chunking](/wiki/system-design/file-chunking)
- **The user sees the photo at once.** The app shows its own local copy while the work continues

---

## Building the feed

### Option A: collect when asked (pull)

When you open the app, look up the 300 people you follow, get the latest posts of each, and mix them by time. Easy to write, no preparation. But it is 300 lookups for every opening, 58,000 times a second.

### Option B: deliver when posted (push)

When someone posts, put the post id into the stored feed of every follower. Opening the app is then a single quick read. But a star with 200 million followers creates 200 million writes for one picture, and most of those followers will not even look today.

### What we do: both

![Ordinary people are delivered in advance, stars are added when you look](sd-instagram-hybrid.svg)

1. Ordinary author: **push** to followers who were active lately
2. Author with very many followers: do nothing. Their newest posts are kept in one shared list
3. When you open the app: take your prepared feed, add the new posts of the stars you follow, sort, done
4. Came back after a month? Your feed is built once with option A, then kept up to date again

The same question for text posts is discussed in [Design Twitter](/wiki/system-design/design-twitter).

---

## From "newest first" to "best first"

A feed sorted by time buries your sister's wedding under forty posts from a shop. So there are two steps:

1. **Collect** about 500 candidates, by the method above plus some suggestions
2. **Score** each: how close are you to this person, do you like this kind of post, how new is it? Show the best 50

If the scoring service is slow or down, show the newest first. People get a slightly worse feed, not an error. How such a system learns is in [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system).

---

## Delivering the images

An image has a long, unique address and **never changes**. If the author edits it, the new version gets a new address. That makes caching perfect: a copy can be kept forever, on the phone and in the CDN, with no risk of being outdated.

![Flow diagram: Phone, own cache, CDN near the user, CDN shield, one per region](diagram:flow-53bbc9e0dba2.svg)

If 95% of requests are answered by the CDN, storage sees one in twenty. For private accounts, the address carries a signature that expires, so a copied link stops working.

---

## Stories

Stories are posts with two differences: they end after 24 hours, and people want to know **who has seen them**.

- Save them with an expiry time, and check the time when reading too. Automatic deletion may come late
- The row of circles at the top is a small prepared list per user: whom to show, and seen or not
- "Seen by" is one row per viewer, written in groups, and deleted together with the story

---

## When things go wrong

| Problem | What the user notices | What we do |
| --- | --- | --- |
| Feed memory is lost | Nothing, or a slower first opening | Rebuild from posts and follows. The feed is only a copy |
| Image workers fall behind | Own photo is there, friends see it a minute later | The queue waits, and more workers start |
| One region goes down | Slower for some minutes | Send users to another region, see [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery) |
| Somebody unfollows | Old posts still in the feed | Filter them out while showing |
| A post is deleted | Its id is still in many feeds | The id leads to nothing, so skip it |

---

## Deep dive (interview Q&A)

<toggle>
Why not store images in the database?

They would fill its memory and backups with bytes it cannot search or sort. Object storage costs far less per gigabyte, grows without limit, and can be placed behind a CDN directly. The database keeps only the address. See [Blob/Object Storage](/wiki/system-design/blob-object-storage).
</toggle>

<toggle>
How do you count likes on a post that gets a million in an hour?

Save one row per person so nobody counts twice, and add the numbers up in batches through a split counter. See [Distributed Counters](/wiki/system-design/distributed-counters).
</toggle>

<toggle>
How do you make endless scrolling work while new posts arrive?

Give the app a marker for the last post it has seen, and continue from there. Page numbers would repeat or skip posts, because everything moves down when something new comes in. See [API Design](/wiki/system-design/api-design).
</toggle>

<toggle>
How do you decide who counts as a star?

By cost: followers × posts per day. A fixed limit such as 100,000 followers is a good start. Store the decision with the account, because the feed reader has to know which authors to add when reading.
</toggle>

<toggle>
How do you split the posts over many machines?

By author id, so a profile page reads from one place. To avoid one machine getting all the stars, use many small parts and move the busy ones. Popular posts are served from cache anyway.
</toggle>

<toggle>
What about forbidden pictures?

Compare each upload with a list of fingerprints of known bad images before it is published, let a model score the rest, and send unclear ones to people. Do it in the image workers, between upload and "published".
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Images in object storage with a CDN, posts and follows modelled, a feed that works |
| Senior | Direct upload, push and pull compared with numbers, the mixed solution, feeds as rebuildable copies |
| Staff | Cost of storage and delivery, ranking with a fallback, several regions, privacy and moderation |

---

## Interview cheatsheet

- "Pictures are nearly all the bytes, feeds are nearly all the requests"
- Signed link, upload directly to storage, workers make the sizes
- Push for normal people, pull for stars, merge when reading
- Store ids in feeds, never whole posts
- Images never change, so cache them forever
- A feed is a copy: losing it is slow, not sad
