---
title: "Design a Comment System"
slug: "design-a-comment-system"
section: "Real Use Cases"
group: ""
order: 4016
icon: "☁️"
cover: "https://images.unsplash.com/photo-1635776062360-af423602aff3"
coverPosition: "50%"
---

<callout icon="💬" color="blue_bg">
**Text in a table, finished? Not quite: answers form a tree, "best first" needs thought, and a hundred times more is read than written.**

- The path of a comment contains all of its ancestors
- "Continue after this one" instead of page numbers
- Removing means marking, and the answers stay
</callout>

<table-of-contents />

---

## In plain words

Under a video there are 80,000 comments. Some answer others, which in turn answer others. You scroll, and while you are scrolling, 50 new ones come in at the top. And above all a mean one that should disappear at once.

A comment system looks like an exercise for beginners: text in a table, finished. It becomes interesting through three things: the **tree** of answers, the **order** ("best first", what is that?), and the fact that **a thousand times more is read than written**.

---

## What we are building

<columns>
<column>
### It must

1. Write a comment, answer one
2. Read, newest or best first
3. Vote up and down
4. Remove, block, report
</column>
<column>
### And it should be

- **Quick to read,** even under a viral post
- **My own appears at once.** With others it may take some seconds
- **No jumping** while scrolling
- 100 million people a day
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> messages "somebody has answered you" (see [Design a Notification System](/wiki/system-design/design-a-notification-system)), showing new ones live (see [Design Live Comments](/wiki/system-design/design-live-comments)).
</callout>

---

## Rough numbers

100 million people, 10 comments each: 1 billion a day, **11,600 a second**. (That is a lot. In reality most people never write. But for the design we take it.)

- Reading 100 times as often: 1.2 million a second
- 200 bytes each: 200 GB a day

So reading must come from the cache nearly always.

---

## The tree

![The path of a comment contains all of its ancestors](sd-comments-tree.svg)

How do you store answers to answers?

| Way | Reading a whole branch | Writing |
| --- | --- | --- |
| Only "parent = 7" | Level by level, many questions | Simple |
| **Path** `0001.0003.0002` | **One question:** "begins with 0001" | Simple |
| Own table with all ancestors | Quick | Several rows |

With the path, sorting alphabetically gives exactly the order in which it is shown:

```python
from collections import defaultdict


class Thread:
    def __init__(self):
        self.rows, self.children = {}, defaultdict(int)

    def add(self, text, parent=""):
        self.children[parent] += 1
        path = (parent + "." if parent else "") + f"{self.children[parent]:04d}"
        self.rows[path] = text
        return path

    def branch(self, start=""):
        return [(p, t) for p, t in sorted(self.rows.items()) if p.startswith(start)]     # in a database: an index range

    def remove(self, path):
        self.rows[path] = "[removed]"                      # the answers below stay readable


t = Thread()
a = t.add("Great film")
b = t.add("Too long")
c = t.add("Which one?", a)
t.add("The first", c)
t.add("Agreed", a)
t.remove(c)
for path, text in t.branch():
    print("    " * path.count("."), path, text)
print("one branch:", [text for _, text in t.branch(b)])
```

```txt
 0001 Great film
     0001.0001 [removed]
         0001.0001.0001 The first
     0001.0002 Agreed
 0002 Too long
one branch: ['Too long']
```

**Limit the depth.** After three or four levels nobody can read it on a phone. YouTube only has two levels: comments and answers. That makes everything much simpler, and is a perfectly good decision.

**Do not load everything:** the first 20 comments, for each the best two answers and "show 148 more".

---

## Turning the pages without jumping

"Page 2" is `OFFSET 20`. If in the meantime five new ones have come in at the top, you see five again. So **"continue after this one"**:

```sql
SELECT * FROM comments
WHERE post = 812 AND (created, id) < ('2026-12-31 10:00:05', 4711)
ORDER BY created DESC, id DESC LIMIT 20;
```

(Time **and** id, because two can have the same second.) It is just as fast on page 1,000, and nothing jumps.

---

## "Best first"

Up minus down? Then 600 up / 400 down beats a new one with 50 / 0. Share of up? Then 1 / 0 beats everything with 100%.

Better: *how high is the share with **certainty**?* With a single vote you know nearly nothing. So take the cautious estimate, the **lower** end of what is plausible (*Wilson*):

```python
from math import sqrt


def careful(up, down, z=1.96):
    n = up + down
    if not n:
        return 0
    p = up / n
    return (p + z * z / (2 * n) - z * sqrt((p * (1 - p) + z * z / (4 * n)) / n)) / (1 + z * z / n)


votes = {"A": (600, 400), "B": (50, 0), "C": (1, 0), "D": (500, 20), "E": (9, 1)}
print("up minus down:", sorted(votes, key=lambda k: votes[k][1] - votes[k][0]))
print("share:        ", sorted(votes, key=lambda k: -votes[k][0] / sum(votes[k])))
print("careful:      ", [(k, round(careful(*votes[k]), 2)) for k in sorted(votes, key=lambda k: -careful(*votes[k]))])
```

```txt
up minus down: ['D', 'A', 'B', 'E', 'C']
share:         ['B', 'C', 'D', 'E', 'A']
careful:       [('D', 0.94), ('B', 0.93), ('E', 0.6), ('A', 0.57), ('C', 0.21)]
```

The number is calculated after each vote and stored with the comment. So sorting is only reading an index. And so that new ones have a chance, a few fresh ones are mixed in.

---

## Voting

**Each person once per comment:** a table `votes(comment, person, +1 or -1)` with a unique key. Changing overwrites.

**The number** next to it is not counted from this table each time, but kept along. With a viral comment 5,000 people a second would change the same row, so collect for a few seconds and add once: [Distributed Counters](/wiki/system-design/distributed-counters).

---

## Reading quickly

![Flow diagram: Reader, Cache: first page of each post, Writer, Service, Refresh the first page, numbers, check](diagram:flow-b455d91808fc.svg)

- Nearly everybody only reads the **first page.** So keep exactly this one ready
- Everything about one post lies in the same place (divided by post number)
- **One post is read by ten million:** the cache on several machines, plus one second in the memory of each server
- **My own comment at once:** the app puts it in itself, without waiting for the cache

**Which database?** The question is always "comments of post X in order". A wide-column database such as Cassandra is good at this, and so is PostgreSQL, divided. I would begin with what the team knows.

---

## Unpleasant things

Plan this from the beginning, not later:

1. **Before publishing,** an automatic check in 50 ms: known spam, forbidden links, language. Three results: *yes*, *no*, *a person should look*
2. **Afterwards** reports by users. From a certain number on, hide until checked
3. **Removing** = marking. The text is no longer delivered, the answers stay in their place, and for complaints it can still be looked up
4. **Shadow:** a spammer sees his own comments, but nobody else does. So he does not notice it and does not simply open the next account
5. Limits: 5 a minute, new accounts fewer

Removing must work **within seconds** in the cache as well.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Main database | Reading continues from cache and copies. Writing: "please try again", the text stays in the field |
| Cache | Copies bear the load, only the newest first page is allowed for a while |
| Automatic check | Let known people through, new ones wait |

---

## Deep dive (interview Q&A)

<toggle>
One post gets 10,000 comments a second (final of a world cup).

Writing through a queue, so that the database sees an even flow. Nobody can read that anyway, so show a selection: every reader gets 20 a second at most. The rest is stored and can be read later. More: [Design Live Comments](/wiki/system-design/design-live-comments).
</toggle>

<toggle>
How do you show the number "80,214 comments"?

As a counter with the post, increased with a delay. Exactness does not matter, but it must not be zero if there are some. Compare it with the truth at night.
</toggle>

<toggle>
Somebody changes a comment after it has 500 answers.

Allow it, show "edited", and keep the old versions. With an important change the automatic check runs again, otherwise somebody writes something harmless first and then exchanges it.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Table, "continue after", cache, votes once |
| Senior | Path for the tree, careful order, first page ready, removing |
| Staff | Checking as part of the design, viral posts, cost, rules for the product |

---

## Interview cheatsheet

- Path instead of parent alone, limit the depth
- "Continue after this one" instead of OFFSET
- Best = careful share, calculated beforehand
- Divide by post, first page in the cache
- Removing is marking, and must also reach the cache
