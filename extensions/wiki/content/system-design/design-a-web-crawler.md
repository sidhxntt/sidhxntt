---
title: "Design a Web Crawler"
slug: "design-a-web-crawler"
section: "Real Use Cases"
group: ""
order: 4025
icon: "🕷️"
cover: "https://images.unsplash.com/photo-1635776062764-e025521e3df3"
coverPosition: "50%"
---

<callout icon="🕷️" color="blue_bg">
**Drawing a map of a city by noting down the unknown streets at every junction. Only the city has billions of streets.**

- The heart is the waiting list: what is important, and whom may I visit now?
- Politeness slows us down, not computing power
- One website belongs to one machine, then no lock is needed
</callout>

<table-of-contents />

---

## In plain words

You are new in a city and want to draw a map of all streets. You begin at the station. At every junction you write the unknown streets on a list, take the next one from the list, walk along it, and write down new ones again. Until the list is empty.

A web crawler does the same with websites. Fetch a page, note down all links, fetch the next one. That is five lines of code. What makes it difficult is behaviour and size:

- You must **not kick in the door** at the same house ten times a second
- You want the **important streets first**
- There are **mazes** that never end
- And the city has billions of streets and changes while you are walking

---

## What we are building

<columns>
<column>
### It must

1. Begin at given addresses
2. Find links and follow them
3. Store the pages
4. Come back when something has changed
</column>
<column>
### And it should be

- **Polite:** follow the rules of each website
- **Extendable:** more machines, more pages
- **Tough:** a crash does not lose anything
- **Suspicious:** of traps, giant files, broken pages
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> the search engine that uses the pages, ranking, pages behind a login.
</callout>

---

## Rough numbers

- 1 billion pages in 30 days = 390 a second. Plan for **1,000**
- 100 KB per page, compressed 25 KB: 25 TB a month
- 1,000 pages x 100 KB = 100 MB a second over the line
- 10 billion addresses seen. A Bloom filter needs 10 bits each for that: **12 GB**

1,000 a second is not much for a computer. What slows us down is **politeness**: one website, one page a second. So we have to visit thousands of websites **at the same time**.

---

## The circle

![Flow diagram: Starting addresses, Waiting list, Fetch, House rules, addresses (DNS, Content known?, Find and tidy links, Address known?](diagram:flow-2b6508854b5f.svg)

Fetching and reading are **two separate** services. Fetching mostly waits for the network, reading mostly calculates. So each needs different machines in a different number.

---

## The heart: the waiting list

One simple queue is not enough, because two different questions have to be answered: **what is important?** And **who am I allowed to visit right now?**

![At the front by importance, at the back by website](sd-crawl-frontier.svg)

- **At the front:** several queues by importance. News home page: high. Page 4,000 of a forum: low
- **At the back:** **one queue per website**, and for each a note "not before 14:02:07"

A worker always takes the website whose time is up. After fetching, the time is set anew.

```python
import heapq
from collections import deque


class WaitingList:
    def __init__(self, pause=1.0):
        self.pause, self.sites, self.ready = pause, {}, []       # ready: heap of (allowed from, site)

    def add(self, site, page, important=False):
        if site not in self.sites:
            self.sites[site] = deque()
            heapq.heappush(self.ready, (0.0, site))
        (self.sites[site].appendleft if important else self.sites[site].append)(page)

    def next(self, now):
        if not self.ready or self.ready[0][0] > now:
            return None                                          # nobody may be visited at the moment
        _, site = heapq.heappop(self.ready)
        page = self.sites[site].popleft()
        if self.sites[site]:
            heapq.heappush(self.ready, (now + self.pause, site))
        else:
            del self.sites[site]
        return site, page


w = WaitingList()
for i in range(1_000):
    w.add("huge.example", f"/{i}")
for s in range(99):
    for i in range(10):
        w.add(f"small{s}.example", f"/{i}")

now, visits, last, rude = 0.0, 0, {}, 0
while now < 10:                                                  # ten seconds, 1,000 attempts a second
    got = w.next(now)
    if got:
        visits += 1
        rude += now - last.get(got[0], -9) < 1.0 - 1e-9
        last[got[0]] = now
    now += 0.001
print(f"{visits} pages in 10 seconds from {len(last)} sites, too soon at the same door: {rude} times")
print(f"left at huge.example: {len(w.sites['huge.example'])} of 1000, it takes its time, no matter how many machines")
```

```txt
1000 pages in 10 seconds from 100 sites, too soon at the same door: 0 times
left at huge.example: 990 of 1000, it takes its time, no matter how many machines
```

The last line is a truth of the task: a gigantic website with one page a second needs 11 days for a million pages. More machines do **not** help.

---

## Being polite

Nearly every website has a file `robots.txt`: "You may look here, not there." First read it, remember it for a day at most, and then stick to it. The rules for it are in a standard (RFC 9309):

- File is missing (404): everything allowed
- The server reports an error (5xx): assume that **nothing** is allowed, and come back later

In addition: say who you are, with an address for complaints. And if the website gets slower, become slower yourself.

### With a hundred machines

If ten machines visit the same website, each one second apart, that is ten a second. So how do you coordinate?

**Not at all.** Each website belongs to exactly **one** machine, determined by the hash of the name ([Consistent Hashing](/wiki/system-design/consistent-hashing)). It alone pays attention to the pause. No common lock, no talking.

---

## Not doing anything twice

**Before fetching: is the address known?** First tidy up, because `Example.com/a`, `example.com/a#top` and `example.com/a?utm_source=x` are the same page. Then ask a Bloom filter ([Bloom Filters](/wiki/system-design/bloom-filters)). It sometimes errs and says "known", although it is new. Then we miss one page in a hundred. For us that is fine.

**After fetching: is the content known?** The same article often stands at five addresses. A fingerprint over the text recognises exact copies. For *almost* the same (only the date is different) there is **SimHash**: similar texts get similar fingerprints:

```python
import hashlib
import re


def simhash(text, bits=64):
    v = [0] * bits
    words = re.findall(r"\w+", text.lower())
    for w in zip(words, words[1:], words[2:]):                   # three words in a row
        h = int.from_bytes(hashlib.blake2b(" ".join(w).encode(), digest_size=8).digest(), "big")
        for i in range(bits):
            v[i] += 1 if h >> i & 1 else -1
    return sum(1 << i for i in range(bits) if v[i] > 0)


base = ("The monsoon reached Kerala two days early this year and farmers in the district are already preparing "
        "their fields while the weather office expects normal rainfall for the rest of the season across the state ") * 3
same_but_date = base + "Updated on 31 December"
other = ("Cricket fans filled the stadium long before the first ball and the home team won the toss and chose to bat "
         "on a dry pitch that had already helped the spin bowlers in the previous match of the series ") * 3
a, b, c = map(simhash, (base, same_but_date, other))
print("different bits, only the date changed:", (a ^ b).bit_count(), "| completely different article:", (a ^ c).bit_count())
```

```txt
different bits, only the date changed: 1 | completely different article: 32
```

Few different bits = almost the same page. Then don't follow its links again.

---

## Mazes

An online calendar has a link "next month". On every page. Up to the year 9999. Some do it unintentionally, others on purpose.

Protection: a maximum number of pages per website and depth, no addresses with 500 characters, cut off known tracking parts, and: if a website keeps delivering almost the same, give it a low rank. Also limit the size (10 MB) and the time (30 seconds) for each fetch.

---

## Coming back

Home page of a newspaper: every ten minutes. A law from 1987: once a year. How do you know that? **Try it and learn:** has something changed since the last visit? Halve the interval. Nothing? Double it.

And ask cleverly: "Has it changed since Tuesday?" (`If-Modified-Since`, `ETag`). If not, the answer is only a "no", without the page. That hardly costs either side anything.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Machine dies in the middle | Addresses are only **lent** with a time limit. When it runs out, somebody else gets them |
| Page fetched twice | No harm, because it is stored under the fingerprint of its content |
| A website does not answer | Longer and longer pauses, after five attempts let it rest for days |
| Name service (DNS) is slow | Own cache. **This is a real bottleneck** that many forget |
| Broken HTML | Take what can be read, never crash |

---

## Deep dive (interview Q&A)

<toggle>
Why not follow one link after the other into the depth?

Then you get stuck in the first website and see nothing of the rest for weeks. In breadth (first all direct neighbours) you get to the important ones sooner, because important pages are usually linked from the front. See [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs).
</toggle>

<toggle>
Many pages are empty without JavaScript.

Then you need a real browser that builds up the page. That costs a multiple. So first fetch it simply. Only what looks empty goes to a separate, smaller group of machines with browsers.
</toggle>

<toggle>
How do you decide what is important?

How many others link there, how often it changes, how deep it is, and what users click later. Without any knowledge: home pages first.
</toggle>

<toggle>
Where do the machines stand?

Close to the websites. Fetching Japanese pages from India costs more time. So a group per part of the world, and each website belongs to one.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | The circle, a queue, nothing twice, `robots.txt` |
| Senior | Waiting list with importance and politeness, one machine per website, traps, lending |
| Staff | When to come back, costs of browsers, almost the same pages, several regions |

---

## Interview cheatsheet

- Breadth, not depth
- Waiting list: importance at the front, one queue per website at the back
- One website = one machine, then no lock is needed
- Not doing it twice: address before, content after
- Lend addresses instead of handing them out
- Don't forget the DNS cache
