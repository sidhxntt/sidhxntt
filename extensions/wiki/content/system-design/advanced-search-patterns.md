---
title: "Advanced Search Patterns"
slug: "advanced-search-patterns"
section: "Domain Knowledge"
group: "Search Engine Mechanics"
order: 3022
icon: "📟"
cover: "/wiki/covers/hudsonriverschool-rockymountainslanderspeak.jpg"
coverPosition: "100%"
---

<callout icon="🛍️" color="yellow_bg">
**A good shop assistant does not only hear the words. She knows what is in stock and what suits you.**

- Text score times own signals, with a brake on popularity
- Personal, but only a little
- Suggestions while typing, in under 100 ms
</callout>

<table-of-contents />

---

## In plain words

You go into a shoe shop and say "running shoes". A bad assistant brings everything with these words on the box, among them a pair that is sold out and one for children. A good one thinks along: *What does she already wear? What do we have in her size? What do most people like?*

And the very good one brings the right thing while you are still saying "runn...".

A search that only compares words is the bad assistant. This page is about the way to the good one: **own signals, the person, completing what is typed, and looking after it.**

---

## 1) More than words: signals of your own

[The TF-IDF Problems](/wiki/system-design/the-tf-idf-problems) gives a score for how well the words fit. In a shop, that is only a part:

- In stock?
- Bought often? Well rated?
- Delivered quickly?
- New?

A simple form:

> **final score = words x popularity x stock**

```python
import math


def final(p):
    popularity = 1 + 0.2 * math.log10(1 + p["sold"])        # brake: 10,000 sold is not 1,000 times better than 10
    stock = 1.0 if p["stock"] else 0.3
    return p["words"] * popularity * stock


products = [
    {"name": "Runner Pro", "words": 8.0, "sold": 5, "stock": True},
    {"name": "City Runner", "words": 6.5, "sold": 9000, "stock": True},
    {"name": "Runner Max", "words": 9.0, "sold": 4000, "stock": False},
    {"name": "Bestseller socks", "words": 1.0, "sold": 90000, "stock": True},
]
for p in sorted(products, key=final, reverse=True):
    print(f"{final(p):4.1f}  {p['name']:<17} words {p['words']}, sold {p['sold']}, {'in stock' if p['stock'] else 'sold out'}")
```

```txt
11.6  City Runner       words 6.5, sold 9000, in stock
 9.2  Runner Pro        words 8.0, sold 5, in stock
 4.6  Runner Max        words 9.0, sold 4000, sold out
 2.0  Bestseller socks  words 1.0, sold 90000, in stock
```

- The best word match is sold out and falls behind
- The popular one overtakes the slightly better match
- The socks stay last, although nearly everyone buys them. **That is what the brake is for:** without the logarithm, socks would be at the top of every search

**Real no-goes are not scored but filtered:** "not available in your country" does not belong lower down, but out.

### Learning instead of guessing

Who says that popularity counts 0.2? Large shops let a model learn it from clicks and purchases (*learning to rank*). Beware: people click on what is **at the top**, because it is at the top. If you learn from this without correction, the present order confirms itself for ever.

---

## 2) Who is asking?

"Jaguar": the animal, the car, or the sports club? "Headphones": for the studio or for the underground?

You collect a small profile: favourite categories, brands, price range, size. And it shifts the score **a little**.

![The same word, two people](sd-advsearch-person.svg)

**What to look out for:**

- **Limit it.** At most 20 to 30% influence. If somebody buys a gift for a child once, she does not want to see toys for a year
- **Let it fade.** Last week counts more than last year
- **The present visit counts most.** Three clicks on hiking boots say more than two years of history
- **New visitors:** simply show what most people want
- **Leave something surprising in it,** otherwise everyone sees only what they already know
- **Say it and let people switch it off.** Behaviour is personal data

---

## 3) Completing while typing

After "run", "running shoes" appears. This must be **faster than typing**: under 100 ms, and that for **every** letter. So five to ten times as many requests as the search itself.

**How it works:** collect what people have searched for, count, and for each beginning remember the ten best:

```txt
r    -> red dress, running shoes, rucksack, ...
ru   -> running shoes, rucksack, rug, ...
run  -> running shoes, running watch, ...
```

All calculated beforehand. When typing, it is only looked up. The whole design with numbers: [Design Search Autocomplete](/wiki/system-design/design-search-autocomplete).

**What makes it good:**

- **Forgive typing errors.** "runing" is only one letter away. But only from three or four letters, before that everything is similar to everything
- **What is trending now.** Count the last hours more strongly
- **Filter.** Insults, names of private people, things that are illegal. A suggestion looks like **your** opinion
- **Never lead to an empty page.** Only suggest what has results

**In the browser:** wait 50 to 100 ms after each key before you ask (*debounce*), and throw away answers that arrive late. Otherwise the suggestions for "ru" suddenly appear under "running".

---

## 4) Finding what is meant

"Something warm for the feet" and "wool socks" have no word in common.

- **Synonyms:** by hand, for the 100 most important ones. Old-fashioned and very effective
- **Vectors:** texts become points, and similar meaning lies close together ([Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search))
- **Both together.** Words for names and numbers, vectors for meaning

**And recognise what is meant:** "red Nike shoes under 5000" contains a colour, a brand, a category and a price. If you turn this into **filters**, it is better than any score.

---

## 5) When nothing is found

The page "no results" is where people leave. Better, step by step:

1. Correct typing errors: "Results for *running*"
2. Demand less: three of four words are enough
3. Search by meaning
4. Popular things from the presumed category

---

## 6) Looking after it

A search is never finished. Every week look at:

- **The most frequent questions without results.** The best to-do list there is. Often a synonym is missing, or really a product
- **Questions without a click:** something was found, but nothing suitable
- **How far down** people click
- **Speed,** the slowest 1%

And make changes with an **A/B test**: half of the people see the new order. Does more get bought, or only more clicked?

---

## The whole thing in one picture

![Flow diagram: Question, Understand: errors, filters, Words, Meaning, 500 candidates, Rank: words, stock, popularity, person, 10 results](diagram:flow-f41e7bea2145.svg)

First roughly, then exactly: [The Two-Stage Processing Pattern](/wiki/system-design/the-two-stage-processing-pattern).

---

## Common mistakes

- Popularity without a brake
- Personalising before the basic search is good
- Fuzzy search on article numbers: "A100" then finds "A101"
- Selling places at the top without saying so. It costs trust

---

## Deep dive (interview Q&A)

<toggle>
How do you get new products to the top, which nobody has bought yet?

They have no numbers, so they stay at the bottom, so they get no numbers. Give them a small bonus for the first two weeks, or reserve one or two places for new things. After that, real numbers decide.
</toggle>

<toggle>
All of this in 200 ms?

Understanding 10 ms, words and vectors at the same time 50 ms, fetching the profile from a cache 5 ms (at the same time), ranking 500 candidates 30 ms, loading ten products 20 ms. That leaves reserve for the network. If ranking takes too long, the simple order is shown.
</toggle>

---

## Interview cheatsheet

- Words x own signals, with a brake. Exclusions are filters
- Person: a little, fading, can be switched off
- Completing: beforehand, under 100 ms, filtered
- Words and meaning together
- "No results" is the to-do list. Changes by A/B test
