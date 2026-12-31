---
title: "Design a Recommendation System"
slug: "design-a-recommendation-system"
section: "Real Use Cases"
group: ""
order: 4030
icon: "✨"
cover: "https://images.unsplash.com/photo-1634126979488-d117338f5c4d"
coverPosition: "50%"
---

<callout icon="🎁" color="blue_bg">
**A good bookseller with 100 million books: first three shelves, then twenty books, then a proper look at each.**

- First roughly, then precisely, because the good judgement is expensive
- What it shows today decides what it learns from tomorrow
- "What is good?" is not a technical question
</callout>

<table-of-contents />

---

## In plain words

You go into a bookshop with 100 million books and ask: "What would I like?"

A good bookseller does not read you the title of every book. She thinks in steps: "You liked crime novels last time, so these three shelves." From them she picks 20 books. Then she looks at each one more closely: "This one is too bloody for you, that one is perfect." Finally she makes sure that there are not five books by the same author on the pile, and puts something surprising on top.

A recommendation system works exactly like that: **first roughly, then precisely.** Because the good judgement is slow, you may only use it on a few.

And something else is special: **what it shows today decides what it learns from tomorrow.** Whoever only ever shows crime novels never finds out that you would also like poems.

---

## What we are building

<columns>
<column>
### It must

1. A personal list of 20 things, more when scrolling
2. React to what I have just done
3. Work for new people and new things
4. Respect "I don't want to see this"
</column>
<column>
### And it should be

- **Quick:** under 200 ms
- **Always there,** if need be with something simple
- **New things** after minutes
- **Every change** can be tested and taken back
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> advertising, checking for forbidden content, searching. How Netflix does it is on [System Design Netflix](/wiki/system-design/system-design-netflix).
</callout>

---

## Rough numbers

- 100 million people x 10 openings = 1 billion a day, 11,600 a second, at peak 35,000
- 100 million things, each with a list of 128 numbers: 51 GB
- 20 shown each time = **20 billion** "was shown" events a day
- If we judge 1,000 candidates each: 35,000 x 1,000 = **35 million judgements a second**

The last line is the bill. That is why there is a funnel.

---

## The funnel

![From everything to twenty, in 200 milliseconds](sd-rec-funnel.svg)

### Stage 1: fetch candidates (cheap, rough)

Several simple sources at the same time, each brings a few hundred:

- Things **close to my taste** (see below)
- Similar to what I liked last
- New from people I follow
- What is popular in my region at the moment

What counts here: **don't miss anything good.** A few unsuitable ones do no harm, they are thrown out later.

### Stage 2: sort out

Already seen, blocked, sold out, not allowed in this country.

### Stage 3: judge (expensive, precise)

A model looks at each candidate together with me and estimates **several** things: will he click? Watch to the end? Hide it? From these one number is made:

> points = 1 x (clicks) + 4 x (watches to the end) − 20 x (hides)

**These weights are not technology, they are the philosophy of the company.** Whoever only rewards clicks gets screaming headlines.

### Stage 4: put together

Now look at the list **as a whole**: not three in a row by the same person, something fresh in between, and two places for an experiment.

---

## How does a computer know my taste?

Imagine a map on which people and things have a place. Whoever likes similar things lives close together. And next to each person lie the things he would like.

Two networks learn this map: one gives people a place, the other gives things. They are trained with millions of examples of "she liked that" until suitable pairs lie close together. This is called a **two-tower model**.

The practical part: the places of all things can be calculated **beforehand** at night. When I open the app, only **my** place has to be calculated, and then: who is nearby? ([Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search))

A tiny version, only from "who liked what":

```python
import numpy as np

things = ["crime 1", "crime 2", "crime 3", "poems 1", "poems 2", "cooking 1", "cooking 2"]
liked = np.array([                                   # rows: people, columns: things
    [1, 1, 0, 0, 0, 0, 0],
    [1, 1, 1, 0, 0, 0, 0],
    [0, 1, 1, 0, 0, 1, 0],
    [0, 0, 0, 1, 1, 0, 0],
    [0, 0, 0, 1, 1, 0, 1],
    [0, 0, 0, 0, 0, 1, 1],
], dtype=float)

rng = np.random.default_rng(0)
people, items = rng.normal(0, .1, (6, 3)), rng.normal(0, .1, (7, 3))   # 3 numbers = the place on the map
for _ in range(4_000):                               # push suitable pairs together, unsuitable ones apart
    error = liked - people @ items.T
    people += .02 * (error @ items - .05 * people)
    items += .02 * (error.T @ people - .05 * items)

for who, name in ((0, "read crime 1 and 2"), (3, "read poems 1 and 2")):
    points = people[who] @ items.T
    points[liked[who] > 0] = -9                      # not what he already knows
    best = np.argsort(-points)[:2]
    print(f"{name:<20} -> {[(things[i], round(float(points[i]), 2)) for i in best]}")
```

```txt
read crime 1 and 2   -> [('crime 3', 0.51), ('poems 1', 0.08)]
read poems 1 and 2   -> [('cooking 2', 0.37), ('crime 1', 0.14)]
```

Nobody told the program what "crime" is. It noticed it from the fact that the same people like the same things.

---

## The whole system

![Flow diagram: Open app, Candidates, Sort out, Judge, Put together, 20 things, Stream, Training at night](diagram:flow-e500caa90404.svg)

It is a **circle**. What was shown and what happened flows back, and tomorrow's model learns from it. Therefore each event also carries the **place** in the list and the **version of the model**.

---

## Two classic traps

<toggle>
<b>Trap 1:</b> in training, the world looks different from reality

In training, an SQL program calculates "clicks in the last 7 days". In the app, a Java program does the same. One counts up to midnight, the other up to now. Two almost identical numbers, and the model becomes mysteriously worse as soon as it goes live.

**Solution:** calculate each fact in only one place and use it for both (*feature store*). Or, even simpler: when judging, **write down the numbers used**, and train with exactly these later.
</toggle>

<toggle>
<b>Trap 2:</b> looking into the future

You train with yesterday's purchases, and one of the facts is "number of purchases in December", which already contains yesterday. The model learns to copy from the solution. On paper it is brilliant, in reality useless.

**Solution:** for each example only facts as they were **at that moment**.
</toggle>

---

## New people, new things

**A new person:** you know nothing. So first popular things from his region and language. Perhaps three questions at the start. And then react **within the session**: two clicks on cooking are already a hint.

**A new thing:** nobody has clicked it, so nobody recommends it, so nobody clicks it. A vicious circle. So look at the content (text, picture, who made it), and **give it a few hundred showings for free**. Then you know more.

---

## Do people click it because it is good, or because it is at the top?

Whatever is in first place gets clicked more often, even if it is rubbish. If the model learns from it naively, it thinks: "What was at the top was good", and puts it at the top again.

```python
import random

random.seed(9)
quality = {"A": .10, "B": .12, "C": .08, "D": .11, "E": .20}           # true, but unknown to the system
SEEN = [1.0, .6, .4, .25, .15]                                          # who even looks at place 1, 2, 3 ...


def run(correct, explore, days=30):
    clicks, shown = dict.fromkeys(quality, 1.0), dict.fromkeys(quality, 10.0)
    for _ in range(days * 2_000):
        order = sorted(quality, key=lambda k: -clicks[k] / shown[k])
        if random.random() < explore:
            random.shuffle(order)
        for place, k in enumerate(order):
            shown[k] += SEEN[place] if correct else 1
            clicks[k] += random.random() < SEEN[place] * quality[k]
    return sorted(quality, key=lambda k: -clicks[k] / shown[k])


print("true order:                 ", sorted(quality, key=lambda k: -quality[k]))
print("naive, always the best:     ", run(correct=False, explore=0))
print("place included, 5% by chance:", run(correct=True, explore=.05))
```

```txt
true order:                  ['E', 'B', 'D', 'A', 'C']
naive, always the best:      ['E', 'D', 'A', 'B', 'C']
place included, 5% by chance: ['E', 'B', 'D', 'A', 'C']
```

The naive system keeps B, in truth the second best, in fourth place forever. B never gets the chance to show what it can do.

**Solution:** take the place into account when learning, and mix up a small part of the lists by chance. That costs a little today and is the only way to learn something new.

---

## Is it better?

| Where | Measured with | Question |
| --- | --- | --- |
| Candidates | Recall@K | Was the good one even in there? |
| Judging, on old data | NDCG, AUC | Are the good ones at the top? |
| **For real, with an A/B test** | Do people come back? Hide less? | Is it really better? |

Only the last line counts. Many models are better on paper and worse in real life. And watch out for the choice of number: "more clicks" can mean "more disappointment".

---

## When something fails

| Failure | What the user sees |
| --- | --- |
| Judging takes too long | After 120 ms: candidates in the simple order |
| One source of candidates is down | The others are enough |
| Facts are missing | Average values |
| Everything down | A finished list "popular in your region" from the cache |
| New model behaves strangely | Back to the old version in one step |

An empty page is the only thing that must never happen.

---

## Deep dive (interview Q&A)

<toggle>
How does the system react within seconds and not only tomorrow?

The model stays the same, but its **facts** are fresh: my last 50 actions come from the stream within seconds. So "just watched three cooking videos" goes into the next judgement without anybody training anew.
</toggle>

<toggle>
People only see more and more of the same.

This is the danger of the circle. Against it: variety when putting together, places for something unexpected, an upper limit per topic, and measure how many **different** things somebody sees in a month. And a button "reset my recommendations".
</toggle>

<toggle>
How do you bring in a new model?

First let it calculate along without showing it. Then 1% of the people, one or two weeks, compare return and hiding. Then more. Keep a small group permanently on a very simple list: it shows whether the whole effort is worth it.
</toggle>

<toggle>
35 million judgements a second are too expensive.

Insert another stage: a small model makes 200 out of 1,000, and only these go to the large one. In addition, judge in bundles on graphics cards, and keep the list for a few minutes for scrolling. See [The Two-Stage Processing Pattern](/wiki/system-design/the-two-stage-processing-pattern).
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Candidates then judging, recording events |
| Senior | Facts from one place, new people and things, time per stage, A/B test |
| Staff | The circle and its dangers, what "good" means, looking into the future, chance as an investment, costs |

---

## Interview cheatsheet

- Draw the funnel: 100 million, 1,000, 100, 20
- At the front miss nothing, at the back be precise
- The system creates its own teaching material, so a bit of chance
- Same facts in training and live
- Place in the list falsifies clicks
- First ask: what is "good"? Clicks, time, or that people come back?
