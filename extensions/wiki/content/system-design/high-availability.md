---
title: "High Availability"
slug: "high-availability"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2008
icon: "🧨"
cover: "https://images.unsplash.com/photo-1668605186805-c7eb9e09a93e"
coverPosition: "35.12%"
---

<callout icon="🛡️" color="pink_bg">
**High availability means it works whenever somebody needs it, even though parts keep breaking.**

- Two of everything, in different places, and something that notices
- Parts in a line multiply their failures, pairs nearly remove them
- A spare part you never tested is only a hope
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem)

## In plain words

The pizza place at the corner says "open every evening until eleven". If you come at nine and it is dark, the best pizza in town does not help you. A place that is **open whenever you come** has high availability.

How does a pizza place manage that? Two ovens, so one may break. A second cook who can step in. A phone call at five: "Is everybody there?" And a plan for a power cut.

Computers need exactly this: **spare parts, someone who notices, and a rehearsed plan.**

---

## Measuring it

```txt
availability = time it worked ÷ total time × 100
```

A year has 525,600 minutes. If the system was down for 500 of them: 525,100 ÷ 525,600 = **99.905%**.

Because the numbers all begin with 9, people count the nines:

| Availability | Down per year | Down per month | Typical use |
| --- | --- | --- | --- |
| 99% (two nines) | 3.7 days | 7.3 hours | Internal tools, tests |
| 99.9% (three) | 8.8 hours | 44 minutes | Most web products |
| 99.99% (four) | 53 minutes | 4.4 minutes | Payments, large platforms |
| 99.999% (five) | 5.3 minutes | 26 seconds | Telephone networks, emergency systems |

Look at the four nines: 4.4 minutes a month. A person who is woken by an alarm, opens the laptop and reads the messages needs longer. So **from four nines on, the system must repair itself.** Each further nine costs far more than the one before.

Counting **failed requests** is often more honest than counting minutes: ten bad minutes at 4 in the morning hurt less than one at noon.

---

## Chains and pairs

This is the most useful calculation on this page:

```python
def chain(*parts):               # every part must work
    result = 1.0
    for p in parts:
        result *= p
    return result


def pair(p, copies=2):           # it is enough if one works
    return 1 - (1 - p) ** copies


def down(p):
    hours = (1 - p) * 8766
    return f"{p:.4%} = {hours:.1f} hours a year"


print("one part at 99.9%:      ", down(0.999))
print("five such parts in line:", down(chain(*[0.999] * 5)))
print("each part twice:        ", down(chain(*[pair(0.999)] * 5)))
```

```txt
one part at 99.9%:       99.9000% = 8.8 hours a year
five such parts in line: 99.5010% = 43.7 hours a year
each part twice:         99.9995% = 0.0 hours a year
```

- **In line, failures add up.** Five good parts make a mediocre system
- **In pairs, they nearly vanish.** Both must fail at the same moment

![The same parts, once and twice](sd-ha-chain.svg)

<callout icon="⚠️" color="yellow_bg">
<b>The real world is not that kind.</b> The calculation believes that two copies fail independently. If both are in the same building, have the same bug, or get the same bad update at the same minute, they fail <b>together</b>. Most large outages are of this kind.
</callout>

---

## What goes wrong?

| Expected | Surprising |
| --- | --- |
| A disk or a server dies | A flood of requests, by fans or attackers |
| Memory or disk is full | A service you depend on is down |
| A certificate expired | A wrong setting, sent to all servers at once |
| A network cable | A person deletes the wrong thing |

A large part of outages comes from **changes**: new code, new settings. So careful releases are part of availability, see [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

---

## The five building blocks

### 1) Two of everything

The part that exists only once and stops everything when it fails has a name: **single point of failure**. Go through your drawing, put a finger on each box, and ask "and if this one is gone?" Do not forget the load balancer itself, the DNS, and the one person who knows the password.

### 2) Not in the same place

- An **availability zone** is one or more data centres with their own power and network
- A **region** is a group of zones in one area, near enough for quick copies

Two zones protect against a fire or a power cut. Two regions protect against a flood or a mistake that hits the whole region, and cost much more effort, see [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery).

### 3) Someone who shares out the work

A [Load balancer](/wiki/system-design/load-balancer) sends requests only to healthy servers.

### 4) Copies of the data

If the main database dies, a copy takes over. Decide beforehand whether the main one waits for the copy (nothing lost, a bit slower) or not (quick, the last seconds may be lost). See [Database Replication](/wiki/system-design/database-replication).

### 5) Notice and react

A health check every few seconds, automatic restart, automatic takeover, and an alarm for people when that is not enough.

**How the takeover feels:** noticing (3 failed checks × 5 seconds = 15 seconds) + deciding + switching (10 to 60 seconds for a database). So "automatic" still means up to a minute.

---

## A typical setup

Written with AWS names. Other clouds have the same parts.

![Flow diagram: Users, Route 53 (DNS, CloudFront (CDN, Load balancer the only public part, Zone A, private, Web, App, Zone B, private, SQS queue, Workers](diagram:flow-ff74bea23af8.svg)

- Web and app servers belong to groups that replace broken ones by themselves (*auto scaling groups*)
- Only the load balancer can be reached from the internet. Everything else is in private networks
- Files go to S3, frequent questions to ElastiCache, slow work into the queue
- CloudWatch watches everything and raises alarms
- DNS can send people by nearness, by share, or away from a region that has failed

**With your own machines:** HAProxy or Nginx to share the work, and Keepalived, which lets a second machine take over the address of the first when it goes silent.

---

## Promises on paper: the SLA

An **SLA** (service level agreement) is the contract: what is promised, how it is measured, and what you get if the promise is broken. Usually that is a discount on the bill, not your lost sales. So an SLA does not make anything more available. It says who pays.

Read the small print: often two zones are required, planned maintenance does not count, and you have to ask for the refund yourself. The current texts: [AWS](https://aws.amazon.com/legal/service-level-agreements/), [Google Cloud](https://cloud.google.com/terms/sla), [Azure](https://www.microsoft.com/licensing/docs/view/Service-Level-Agreements-SLA-for-Online-Services).

---

## Words that are easily mixed up

| Word | Question |
| --- | --- |
| **Availability** | Can I use it now? |
| **Durability** | Is my data still there tomorrow? Amazon S3 is designed for eleven nines here, although it can be briefly unreachable |
| **Reliability** | Does it do the right thing, over a long time? |
| **Fault tolerance** | Does it go on without any gap when a part breaks? Like an aircraft with two engines. Stricter and dearer than high availability |

In interviews "fault tolerant" and "highly available" are often used for the same idea: how does it keep running when something breaks?

---

## Rehearse it

A spare part that was never tried is only a hope. Turn off a server on a quiet afternoon. Switch the database over on purpose. Restore a backup into an empty system and measure how long it takes. Companies that do this regularly call it *chaos engineering*. You can start with one exercise per quarter.

---

## Deep dive (interview Q&A)

<toggle>
Active-active or active-passive?

**Active-passive:** the second one waits. Simple, no conflicts, but you pay for a machine that does nothing, and you find out only in an emergency whether it works. **Active-active:** both work all the time. Better use and proven daily, but both must be able to carry everything alone, and with data you must prevent conflicts.
</toggle>

<toggle>
My service depends on one that offers 99.9%. Can I offer 99.99%?

Only if you can live without it for a while: with a cached answer, a second provider, or a page that leaves out that part. If you need it for every request, you cannot be better than it is.
</toggle>

<toggle>
How do two servers avoid both believing they are the leader?

With a majority vote among at least three. A server that cannot reach the majority steps back. See [Consensus](/wiki/system-design/consensus).
</toggle>

<toggle>
Why three servers and not two?

With two, each must be able to carry everything, so each runs at no more than half. With three, each may run at two thirds. And you can update one while another fails.
</toggle>

---

## Interview cheatsheet

- 99.9% = 8.8 hours a year, 99.99% = 53 minutes
- In line failures add up, in pairs they nearly vanish
- Copies must be able to fail **separately**: other zone, other time of update
- Two of everything, spread, share, copy, watch
- Above four nines nobody has time to wake up
- "I would test the takeover before I trust it"

Source: [Amazon S3: data durability](https://docs.aws.amazon.com/AmazonS3/latest/userguide/DataDurability.html)
