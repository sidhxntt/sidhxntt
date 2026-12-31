---
title: "Releases: Canary, Blue-Green, Rollback & Live Migrations"
slug: "releases-canary-blue-green-rollback-live-migrations"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2070
icon: "🚦"
cover: "#2f6bff"
coverPosition: "50%"
---

<callout icon="🍛" color="purple_bg">
**The new curry goes to table 4 first. Mistakes happen, but they should be small, noticed quickly and undone quickly.**

- Bringing code to the servers and showing it to customers are two things
- For a while old and new always run side by side, so they must understand each other
- Code can go back in a minute, data cannot
</callout>

<table-of-contents />

---

## In plain words

A restaurant wants to change its curry recipe. It could serve the new curry to all 200 guests tonight. If it is too salty, there are 200 angry guests.

Or: the new curry goes to **table 4** first. The waiter watches their faces. All happy? Then five tables. Then everybody. And the old pot stays on the stove until the end of the evening, just in case.

This is how careful companies publish software. The rule behind it: **don't try to never make a mistake. Make sure that a mistake is small, is noticed quickly and can be undone quickly.**

---

## Two things that sound the same

- **Deploy:** the new code is on the servers
- **Release:** the customers see it

If you separate the two, publishing loses its horror. The code can lie on the servers for days, switched off. Then you switch it on, first for yourself, then for a few, then for all. If it goes wrong, you switch it off again. In a second, without rebuilding anything.

---

## Four ways to swap the old for the new

![The four ways, with the share of customers who get the new version](sd-rel-four.svg)

| Way | How it works | Way back | Costs |
| --- | --- | --- | --- |
| **Rolling** | Replace one server after another | Minutes | Hardly anything |
| **Blue-green** | Build a second complete set, then switch | Seconds | Double, for a short time |
| **Canary** | 1 in 100, then 10, then 50, then all | Seconds, and few are affected | Little |
| **Shadow** | The new one gets a copy of all requests, its answers are thrown away | Not needed | Double load |

The *canary* is named after the bird that miners took underground. It noticed bad air before people did.

**Which one?** Rolling as the normal case. Canary if you have many customers. Blue-green if you need the way back within seconds. Shadow if something has been completely rewritten and you want to compare. (Careful with shadow: the copy must not really send e-mails or debit money!)

---

## A canary step by step

![Flow diagram: Build once, Tests, 1 in 100, All right?, 10, then 50, Everybody, Back, automatically](diagram:flow-1e5e0ebfbdbe.svg)

**What does "all right" mean?** Three curves: share of errors, waiting time of the slowest, and one number from the business such as orders per minute. The last one catches the mean mistakes: everything is quick and without error, but the "Buy" button is white on white.

**Compare fairly.** A freshly started server is slower at first, because its cache is empty. So don't compare it with the old ones that have been running for days, but with a few old-version servers that were **also** freshly started.

**Is one in a hundred enough?** Let's calculate:

```python
import random

random.seed(8)


def noticed(per_minute, share, minutes, normal=0.002, broken=0.02, runs=2_000):
    """How often does the canary show clearly more errors than normal?"""
    n = int(per_minute * share * minutes)
    if n == 0:
        return 0, 0.0
    limit = max(3, n * normal * 3)                       # alarm at 3 errors, or 3 times the usual number
    hits = sum(sum(random.random() < broken for _ in range(n)) >= limit for _ in range(runs))
    return n, hits / runs


for name, load in (("small shop, 100 a minute", 100), ("medium, 2,000 a minute", 2_000), ("large, 50,000 a minute", 50_000)):
    n, p = noticed(load, 0.01, 10, runs=300 if load > 9_999 else 2_000)
    print(f"{name:<26} 1% for 10 minutes = {n:>5,} requests, mistake noticed in {p:.0%} of cases")
n, p = noticed(100, 0.25, 10)
print(f"{'small shop, but 25%':<26} 25% for 10 minutes = {n:>4,} requests, mistake noticed in {p:.0%} of cases")
```

```txt
small shop, 100 a minute   1% for 10 minutes =    10 requests, mistake noticed in 0% of cases
medium, 2,000 a minute     1% for 10 minutes =   200 requests, mistake noticed in 75% of cases
large, 50,000 a minute     1% for 10 minutes = 5,000 requests, mistake noticed in 100% of cases
small shop, but 25%        25% for 10 minutes =  250 requests, mistake noticed in 88% of cases
```

The mistake here is that every 50th request fails, ten times more than usual. The large company sees that immediately. The small shop sees **nothing**, because in ten minutes only ten people came by. With little traffic, take a larger share or let a robot place orders.

And some mistakes take time: a memory leak only shows after hours.

---

## Switches in the code

A *feature flag* is an `if` whose answer comes from outside:

```python
if flags.on("new_checkout", person):      # employees: yes. 5% of customers: yes. Everybody else: no
    return new_checkout(basket)
return old_checkout(basket)
```

The same person must always see the same thing. So don't roll the dice, but calculate from the customer number.

<callout icon="⚠️" color="yellow_bg">
<b>Old switches are rubbish that nobody takes out.</b> Ten switches are 1,024 combinations, and nobody has tested them all. Each switch gets an owner and an expiry date.
</callout>

---

## The hard part: changing the database

You can put the old code back in a minute. The data, no. And during the change **both versions are running at the same time**, reading the same table.

So never rename or delete in one step. Always **expand first, contract later**:

![Flow diagram: 1. Add new column, 2. Write both, 3. Fill in the old rows, 4. Compare, 5. Read the new one, 6. Remove the old one](diagram:flow-0bfcc775b9b8.svg)

It is like moving to a new phone number: you do not cancel the old one immediately. First you have both, then you tell everybody, and when nobody calls the old one any more, you cancel it.

Six steps, six publications. Tedious? Yes. But each one can be undone, up to the last.

### Beware of the traffic jam

Adding a column takes PostgreSQL a few milliseconds. Nevertheless it can bring the whole site to a standstill. I tried it: a report is running (3 seconds), at the same time a column is added, and then a customer comes and only wants to read **one** row.

| | Adding the column | The customer waits |
| --- | --- | --- |
| Without a time limit | 2.72 s | **2.52 s** |
| With `lock_timeout = '300ms'` | gives up after 0.3 s | 0.1 s |

![One long report, one short change, and everybody behind stands still](sd-rel-lock.svg)

The change waits for the report. And **everybody who comes after waits behind the change**. If the report takes ten minutes, the site is down for ten minutes. With a time limit the change gives up, and you try again later.

```sql
SET lock_timeout = '2s';
ALTER TABLE users ADD COLUMN full_name text;

-- fill in old rows in small portions, repeat until 0 rows
UPDATE users SET full_name = name
WHERE id IN (SELECT id FROM users WHERE full_name IS NULL AND name IS NOT NULL LIMIT 5000);
```

| Change | What is dangerous about it | Better |
| --- | --- | --- |
| Add a column | Only the queue | With time limit |
| Add an index | Nobody can write meanwhile | `CREATE INDEX CONCURRENTLY` |
| Add a rule (foreign key, check) | Checks everything while holding the lock | `NOT VALID` first, `VALIDATE` afterwards |
| Change the type | May rewrite the whole table | New column and fill in |
| Delete a column | Old code still reads it | First out of the code, then out of the table |

---

## Back or forward?

- **Normally back.** You know that the old version worked
- **Forward** (quickly publish a repair) if the new version has already written something that the old one cannot read
- **Never rebuild the old version**, take the one you kept. Libraries may have changed in the meantime
- **Practise it.** A way back that nobody has taken for a year is probably blocked

---

## Common mistakes

- **Publishing on Friday at 6 p.m.** The mistake shows up on Saturday
- **Big bundles.** 40 changes at once: which one was it? Better forty times one
- **Code and database in the same step**
- **Only looking at errors,** not at the orders
- **Nobody watches** because "the tests were green"

---

## Deep dive (interview Q&A)

<toggle>
How do you move to a completely different database without closing?

1. Copy the current state, then let all changes follow continuously ([Change Data Capture](/wiki/system-design/change-data-capture))
2. Ask both and compare the answers, the customer still gets the old one
3. Move reading over slowly: 1%, 10%, all
4. Move writing over, with a pause of a few seconds
5. From now on copy backwards into the old one, so that there is a way back
6. Switch off the old one after a few weeks
</toggle>

<toggle>
Why not simply let the program write into both databases?

Because one of the two can fail. Then they differ, and nobody notices. And with two simultaneous changes, the order can be different in each. A log from which both are fed is safer. More on [Multi-System Data Sync](/wiki/system-design/multi-system-data-sync).
</toggle>

<toggle>
How do you change an API used by other teams?

Add fields: at any time. Readers must simply ignore what they do not know. Rename or remove: only with a new version beside the old one. Measure who still uses the old one, give a date, and speak to the last ones personally. See [API Design](/wiki/system-design/api-design).
</toggle>

<toggle>
What about messages that are still in the queue?

There may be old messages in it when the new code starts, and the other way round. So first the **readers** that understand both, then the **writers**.
</toggle>

<toggle>
How do you do this with a phone app?

You cannot take an app back from a phone. So: distribute in the store in stages, put everything risky behind a switch on the server, and build in a way to say "this version is too old, please update".
</toggle>

---

## Interview cheatsheet

- Deploy is not release
- Small steps, watch, way back
- Canary: errors, waiting time, one number from the business. Enough traffic?
- Database: expand, move, contract. Never rename in place
- Always with `lock_timeout`
- Build once, and carry the same thing everywhere
