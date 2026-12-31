---
title: "Multi-Region & Disaster Recovery"
slug: "multi-region-disaster-recovery"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2062
icon: "🌍"
cover: "/wiki/covers/hudsonriverschool-rockymountainslanderspeak.jpg"
coverPosition: "50%"
---

<callout icon="🌍" color="purple_bg">
**Your laptop is stolen. When was your last copy, and how soon can you go on writing? These two questions are the whole of disaster planning.**

- RPO: how much may be lost. RTO: how long may it take
- A copy helps against broken machines, only a backup helps against mistakes
- What was never practised does not work
</callout>

<table-of-contents />

---

## In plain words

You write your thesis on a laptop. One day it is stolen. Now two questions decide how bad it is:

- **When was your last copy?** Yesterday evening? Then one day's work is gone
- **How long until you can go on writing?** If you first have to buy a new laptop: three days. If your sister lends you hers: ten minutes

These two questions are the whole of disaster planning. They only have complicated names:

- **RPO** (recovery *point* objective): how much **data** may we lose?
- **RTO** (recovery *time* objective): how **long** may we be away?

![RPO looks back, RTO looks forward](sd-mr-rpo.svg)

And the most important thing about it: **you decide this before the disaster.** Afterwards you only find out.

---

## What kind of disasters?

| What | How often | What helps |
| --- | --- | --- |
| One machine dies | Constantly | Several of them ([High Availability](/wiki/system-design/high-availability)) |
| One building (zone) without power | Rarely | Distribute over three buildings in one city |
| **A whole region** is gone | Very rarely | This page |
| **Somebody deletes the wrong table** | More often than all of them! | Backups |
| **Blackmailers** encrypt everything | Unfortunately not rare | Backups that nobody can delete |

Many build a second region for a lot of money and forget the fourth line.

<callout icon="⚠️" color="yellow_bg">
<b>A copy is not a backup.</b> If somebody deletes a table, the copy in the other region deletes it as well, conscientiously and within milliseconds. Copies help against broken hardware. Only backups help against mistakes.
</callout>

---

## Not everything is equally important

Ask for each part of the system. Zero loss and zero downtime for everything would be absurdly expensive.

| Part | May lose | May be away |
| --- | --- | --- |
| Payments | Nothing | Minutes |
| Orders | A few seconds | Minutes |
| Product pictures | Nothing, but they hardly change | An hour |
| Recommendations | Everything, can be calculated anew | A day |

---

## Four levels of preparation

![The more is already running over there, the faster and the more expensive](sd-mr-four.svg)

Imagine a second restaurant kitchen for emergencies:

| Level | The kitchen | Back after | Data loss | Costs |
| --- | --- | --- | --- | --- |
| **Only backups** | You have the recipes and rent a kitchen when needed | Hours to days | Hours | Little |
| **Pilot light** | Rented, the pantry is filled daily, the stoves are cold | Tens of minutes | Seconds to minutes | Moderate |
| **Warm standby** | One cook is already cooking on a low flame | Minutes | Seconds | More |
| **Both cook** | Two full restaurants, guests in both | Almost at once | Almost none, but see below | Double and more |

The times are rough. How long it takes *you* only a rehearsal shows.

![Flow diagram: Customers, Signpost (DNS, Region A, Program, Region B, on a low flame, Program, small](diagram:flow-2d7b6984a383.svg)

**How much you lose is decided by the arrow in the middle.** If the copy is three seconds behind when A disappears, three seconds are gone.

Why not wait until B has everything too? Because the way is long. Every single write would wait for there and back: from Mumbai to Frankfurt that is over 100 milliseconds. And if the line breaks, you either stop writing or lose the promise. So the usual mixture is: **within a city wait, between regions don't wait.**

---

## Backups that really work

- **Three copies, two kinds of storage, one far away.** An old rule and still good
- One of them under a **different account**, locked so that not even you can delete it for 30 days
- **Backup plus logbook:** the full copy from the night plus all changes since then. So you can go back to 14:01, one minute before the accident
- **Restore regularly.** Automatically, every week, into an empty database, and count whether everything is there

The last point is the one everybody skips. A backup that has never been restored is a hope.

---

## When both regions cook

It sounds ideal: customers in India in Mumbai, customers in Europe in Frankfurt, and if one fails, the other takes over. **Reading** is easy. But what if the same thing is changed in both places at the same time?

| Way | How | The price |
| --- | --- | --- |
| Only A writes | Everybody reads nearby, all writes go to A | Long way for the others |
| **Everybody has a home** | Asha's data is only changed in Mumbai, Hans' only in Frankfurt | Moving house, and things that concern both |
| Both write, then sort it out | The last one wins, or clever counters (CRDT) | Changes can disappear |
| Both must agree each time | A vote across regions ([Consensus](/wiki/system-design/consensus)) | Every write is slow |

**"Everybody has a home"** is almost always the best answer in an interview. It is quick, there is no quarrel, and it fits when the law says that data must stay in the country.

### The most common calculation mistake

"We have two regions, each 70% busy. If one fails, the other one takes over." Really?

```python
for regions in (2, 3, 4):
    for busy in (0.5, 0.7):
        after = busy * regions / (regions - 1)
        limit = (regions - 1) / regions
        print(f"{regions} regions, each {busy:.0%} busy: one fails -> the others {after:.0%}"
              f"  {'fine' if after <= 1 else 'COLLAPSE'}   (at most {limit:.0%} each)")
```

```txt
2 regions, each 50% busy: one fails -> the others 100%  fine   (at most 50% each)
2 regions, each 70% busy: one fails -> the others 140%  COLLAPSE   (at most 50% each)
3 regions, each 50% busy: one fails -> the others 75%  fine   (at most 67% each)
3 regions, each 70% busy: one fails -> the others 105%  COLLAPSE   (at most 67% each)
4 regions, each 50% busy: one fails -> the others 67%  fine   (at most 75% each)
4 regions, each 70% busy: one fails -> the others 93%  fine   (at most 75% each)
```

With two regions, both have to be **less than half** full. That is why "both cook" costs double, and why three regions are often cheaper than two.

---

## The switch, step by step

1. **Notice it**, from outside and from several places. Perhaps only your own line is broken
2. **Decide.** Usually a person, and it must be clear beforehand who. A wrong alarm also costs a lot
3. **Lock A.** It must no longer accept anything. Otherwise both write, and afterwards nobody can merge it (*split brain*)
4. **Make B the main one**, and write down how far its copy had come
5. **Turn B up**, more machines
6. **Turn the signpost.** Some programs remember the old address longer than they should
7. **Try it out yourself:** log in, order, pay
8. **Go back, days later and calmly.** Many second accidents happen when hurrying back

The list hangs printed out on the wall. When everything is down, the wiki with the instructions may be down as well!

---

## Common mistakes

- **Never practised.** The most frequent of all
- **Forgotten in B:** certificates, passwords, permission for so many machines at the provider
- **Empty cache in B,** and the database is overrun in the first minute
- **Jobs that run at night run in both**
- **The bank only knows the address of A** and refuses B
- **The instructions are in A**

---

## Deep dive (interview Q&A)

<toggle>
How do you prove that it works?

By doing it. On a fixed day, first in the test environment, then for real at a quiet hour. Measure how long it took and how much was missing. The numbers from it are your true RPO and RTO. Everything else is a wish.
</toggle>

<toggle>
Why should B already be running and not be started when needed?

Because in a large outage everybody wants to start machines in the neighbouring region at the same time, and precisely this service of the provider is then overloaded. What is already running does not need to ask anybody. This is called *static stability*.
</toggle>

<toggle>
The network between A and B is interrupted, both are alive. What now?

The worst case, because each thinks the other is dead. A third place decides who may continue. Without a third voice: B does nothing until a person has decided. Better a few minutes down than two truths. See [CAP Theorem & PACELC](/wiki/system-design/cap-theorem-pacelc).
</toggle>

<toggle>
Does a small company need this?

A second region mostly not. But three zones in one region, and backups under another account that are restored each week: always. That covers almost everything that really happens, for little money.
</toggle>

---

## Interview cheatsheet

- First ask: "How much may be lost, how long may it take?" Then the cheapest level that manages it
- Copy against broken hardware, backup against mistakes
- Lock the old one before the new one takes over
- Two regions: each less than half full
- Everybody has a home region
- Not practised = does not work
- Copies and lagging behind: [Database Replication](/wiki/system-design/database-replication)
