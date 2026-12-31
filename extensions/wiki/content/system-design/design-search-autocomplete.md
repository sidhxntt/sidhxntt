---
title: "Design Search Autocomplete"
slug: "design-search-autocomplete"
section: "Real Use Cases"
group: ""
order: 4026
icon: "⌨️"
cover: "https://images.unsplash.com/photo-1618519764620-7403abdbdfe9"
coverPosition: "50%"
---

<callout icon="⌨️" color="blue_bg">
**You type "sys" and it already knows the rest. In truth it does not think at all at this moment, it thought last night.**

- A finished list for every beginning, only read out while typing
- Building may be slow, reading may not
- Most requests never reach our servers
</callout>

<table-of-contents />

---

## In plain words

You are talking to an old friend. You say: "Yesterday I was at the st...", and he already says "station?" He knows how you usually finish such sentences.

The search box does the same. You type "sys", and there it is: *system design*. It is so quick that you believe the computer is thinking along. In truth it does **not think at all** at this moment. It thought last night, and wrote down a finished list for every possible beginning. Now it only reads it out.

That is the secret of this whole task: **never calculate while somebody is typing.**

---

## What we are building

<columns>
<column>
### It must

1. For what has been typed so far, show the ten best completions
2. Popular first, and recent things count more
3. Show within minutes what everybody is suddenly searching for
4. Never show anything offensive
</column>
<column>
### And it should be

- **Quick:** under 100 ms, otherwise the user has already typed on
- **Always there:** an old list is better than none
- **May be out of date** by minutes
- If it fails, **searching itself still works**
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> the results page, correcting typing mistakes, voice input. How to find words by their beginning in general is on [Advanced Search Patterns](/wiki/system-design/advanced-search-patterns).
</callout>

---

## Rough numbers

- 100 million people x 10 searches = 1 billion searches a day
- Per search about 6 requests while typing = 6 billion a day, so **70,000 a second**, in the evening 200,000
- 100 million different searches x 30 characters = 3 GB. **It fits into memory!** Even with all the finished lists, across a few machines

So: a gigantic amount of reading, little data, may be a bit old. That cries out for calculating beforehand.

---

## Two paths that do not disturb each other

![At the top, slowly and thoroughly. At the bottom, only reading out](sd-auto-paths.svg)

**The slow path** (every hour, say): count the search logs, sort, throw out rare and forbidden things, write a finished list for each beginning, publish as a **finished package**.

**The quick path:** letter typed → take the list for this beginning → done.

The servers load the new package **beside** the old one and then switch over in one go. The running one is never touched. ([Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations) uses the same idea.)

---

## The structure: a tree of letters

![Each node already knows its best completions](sd-auto-trie.svg)

This is called a **trie**. You walk down letter by letter: s → y → s. And at the node *sys*, the ten best already **lie ready**. Without this, you would have to search through everything underneath, and for "s" that would be millions.

Let's build it, once with and once without the finished lists:

```python
import heapq
import random
import time


class Node:
    __slots__ = ("children", "score", "best")

    def __init__(self):
        self.children, self.score, self.best = {}, None, []


def build(counts, keep=10):
    root = Node()
    for text, score in counts.items():
        node = root
        for ch in text:
            node = node.children.setdefault(ch, Node())
        node.score = score

    def fill(node, prefix):                                     # from the bottom up
        found = [(node.score, prefix)] if node.score is not None else []
        for ch, child in node.children.items():
            found += fill(child, prefix + ch)
        node.best = heapq.nlargest(keep, found)
        return node.best
    fill(root, "")
    return root


def walk(root, prefix):
    node = root
    for ch in prefix:
        node = node.children.get(ch)
        if node is None:
            return None
    return node


def suggest(root, prefix):                                      # only read out
    node = walk(root, prefix)
    return [t for _, t in node.best] if node else []


def suggest_slow(root, prefix, keep=10):                        # search everything underneath
    found, todo = [], [(walk(root, prefix), prefix)]
    while todo:
        node, text = todo.pop()
        if node.score is not None:
            found.append((node.score, text))
        todo += [(c, text + ch) for ch, c in node.children.items()]
    return [t for _, t in heapq.nlargest(keep, found)]


rnd = random.Random(5)
parts = ["system", "design", "syntax", "samosa", "recipe", "score", "today", "near", "me", "cricket", "school", "salary", "python", "train"]
counts = {" ".join(rnd.sample(parts, rnd.randint(1, 4))): rnd.randint(1, 10_000) for _ in range(20_000)}
counts |= {"system design": 90_000, "system design interview": 60_000}
root = build(counts)
print(suggest(root, "sys")[:3])
for f in (suggest, suggest_slow):
    t = time.perf_counter()
    for _ in range(20):
        f(root, "s")
    print(f"{f.__name__:<13} for 's': {(time.perf_counter() - t) / 20 * 1e6:>9,.0f} microseconds")
assert all(suggest(root, p) == suggest_slow(root, p) for p in ("s", "sys", "python t"))
```

On my machine (the times are a little different each time):

```text
['system design', 'system design interview', 'system school cricket train']
suggest       for 's':         1 microseconds
suggest_slow  for 's':     4,564 microseconds
```

Several thousand times faster, with exactly the same result. And with 100 million searches instead of 20,000 the slow way gets slower and slower, the quick one does not.

The price is memory: each list is stored at each node. But memory is cheap, and waiting time is not.

**Is a tree necessary?** No. You can also simply use a large table: `"sys" → [ten texts]`. Easier to build, easier to divide, needs more memory. In an interview: start with the table, and mention the tree as an improvement. Limit the length to 20 letters, hardly anybody waits for suggestions after that.

---

## What is popular?

If you simply add up, things from three years ago win forever. So let old clicks **fade**: yesterday counts 0.9, the day before 0.81, a week ago about 0.48.

> points = today + 0.9 x yesterday + 0.81 x the day before ...

**And what everybody suddenly searches for?** An earthquake, a goal. You cannot wait an hour. So a second, small list: a stream counts the last hour ([Stream Processing](/wiki/system-design/stream-processing)). When reading, both are merged. The large one can stay slow.

---

## Most of the work never reaches us

![Four sieves, and only a small rest arrives at the servers](sd-auto-funnel.svg)

1. **Wait briefly:** only ask when nothing has been typed for 100 to 150 ms. Whoever types quickly triggers one request instead of six (*debounce*)
2. **Remember in the browser:** if you delete a letter, the list is still there
3. **CDN:** "s", "a", "ho" are typed by everybody. The answer is the same for all, so it lies nearby
4. **Only the rest** goes to our servers

That is why the call is a completely normal `GET`, without a name in it, and says "may be kept for five minutes":

```txt
GET /suggest?q=sys&lang=en&country=IN
200 {"suggestions": ["system design", "system design interview", ...]}
Cache-Control: public, max-age=300
```

**One more trap:** the answer to "sy" may arrive later than the one to "sys", and overwrite it. So the browser discards answers that no longer match what is in the box.

---

## Dividing over several machines

By first letter? Then the machine with "s" glows and the one with "x" is bored. Better: choose ranges according to **real traffic** ("sa" to "sm" gets its own), or distribute by the hash of the first letters. And several copies of each.

---

## When something fails

| Failure | What happens |
| --- | --- |
| One suggestion server | A copy takes over |
| All suggestion servers | The box stays empty. **Searching still works** |
| Building the list fails | The old package remains. Nobody notices for a day |
| The new package is broken | Check it before publishing: size, a hundred known beginnings. Otherwise back to the old |

---

## Deep dive (interview Q&A)

<toggle>
How do you keep out offensive suggestions?

In two places: when building, and **once more when reading out**. A block list there takes effect within seconds, without rebuilding. In addition: only suggest what at least, for example, 50 **different** people have searched for. That prevents somebody from planting something, and that a private search (a name with an illness) appears for others.
</toggle>

<toggle>
How do you make it personal?

Leave the large list the same for everybody, because only then can it be cached. The user's own last searches lie on his phone and are mixed in there. So nothing personal goes over the line either.
</toggle>

<toggle>
"sytem design", a letter is missing.

Beginnings must match exactly. Fuzzy searching is expensive, so only when there are fewer than, say, three hits. Or build known mistakes in as a detour: "sytem" → "system".
</toggle>

<toggle>
What about Hindi, or languages without spaces?

A separate list for each language. And let several ways of writing lead to the same thing: whoever types "dilli" should find "दिल्ली" as well.
</toggle>

<toggle>
How do you know whether the suggestions are any good?

How often is one clicked? At which place? How many letters did the user save? And try changes on a small part of the users first.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Tree or table, ten best, cache |
| Senior | Two separate paths, finished package, fading, dividing by traffic |
| Staff | Quick layer for sudden topics, protection against abuse and for private things, measuring quality |

---

## Interview cheatsheet

- Finished lists for each beginning, never calculate while typing
- Building may be slow, reading not
- Swap the package, never change the running one
- Old clicks fade: x 0.9 per day
- Waiting briefly, browser and CDN catch most of it
- If it fails, searching must still work
