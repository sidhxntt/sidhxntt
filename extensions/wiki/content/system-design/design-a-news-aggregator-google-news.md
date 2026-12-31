---
title: "Design a News Aggregator (Google News)"
slug: "design-a-news-aggregator-google-news"
section: "Real Use Cases"
group: ""
order: 4037
icon: "🗞️"
cover: "https://images.unsplash.com/photo-1517408395525-fa05dd0bb2ef"
coverPosition: "50%"
---

<callout icon="🗞️" color="blue_bg">
**Goal:** Collect articles from thousands of publishers, group them into stories, and show what matters now.

- Showing the page is easy, because everyone reads nearly the same
- The work is behind it: collect politely, remove copies, group by meaning
- A big story should appear within a few minutes
</callout>

<table-of-contents />

---

## In plain words

Every morning a librarian walks to fifty newsagents, buys one copy of each paper, cuts out the articles, throws away the doubles, puts everything about the same event in one pile, and lays the most interesting piles on your desk.

A news aggregator (Google News, Feedly, Inshorts) is that librarian, working day and night for thousands of papers and millions of desks.

The surprising part: **showing the page is easy.** Everyone reads nearly the same few hundred stories, so they can be cached. The work is in the back: collecting politely, recognising that forty articles describe one event, and doing it within minutes.

---

## What we are building

<columns>
<column>
### It must

1. Collect new articles from many publishers
2. Recognise copies, and group articles on the same event
3. Show a front page, topics, and a page for my interests
4. Search
</column>
<column>
### And it should be

- **Fresh:** a big story visible within a few minutes
- **Fast:** page under 300 ms
- **Polite:** never burden a publisher's site
- **Fair:** show title, short text and a link, not the whole article
</column>
</columns>

---

## Rough numbers

- 50,000 sources, about 20 articles a day each = **1 million articles a day**, only 12 a second
- If each source is checked every 5 minutes: 50,000 ÷ 300 = **167 checks a second**, and nearly all say "nothing new"
- 100 million readers, 5 pages a day = about **5,800 pages a second**, ten times that when big news breaks
- One article with text about 5 KB: 5 GB a day, about 1.8 TB a year. Small

So writing is a trickle, reading is a flood, and the flood is nearly the same water for everybody.

---

## The path of an article

![Flow diagram: Scheduler who is due?, Fetchers, Publishers, Queue, Extract title, text, time, picture, Copy check, Group into stories, Ranker, every minute, Readers](diagram:flow-fd241af3d961.svg)

Each arrow with a queue means one step can be slow or down without stopping the others.

---

## Step 1: collecting

**How do we learn about new articles?** From best to worst:

1. The publisher tells us (a webhook or WebSub)
2. A feed made for this purpose, called **RSS** or Atom, a simple list of the newest articles
3. A news sitemap
4. Reading the home page and finding the links. Works everywhere, breaks at every redesign

**How often do we look?** Not every site equally often. A large agency posts every minute, a village paper twice a week. Watch how often each one publishes, and adapt: something new means come back sooner, nothing new means wait longer, between one minute and six hours.

**Cheap questions.** We send along the marker of our last visit (`If-None-Match` or `If-Modified-Since`). If nothing changed, the server answers `304 Not Modified` without any content. Most of the 167 checks a second then cost almost nothing.

**Being polite:** respect `robots.txt`, limit requests per site, say who you are in the `User-Agent`. More in [Design a Web Crawler](/wiki/system-design/design-a-web-crawler).

---

## Step 2: finding copies

News agencies sell one text to hundreds of papers. We see it 300 times, each with a small change. The exact comparison fails after one changed word.

**The trick:** cut the text into overlapping groups of three words, and compare how many groups two texts share.

```python
def pieces(text, size=3):
    words = text.lower().replace(",", "").replace(".", "").split()
    return {" ".join(words[i:i + size]) for i in range(len(words) - size + 1)}


def same(a, b):
    a, b = pieces(a), pieces(b)
    return len(a & b) / len(a | b)


agency = "The central bank raised its key rate by half a point on Tuesday, the third rise this year."
paper = "The central bank raised its key rate by half a point on Tuesday, the third rise in 2026."
own = "Loans will get more expensive after the bank decided on another rate rise on Tuesday."

print(f"agency and paper: {same(agency, paper):.2f}")
print(f"agency and own report: {same(agency, own):.2f}")
```

```txt
agency and paper: 0.78
agency and own report: 0.00
```

The paper copied the agency. The third article is **about the same event but written new**, and this method does not see it. That is correct: it is not a copy, and it needs step 3.

Comparing each article with a million others would take forever. So we store a short fingerprint of each text (MinHash or SimHash), sort fingerprints into drawers so that similar ones land together, and compare only within a drawer.

---

## Step 3: grouping into stories

Here the words differ and the **meaning** is the same. A language model turns each article into a list of numbers, so that similar meanings get similar numbers. This is called an *embedding*, see [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search).

![A new article joins the nearest story, if it is near enough](sd-news-cluster.svg)

For each new article:

1. Look for the nearest stories **of the last 72 hours**. A flood today is not the flood of last year
2. Near enough, and they share names or places? Join
3. Otherwise start a new story

Mistakes happen. Two stories may later turn out to be one. So a story has its own id, articles point to it, and joining two stories means changing pointers. An old link to a joined story sends the reader to the new one.

---

## Step 4: which story comes first?

A simple score is a fine start:

```txt
score = number of independent sources
      x trust in these sources
      ÷ (hours since the story moved + 2) ^ 1.5
```

- **Independent** sources count. 300 copies of one agency text are one voice
- **Age pushes down.** The `^ 1.5` makes yesterday's story fall quickly
- **Variety:** no more than two stories on one topic near the top, or the page is only football

Every minute a worker calculates this per country, language and topic, and puts the finished lists into the cache.

### My own page

Most of the page is the same for everyone in a country. For the personal part, take the ready lists of **the topics you follow** and mix them when you open the page. That is mixing five lists, not searching a million articles, so nothing has to be prepared for each of 100 million people.

---

## Big news breaks

An earthquake. Traffic becomes ten times larger in a minute, and it is all for one story.

- The front page is one cached item per country and topic. The CDN keeps it for 30 to 60 seconds, so our servers hardly notice
- When a copy expires, **one** request refreshes it while the others get the old one for a moment. Otherwise ten thousand requests arrive together, see [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes)
- The story itself changes every minute. A short life in the cache is enough, nobody needs the second

And in the back: put known fast sources first in the queue, so a flood of sports results cannot delay the earthquake.

---

## When things go wrong

| Problem | What to do |
| --- | --- |
| One publisher's site is down | Wait longer each time, for this site only |
| A site changes its layout | Watch how often title or text come out empty, per site. Raise an alarm when it jumps |
| A publisher corrects or removes an article | Visit fresh articles again a few times on the first day. Honour removals quickly |
| The article carries a wrong date | Never trust a date in the future. Use the time we first saw it as the limit |
| Grouping is down | Show articles one by one. Not pretty, but it works |

---

## Deep dive (interview Q&A)

<toggle>
Where do you store the articles?

In an ordinary database, by article id, with a table for stories. 12 writes a second is nothing. Search gets its own index, filled from the same queue, see [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals). Old articles move to cheap storage.
</toggle>

<toggle>
How do you keep one large site from blocking the others?

Every site has its own queue and its own limit. Fetchers take work from sites that are allowed right now. One that answers slowly only fills its own queue.
</toggle>

<toggle>
How do you stop fake news or spam?

Accept sources by hand or after a trial period, and give each a trust value that affects the score. A story known by one unknown source only stays low until others report it. No machine decides alone: people can hold a story back.
</toggle>

<toggle>
How do you measure "fresh"?

The time between publication and appearing on our page, as p50 and p95, per source. Split it by step (found, read, grouped, ranked, shown), so you can see which step is slow.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Feeds, a queue, storage, cached front page |
| Senior | Adaptive visits, copy check, grouping by meaning, ready-made pages |
| Staff | Joining stories, trust and variety, breaking news, publishers' rights |

---

## Interview cheatsheet

- "Few writes, many reads, and everybody reads the same"
- RSS first, `304 Not Modified`, visit more often where more happens
- Copy = same words. Story = same meaning. Two different steps
- Rank once a minute, serve from the cache
- 300 copies of an agency text are one source
