---
title: "Invalidation, Freshness, Eviction & Sizing"
slug: "invalidation-freshness-eviction-sizing"
section: "Fundamentals"
group: "Caching"
order: 2026
icon: "🌪️"
cover: "https://images.unsplash.com/photo-1581833971358-2c8b550f87b3"
coverPosition: "17.39%"
---

<callout icon="🧊" color="green_bg">
**A cache is like a fridge: food goes bad, and at some point it is full.** These are two different problems.

- Fresh: a date on everything, and throw out what you know is spoiled
- Full: a rule for what leaves first, by time or by use
- Size: how many different things are wanted within one lifetime
</callout>

<table-of-contents />

---

## In plain words

Your fridge has two problems, and they are different.

1. **Food goes bad.** You need a date on it, and sometimes you throw something out before the date because you know it is spoiled. This is *freshness*
2. **The fridge is full.** You buy melons, and something else has to go. Which one? This is *eviction*

A cache has exactly these two problems. The first needs a lifetime and a way to delete. The second needs a rule for throwing out, and a fridge of the right size.

---

## Part 1: keeping it fresh

### A date on everything: the TTL

Each entry gets a lifetime (*time to live*). After that it is gone, and the next reader fetches a new one. **It can be wrong for at most one lifetime.**

| Data | To begin with | Why |
| --- | --- | --- |
| Settings that rarely change | Hours | |
| Product catalogue | 5 to 60 minutes | A change should be seen today |
| User profile | 5 to 15 minutes | |
| Search results | 1 to 5 minutes | |
| Switches for new features | 30 to 60 seconds | Must act quickly when something goes wrong |
| Login session | 30 minutes after the last use | A rule of your company |

Not sure? Take 10 minutes, look at the hit rate and at the complaints, and adjust.

### Throwing out on purpose

A lifetime waits. But when an editor changes a text, you **know** that the copy is wrong. So delete it at that moment.

**The usual accident:** the website deletes the copy, but the nightly import and the admin tool change the same table and know nothing about the cache. The text is wrong, and nobody understands why.

**The cure:** do not rely on everybody remembering. Let the change itself report: the database log or an event says "product 77 changed", and one small service deletes the matching entries. See [Change Data Capture](/wiki/system-design/change-data-capture).

### Both together

Deleting for the normal case, a lifetime for the day on which deleting fails. **Never one without the other.** In what way it can still go wrong is on the page [The Consistency Problem](/wiki/system-design/the-consistency-problem).

### Old, but at once: stale-while-revalidate

When the lifetime ends, one unlucky reader waits for the database. It can be nicer:

- After 5 minutes the entry is "not quite fresh". The reader gets it **anyway, at once**, and in the background a new one is fetched
- After 10 minutes it is really gone

Good for catalogues, search and suggestions. CDNs understand it too:

```txt
Cache-Control: max-age=300, stale-while-revalidate=300
```

### Not all at the same second

At nine you fill the cache with 10,000 products and 300 seconds of life. At five past nine all of them end together, and the database gets 10,000 questions. A little randomness solves this:

```python
import random
from collections import Counter

random.seed(1)


def worst_second(jitter, entries=10_000, lifetime=300):
    ends = Counter(int(lifetime * random.uniform(1 - jitter, 1 + jitter)) for _ in range(entries))
    return max(ends.values())


print("all 300 s:        ", worst_second(0), "entries end in the same second")
print("270 to 330 s:     ", worst_second(0.10))
```

```txt
all 300 s:         10000 entries end in the same second
270 to 330 s:      194
```

---

## Part 2: when it is full

A cache should be full. An empty shelf is wasted money. The question is what leaves when something new comes.

![The same shelf, two rules, two different victims](sd-cacheinval-policies.svg)

### LRU: unused for longest

*Least recently used.* Simple, and right for most websites: what was wanted a moment ago is probably wanted again.

**Its weak spot:** a night job reads every product once. All of them are "just used", and push out the favourites. In the morning the cache is full of things nobody wants.

### LFU: used least often

*Least frequently used.* It counts. A product read once in the night cannot push out one that was read a thousand times.

**Its weak spot:** a new favourite starts at zero and may be thrown out before it becomes popular. And last week's hit keeps its high count. So good versions let the counts fade with time.

### Let them compete

```python
import random
from collections import Counter, OrderedDict


class LRU:                                         # throw out what was unused for longest
    def __init__(self, size):
        self.size, self.data = size, OrderedDict()

    def ask(self, key):
        hit = key in self.data
        if hit:
            self.data.move_to_end(key)
        else:
            if len(self.data) >= self.size:
                self.data.popitem(last=False)
            self.data[key] = True
        return hit


class LFU:                                         # throw out what was used least often
    def __init__(self, size):
        self.size, self.count = size, Counter()

    def ask(self, key):
        hit = key in self.count
        if not hit and len(self.count) >= self.size:
            del self.count[min(self.count, key=self.count.get)]
        self.count[key] += 1
        return hit


def hit_rate(cache, requests):
    return sum(map(cache.ask, requests)) / len(requests)


random.seed(4)
popular = [int(random.paretovariate(1)) for _ in range(40_000)]     # a few are wanted most
report = range(1_000_000, 1_000_600)                                # a night job reads 600 once

for cache in (LRU(300), LFU(300)):
    before = hit_rate(cache, popular[:20_000])
    hit_rate(cache, report)
    after = hit_rate(cache, popular[20_000:21_000])
    print(f"{type(cache).__name__}: normal {before:.1%}, right after the night job {after:.1%}")
```

```txt
LRU: normal 98.7%, right after the night job 93.9%
LFU: normal 98.7%, right after the night job 99.3%
```

In normal times there is no difference. After the night job, LRU misses 6.1% and LFU 0.7%. **For the database that is nearly nine times as much work.**

| Your traffic | Rule |
| --- | --- |
| Normal website, sessions, not sure | LRU |
| Fixed favourites, or jobs that read everything | LFU |
| Things read only once | Short lifetime, or do not cache |

<callout icon="⚙️" color="yellow_bg">
<b>In Redis you must switch it on.</b> Without a setting, Redis throws nothing out (<code>noeviction</code>). When the memory limit is reached, it refuses new entries. For a cache set <code>maxmemory</code> and <code>maxmemory-policy allkeys-lru</code> or <code>allkeys-lfu</code>. Both are good estimates made from random samples, not exact lists.
</callout>

---

## Part 3: how large?

```txt
memory = number of different entries wanted within one lifetime
         × average size (key + value + about 100 bytes of extras)
         + 25% spare
```

**Example.** Within 10 minutes, 200,000 different products are asked for. An entry has 2 KB. 200,000 × 2.1 KB = 420 MB, with spare room **about 525 MB**. One small server is plenty.

Often you need not even hold everything. If a fifth of the products gets most of the visits, a fifth of the memory brings most of the gain. The next step from 95% to 98% may need three times the memory. Whether that is worth it, your database tells you.

### What to watch

| Sign | What it means |
| --- | --- |
| Hit rate low, much thrown out | Too small, or the wrong rule |
| Hit rate low, little thrown out | Lifetime too short, or keys too detailed |
| Hit rate high, half of the memory empty | Too large, save money |
| Suddenly much thrown out | A job reads everything, or a new feature stores too much |

---

## Common mistakes

- No lifetime
- One lifetime for everything
- Deleting only in the website and not in the import job
- Redis without a memory limit
- Making the cache larger when the keys are the problem

---

## Deep dive (interview Q&A)

<toggle>
When is an expired entry really removed?

In Redis in two ways: when somebody asks for it, and in the background by looking at random samples. So for a short time memory can hold entries that are over, but nobody is ever given one.
</toggle>

<toggle>
How do you delete all pages that show product 77?

Remember which entries use it: a list "product 77: home, category 5, search 12", or a tag, which many CDNs support. Or store only the product as an entry and put the pages together from pieces. Then there is one entry to delete.
</toggle>

<toggle>
What would you say to "we just clear the whole cache at each update"?

That it works until the day the database cannot take the full traffic. A version in the key does the same without the shock, see [Cache Key Design](/wiki/system-design/cache-key-design).
</toggle>

---

## Interview cheatsheet

- Two problems: food goes bad, fridge is full
- Delete on change **and** a lifetime, with a little randomness
- LRU by default, LFU when jobs read everything
- Redis throws nothing out unless you tell it to
- Size = different entries per lifetime × size + spare

Source: [Redis: key eviction](https://redis.io/docs/latest/develop/reference/eviction/)
