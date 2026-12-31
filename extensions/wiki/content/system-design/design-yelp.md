---
title: "Design Yelp"
slug: "design-yelp"
section: "Real Use Cases"
group: ""
order: 4008
icon: "🥇"
cover: "https://images.unsplash.com/photo-1649861742672-20152f77c1f5"
coverPosition: "50%"
---

<callout icon="🍕" color="blue_bg">
**"Pizza, near me, open now, good": find, judge and write down, for 200 million shops.**

- A search engine as a copy, a normal database as the truth
- 5.0 from two people is not better than 4.6 from a thousand
- A review is stored safely first, everything else follows
</callout>

<table-of-contents />

---

## In plain words

You are hungry in a strange town: "Pizza, near me, open now, good." A friend who knows the place would say at once: "Go to Luigi's."

An app such as Yelp has to be this friend, for 200 million shops. For that it needs three quite different abilities:

- **Finding** by place **and** words **and** opening times at the same time
- **Judging:** is 5.0 from two people better than 4.6 from a thousand?
- **Writing down** new reviews without losing any

---

## What we are building

<columns>
<column>
### It must

1. Search: words, place, filters
2. A page for each shop, with reviews
3. Write a review, with stars and pictures
</column>
<column>
### And it should be

- **Quick:** search in under 200 ms, page in under 100 ms
- **Built for reading:** 1,000 times more reading than writing
- **Never lose a review.** The average may be a few seconds behind
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> advertising, detecting false reviews in detail, table reservations.
</callout>

---

## Rough numbers

- 200 million shops, 2 KB each: 400 GB
- 500 million reviews, 1 KB each: 500 GB, plus pictures in object storage
- **50,000 searches a second** at peak
- New reviews: perhaps 50 a second

So the search is the main work. Writing is hardly noticeable.

---

## Search

"Pizza within 2 km, open now." The normal database can do one of them well: words **or** place. Together over 200 million rows and 50,000 times a second, you need a search engine that keeps both indexes ([Elasticsearch Architecture Essentials](/wiki/system-design/elasticsearch-architecture-essentials), [Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction)).

![Two worlds: the truth on the left, the copy for searching on the right](sd-yelp-design.svg)

### In two steps

1. **Roughly:** the search engine finds 500 that fit (words, circle, category, open)
2. **Exactly:** a small program ranks these by distance, stars, price, popularity. See [The Two-Stage Processing Pattern](/wiki/system-design/the-two-stage-processing-pattern)

### "Open now"

Do not calculate it for every shop while searching, and do not store "is open", which would change all the time. Store the opening times as **minutes of the week**: Monday 0:00 is 0, Sunday 23:59 is 10,079. "Open now" is then a simple from-to comparison in the index. In the time zone of the **shop**, and with an extra list for public holidays.

### Dividing

By **region**. A search in Mumbai never needs a shop in Madrid, so it asks only a few pieces. Large cities get several.

---

## Stars: what is really better?

Two pizzerias. One has 5.0 from 2 reviews, the other 4.6 from 1,000. Sorted by average, the first wins. But two reviews may be the owner and his mother.

The solution: give everybody some **average reviews to begin with**. As if 20 people had already given the usual 3.8. With few real ones, that dominates, with many it no longer matters:

```python
import math

USUAL, WEIGHT = 3.8, 20


def smoothed(stars, n):
    return (USUAL * WEIGHT + stars * n) / (WEIGHT + n)


def score(p):
    return smoothed(p["stars"], p["n"]) - 0.25 * math.log2(1 + p["km"])         # nearer is better, with a brake


shops = [
    {"name": "Mum's Pizza", "stars": 5.0, "n": 2, "km": 0.8},
    {"name": "Luigi's", "stars": 4.6, "n": 1000, "km": 1.2},
    {"name": "Far but great", "stars": 4.8, "n": 3000, "km": 9.0},
    {"name": "Corner Slice", "stars": 3.6, "n": 400, "km": 0.1},
]
print("by average:", " > ".join(p["name"] for p in sorted(shops, key=lambda p: -p["stars"])))
for p in sorted(shops, key=score, reverse=True):
    print(f"{p['name']:<14} shown {p['stars']}  smoothed {smoothed(p['stars'], p['n']):.2f}  {p['km']} km -> {score(p):.2f}")
```

```txt
by average: Mum's Pizza > Far but great > Luigi's > Corner Slice
Luigi's        shown 4.6  smoothed 4.58  1.2 km -> 4.30
Far but great  shown 4.8  smoothed 4.79  9.0 km -> 3.96
Mum's Pizza    shown 5.0  smoothed 3.91  0.8 km -> 3.70
Corner Slice   shown 3.6  smoothed 3.61  0.1 km -> 3.58
```

**Shown** is still the honest average with the number beside it. Only the **order** uses the smoothed one.

---

## The page of a shop

- Name, address, times, photos: change seldom. Cache, for minutes to hours
- **Average and number are ready calculated** in the row of the shop. Never average 10,000 reviews when opening the page
- Reviews in portions of 20, "continue after this one", not "page 57"
- Pictures through a CDN

---

## Writing a review

![Flow diagram: Asha, Review service, Database, Worker](diagram:flow-15820d8750a2.svg)

**First safely stored, then everything else.** If the search engine is away at the moment, the review is there nevertheless.

- **Sum and number,** not the average. "Average = average + ..." goes wrong as soon as something arrives twice or is changed. If somebody changes 4 to 2: sum minus 2
- **One review per person and shop:** a unique key takes care of it
- **Asha sees her own at once,** because her page asks the main database for the first few seconds ([Consistency Models](/wiki/system-design/consistency-models))
- **Every night** calculate sum and number anew for a sample, and repair

How changes come into the search index: [Change Data Capture](/wiki/system-design/change-data-capture). Not by writing twice from the program: [Multi-System Data Sync](/wiki/system-design/multi-system-data-sync).

---

## False reviews

They exist as soon as money is involved. Beginning simply:

- 50 reviews in one hour for a shop that otherwise has two a month
- Many from new accounts, the same device, the same words
- Suspicious ones do **not** count towards the average at first, but are looked at

The writer should not be told in detail why, otherwise he learns.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Search engine | Popular searches from the cache for a while, and a list by category |
| Message to the index gets lost | The nightly comparison finds it |
| One shop is suddenly in the news | Cache, and only **one** request at a time refreshes it. Reviews are held back for checking |

---

## Deep dive (interview Q&A)

<toggle>
How do you deal with a map that the user pushes around?

Search in the visible rectangle instead of a circle. Wait until the movement stops. With many hits, do not show 5,000 pins, but groups per box ("37 here"), which the search engine can count itself. And round the rectangle a little, so that neighbours share the same cache.
</toggle>

<toggle>
Is distance as the crow flies good enough?

For the first 500 yes. For the best 20 you can fetch the real walking time from a route service and sort again. There is often a river in between. That costs about 50 ms, so only for a few.
</toggle>

<toggle>
How do you change the structure of the search index with 200 million shops?

Build a second index beside it, fill it from the main database, pass on new changes to both, compare results, switch the alias. Go back if necessary.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Search engine for words and place, average ready calculated, cache |
| Senior | Durable first, then derived. CDC, "open now" as a range, few reviews smoothed |
| Staff | Division by region, rebuilding the index, false reviews, measuring quality |

---

## Interview cheatsheet

- Three abilities: find, judge, write down
- Search engine is a copy, the database is the truth
- Store sum and number, smooth for the order
- Review safely stored first, everything else afterwards
- Opening times as minutes of the week
