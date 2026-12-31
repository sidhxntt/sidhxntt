---
title: "Design Ad Click Aggregation - Data Engineering"
slug: "design-ad-click-aggregation-data-engineering"
section: "Real Use Cases"
group: ""
order: 4029
icon: "🖱️"
cover: "https://images.unsplash.com/photo-1616097970275-1e187b4ce59f"
coverPosition: "50%"
---

<callout icon="🖱️" color="blue_bg">
**Counting a billion clicks sounds easy, until some come twice, some come late, and at the end there is an invoice.**

- The dashboard gets the quick numbers, the invoice the right ones
- Doubles, latecomers and crowds are the real task
- Keep the raw clicks, otherwise you can never recalculate
</callout>

<table-of-contents />

---

## In plain words

Somebody has hung up 2 million posters and gets five rupees for each person who stops in front of one. So he needs somebody who counts. A billion times a day.

"Counting" sounds like the easiest task in the world. But:

- One person walks past twice. Does that count twice?
- One counter only calls in his numbers in the evening, because he had no signal
- In front of one poster there are suddenly 100,000 people, and the counter there can't keep up
- And at the end of the month there is a **bill**. If you have counted wrongly, somebody has paid too much

So this task is about three things that make counting difficult: **doubles, latecomers and crowds.** And about a compromise: the customer wants to see the numbers **at once**, finance wants them **right**.

---

## What we are building

<columns>
<column>
### It must

1. Note the click and forward the person
2. Clicks per ad and **minute**
3. By campaign, country, device
4. The top ads of the last few minutes
</column>
<column>
### And it should be

- Forwarding under **100 ms**
- Visible after **one minute**
- Queries under **one second**
- **Nothing lost, nothing double**
- Can be **recalculated** after a mistake
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> which ad is shown, detecting fraud in depth, whether a purchase followed.
</callout>

---

## Rough numbers

- 1 billion clicks a day = 11,600 a second, at peak 50,000
- 500 bytes each: 500 GB a day, compressed about 50 GB
- 2 million ads x 1,440 minutes = at most 2.9 billion rows a day. In reality far fewer, because most ads get nothing in most minutes

A lot, but only writing one after the other. The difficulty lies in the correctness.

---

## Two paths: quick and right

![The dashboard gets the quick numbers, the invoice only the checked ones](sd-ad-paths.svg)

This is the most important decision. **The dashboard may be a little off for an hour. The invoice may not.** So the same clicks go two ways:

- **Quick:** a stream program counts continuously. After a minute it is visible
- **Thorough:** every hour, all stored raw clicks are counted again, calmly and completely, and correct the quick numbers

---

## Step 1: the click

```txt
GET /click?ad=123&show=(signed number)   ->   302 to the advertiser
```

1. Write the click into Kafka
2. Forward. In this order, but **never hold the person up**: if Kafka is down, write to the local disk and deliver later

**Where to?** The address is in **our** database under ad 123. Never take it from the link itself. Otherwise somebody builds a link with our good name that leads to a fraudulent page (*open redirect*).

**What is the signed number?** Each time an ad is **shown**, it gets a unique number, with a signature from us. That solves two problems: the same number twice is **one** click, and nobody can invent numbers.

---

## Step 2: counting while it flows

The stream program (such as Flink) sorts by ad and minute. It counts by the **time of the click**, not by the time of arrival. ([Stream Processing](/wiki/system-design/stream-processing))

Let's play it through with everything that can go wrong:

```python
import random
from collections import Counter, defaultdict

rnd = random.Random(8)
clicks = [{"show": i, "ad": rnd.choice("ABC"), "at": rnd.uniform(0, 600)} for i in range(6_000)]
truth = Counter((c["ad"], int(c["at"] // 60)) for c in clicks)

arrivals = []
for c in clicks:
    delay = rnd.uniform(0, 3) if rnd.random() < .97 else rnd.uniform(30, 400)      # 3% come late
    arrivals.append((c["at"] + delay, c))
    if rnd.random() < .05:                                                          # 5% are sent twice
        arrivals.append((c["at"] + delay + rnd.uniform(0, 20), c))
arrivals.sort(key=lambda a: a[0])


def naive():
    return Counter((c["ad"], int(t // 60)) for t, c in arrivals)                    # by arrival, doubles included


def stream(patience):
    seen, windows, too_late, newest = set(), defaultdict(int), 0, 0
    for t, c in arrivals:
        newest = max(newest, c["at"])
        if c["show"] in seen:
            continue
        seen.add(c["show"])
        minute = int(c["at"] // 60)
        if (minute + 1) * 60 + patience < newest:                                   # this window is already closed
            too_late += 1
            continue
        windows[c["ad"], minute] += 1
    return windows, too_late


def wrong(result):
    return sum(abs(result.get(k, 0) - truth.get(k, 0)) for k in truth.keys() | result.keys())


print("naive:                      deviation", wrong(naive()))
for patience in (5, 60, 300):
    w, late = stream(patience)
    print(f"stream, {patience:>3} s patience:     deviation {wrong(w):>3}, came too late: {late}")
recount = Counter((c["ad"], int(c["at"] // 60)) for c in {c["show"]: c for _, c in arrivals}.values())
print("recount from the raw data:  deviation", wrong(recount))
```

```txt
naive:                      deviation 302
stream,   5 s patience:     deviation 172, came too late: 172
stream,  60 s patience:     deviation 122, came too late: 122
stream, 300 s patience:     deviation  14, came too late: 14
recount from the raw data:  deviation 0
```

Three lessons:

- Counting naively is off by 302 out of 6,000 clicks. That is 5% of an invoice
- With patience it gets better, but **some always come even later**
- Only the recount is exact. That is why there are two paths

### How long do you wait?

The program keeps a **waterline**: "I have probably seen everything up to 14:05." Then the window 14:04 is closed. If something still arrives within a few minutes, the corrected total is sent once more. If it comes even later: put it aside, the recount takes care of it.

### Nothing double, even if the program crashes

Flink regularly saves two things **together**: how far it has read and what it has counted. After a crash it goes back to there. But the last bit is then counted again and sent again!

So never send "**+5**" to the storage, but "**ad A, 14:04, is 57**". If that arrives twice, it is still 57 ([Idempotency](/wiki/system-design/idempotency)).

---

## Step 3: answering questions

A database by columns (ClickHouse, Druid, Pinot) stores: ad, campaign, minute, country, device, clicks. "Ad 123, last week by day" then only reads a few columns. For long periods, add up hours and days beforehand.

**The top 100 of the last hour:** add up per ad and keep the largest. In detail on [Design Spotify Top-K Songs](/wiki/system-design/design-spotify-top-k-songs).

---

## One ad goes through the roof

All clicks of an ad go to the same program, otherwise it cannot count them. If a star shares an ad, this one drowns while the others are bored.

![First count in ten small heaps, then only add up ten numbers](sd-ad-hot.svg)

**Solution:** for hot ads, append a random digit: `A#0` to `A#9`. Ten programs each count a part. A second step only adds up ten numbers per minute, which is nothing.

But watch out: **recognising doubles must come before**, sorted by the number of the showing. Otherwise the two copies of one click end up in different heaps, and nobody notices.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Kafka is unreachable | Click to the local disk, person is forwarded, deliver later |
| Stream program crashes | Continues from the last saved point |
| Dashboard database is down | Clicks wait in Kafka. The dashboard shows "as of 14:02" |
| A mistake in the program for a week | Count the raw clicks again into a **new** table, compare, swap ([Backfills in Practice](/wiki/system-design/backfills-in-practice)) |

The last line only works because the raw clicks are kept. **What you have not stored, you cannot recalculate.**

---

## Deep dive (interview Q&A)

<toggle>
Two programs that count the same thing: isn't that double work?

Yes, and the danger is that they calculate differently. So as much shared code as possible, or a tool that can do both. This is called *Lambda*.

The alternative is called *Kappa*: only one stream program, and for recalculating, you let it run through the log from the beginning. Nicer, but then the log must reach back far enough. See [Real-time & Analytics](/wiki/system-design/real-time-analytics).
</toggle>

<toggle>
How do you remember a billion numbers of showings in order to recognise doubles?

Not forever. Doubles usually come within minutes, so remember for one or two hours, distributed over many machines. What comes even later is caught by the recount. For a rough preliminary check, a Bloom filter helps.
</toggle>

<toggle>
What about robots that click?

They are not thrown away, but **marked**: too many clicks from one address, no mouse movement, clicked 10 ms after showing. They are in the raw data, but not on the invoice. If the detection gets better, you can calculate again.
</toggle>

<toggle>
A customer says: "I count 9,200, you count 10,000."

That is normal: somebody closes the page before it has loaded, blocks counters, or is offline. So agree **beforehand** whose number counts and what deviation is acceptable. And be able to show the individual clicks.
</toggle>

<toggle>
Which data may you keep?

Who clicked is personal. For counting you do not need it: delete the person after a few days or replace it by a pseudonym. The totals can stay forever.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Kafka, counting in a stream, database by columns |
| Senior | Time of the click, doubles, hot ads, recount, totals instead of "+5" |
| Staff | Rules for the invoice, price of exactness, recalculating, protection of data |

---

## Interview cheatsheet

- The dashboard may be off for an hour, the invoice may not
- Count by the time of the click, not of arrival
- A signed number per showing recognises doubles
- "Is 57" instead of "+5"
- Hot ad: ten heaps, but first remove doubles
- Always keep the raw clicks
