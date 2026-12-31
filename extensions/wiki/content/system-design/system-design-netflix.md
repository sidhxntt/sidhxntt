---
title: "System Design Netflix"
slug: "system-design-netflix"
section: "Real Use Cases"
group: ""
order: 4022
icon: "🌌"
cover: "https://images.unsplash.com/photo-1635776062764-e025521e3df3"
coverPosition: "50%"
---

<callout icon="🍿" color="blue_bg">
**A cinema chain that knows beforehand what will be in demand on Friday, and brings the films to every cinema at night.**

- Small catalogue, gigantic sending
- The cloud thinks, the boxes nearby deliver
- Everything has a replacement if it fails
</callout>

<table-of-contents />

---

## In plain words

Compare a flea market with a cinema chain.

- **YouTube is the flea market:** anyone brings something, a million new things a day, and nobody knows what will be popular tomorrow
- **Netflix is the cinema chain:** a few thousand carefully chosen films. And they **know beforehand** what will be in demand on Friday evening

If you know that in advance, you can bring the film reels to **every single cinema during the night**, when the roads are empty. In the evening nothing has to be transported any more.

That is the whole difference, and it changes the design from the ground up. The general things about films are in [Video Transcoding and Playback](/wiki/system-design/video-transcoding-and-playback) and [YouTube System Design](/wiki/system-design/youtube-system-design). Here is what is special.

---

## What we are building

<columns>
<column>
### It must

1. Browse and choose
2. Play, and continue on another device
3. Suggestions
4. Only show what is allowed in this country
</column>
<column>
### And it should be

- **Starting in a second or two, never stopping**
- 100 million people a day, an hour each
- On televisions that are ten years old
- Standing, even if a data centre falls out
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> making the films, invoices, advertising.
</callout>

---

## Rough numbers

- 100 million x 1 hour. In the evening perhaps 15 million at the same time
- At 5 Mbit/s: **75 Tbit/s**
- Catalogue: about 10,000 titles. A film in all versions and languages about 100 GB: **1 PB.** That is not much! It fits into a few cupboards

Compare: little storage, gigantic sending. With YouTube both are gigantic. **1 PB can be copied to many places. That is the key.**

---

## Boxes at the internet provider

![At night the boxes are filled, in the evening the film travels only a few kilometres](sd-netflix-boxes.svg)

Netflix gives the internet providers servers full of disks free of charge (*Open Connect Appliances*), and they stand directly in their buildings.

- **The provider saves** a lot of money, because the films no longer come in through its expensive external line
- **Netflix saves** the fees for foreign CDNs
- **The viewer** gets it from a few kilometres away

Each box has room for only a part of the catalogue. So calculate every day: *what will probably be watched here tomorrow?* In the quiet hours (roughly 2 to 8 at night) exactly that is loaded.

```python
import random

random.seed(5)
TITLES = 10_000
views = [1 / (rank + 5) ** 0.9 for rank in range(TITLES)]             # a few are watched a lot, many hardly ever
size = [random.uniform(40, 160) for _ in range(TITLES)]              # GB with all versions
total_views, total_size = sum(views), sum(size)


def filled(room_tb, order):
    room, share = room_tb * 1000, 0
    for i in order:
        if size[i] <= room:
            room -= size[i]
            share += views[i]
    return share / total_views


by_value = sorted(range(TITLES), key=lambda i: -views[i] / size[i])   # most views per GB first
at_random = random.sample(range(TITLES), TITLES)
print(f"whole catalogue: {total_size / 1000:,.0f} TB")
for room in (50, 100, 200, 400):
    print(f"box with {room:>3} TB ({room / total_size * 1000:>3.0%} of it): "
          f"well chosen {filled(room, by_value):.0%} of all views, at random {filled(room, at_random):.0%}")
```

```txt
whole catalogue: 1,002 TB
box with  50 TB ( 5% of it): well chosen 53% of all views, at random 5%
box with 100 TB (10% of it): well chosen 63% of all views, at random 12%
box with 200 TB (20% of it): well chosen 74% of all views, at random 22%
box with 400 TB (40% of it): well chosen 85% of all views, at random 41%
```

A box with a tenth of the catalogue covers more than half of all views if it is filled cleverly. For the rest there are larger boxes one step further away.

With several boxes and levels nearly everything comes from close by. Only a small rest travels far.

---

## Pressing "play"

![Flow diagram: Television, Netflix in the cloud, Box nearby](diagram:flow-72b44f769820.svg)

**The division is important:** the **cloud** thinks (accounts, catalogue, suggestions, rights), and the **boxes** only deliver files. A box knows nothing about people and can be exchanged at any time.

If the cloud fails, whoever is already watching continues undisturbed.

---

## Versions, but thoroughly

YouTube has to be quick. Netflix has **weeks** until a film appears, and it will be watched millions of times. So much more effort is worthwhile:

- **An own ladder for each film.** A cartoon looks perfect with 1.5 Mbit/s, an action film needs 6
- Even **scene by scene**
- Hundreds of combinations of resolution, codec, sound, for all devices

With the same quality this saves a noticeable part of the data. At 75 Tbit/s even one tenth is an enormous amount.

---

## The start page

Every row, every order, even the preview picture is different for each person. To calculate all this when it is opened would be too slow. So:

- **At night:** prepare the rows for every person
- **During the day:** adjust to what he has just watched
- **When opening:** only read it. If that is missing, there is a general page for the country

More on this: [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system). Judged by whether people really watch to the end, not by clicks.

---

## "Continue watching"

The device reports the position every few seconds. 15 million devices, every 10 seconds: 1.5 million a second. A wide-column database (Netflix is known for using Cassandra), key: person, inside it the titles. The latest one wins. Slightly too old is harmless.

---

## Rights by country

A film may be shown in India but not in Germany, and only until 31 March. So:

- Catalogue per country, calculated beforehand
- **Checked again when pressing play,** not only when displaying
- The country is recognised by the network address. VPN addresses are blocked, with errors in both directions

And the pieces are encrypted. The key comes with a licence that expires (DRM).

---

## What if a region falls out?

Netflix runs in several cloud regions **at the same time**, and each is able to take over for another. Regularly it is practised for real: a whole region is emptied, in the middle of the day. And a program randomly switches off servers during working hours, so that nobody gets used to everything always running ([Failure Handling Patterns](/wiki/system-design/failure-handling-patterns), [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery)).

Every part has a replacement:

| Fails | The viewer sees |
| --- | --- |
| Suggestions | General popular titles |
| "Continue watching" | Row is missing for a while |
| Search | Browse by genre |
| A box | Nothing, the player takes the second address |
| Licence service | Nothing new can start. So this is the best protected part |

---

## YouTube or Netflix? In the interview

| | YouTube | Netflix |
| --- | --- | --- |
| New films | 500,000 a day | A few dozen |
| Popularity | Unknown | Predictable |
| Transport | On request, then stored | **Beforehand, at night** |
| Effort per film | Little, quick | Very much |
| Storage | Exabytes | About a petabyte |
| Difficult | Accepting, checking, storage cost | Sending, devices, rights |

---

## Deep dive (interview Q&A)

<toggle>
A long-awaited series appears at 9 o'clock worldwide.

Perfectly predictable: the episodes have been on all boxes for days, only the release is missing. The danger is not the films but the cloud: millions press play in the same minute. So licences and catalogue are warmed up beforehand, more machines started, and suggestions simplified for an hour.
</toggle>

<toggle>
Why does the television not simply always choose the best quality?

It looks at its reserve. At the beginning it is empty, so it begins low and climbs up. If the reserve is large, it dares more. Netflix found that deciding mainly by the reserve causes fewer stops than guessing the speed of the line.
</toggle>

<toggle>
Would you build your own boxes for a start-up?

No. An ordinary CDN, and from a certain size two. Own hardware is only worth it when the bill for sending is one of the largest of the whole company, and the providers have an interest in taking your boxes in.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Cloud for thinking, CDN for delivering, versions, position |
| Senior | Predictable, so distribute beforehand. A replacement for each part, rights when playing |
| Staff | Cost of sending, which film on which box, failure of a region practised |

---

## Interview cheatsheet

- Small catalogue, gigantic sending
- Predictable: fill the boxes at night
- The cloud thinks, the boxes deliver
- An own ladder for each film, because it is worth it
- Everything has a replacement, except the licence
