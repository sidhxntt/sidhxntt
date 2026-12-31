---
title: "Design Job Scheduler"
slug: "design-job-scheduler"
section: "Real Use Cases"
group: ""
order: 4013
icon: "🔁"
cover: "https://images.unsplash.com/photo-1618397746666-63405ce5d015"
coverPosition: "50%"
---

<callout icon="⏰" color="blue_bg">
**An alarm clock service for programs: on time, never forgotten, and not twice if possible.**

- Job, run, attempt: three words, three tables
- Everybody wants midnight, so prepare and spread
- Work is given out on loan, in case a worker dies
</callout>

<table-of-contents />

---

## In plain words

An alarm clock service in a hotel. "Room 12 at 6:30, room 40 at 7:00, room 7 every day at 6." A receptionist with a list manages that.

Now the hotel has 100 million rooms, and half of them want to be woken **at exactly midnight**. And in some rooms nobody answers: ring again? How often? And what if two receptionists both wake room 12?

A **job scheduler** does this for programs: "calculate the invoices every night at 2", "delete this account in 30 days".

---

## What we are building

<columns>
<column>
### It must

1. Create, change, pause, delete jobs
2. Start them on time: once, or repeatedly
3. Repeat after failures
4. Show what ran, how long, with what result
</column>
<column>
### And it should be

- **On time:** once-only jobs within a second, repeated ones within five
- **50,000** running at the same time
- **Never forget one**
- **Fair:** one customer must not block all
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> jobs that depend on each other (see [Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow)).
</callout>

---

## Three words that are often confused

![One job, many runs, several attempts for each](sd-jobsched-three.svg)

- **Job:** the order. "Every night at 2, program X, version 5"
- **Run:** one single execution. "The one from 31 December, 2:00"
- **Attempt:** one try. The run failed the first time, and the second worked

With these three tables, everything else becomes simple. In particular: when a job is changed, a run already started keeps the version with which it began.

---

## Finding what is due

A column `next_at` with an index. Every second:

```python
import sqlite3
import threading

DB = "file:sched?mode=memory&cache=shared"
keep = sqlite3.connect(DB, uri=True, isolation_level=None)
keep.executescript("""
    CREATE TABLE jobs (id INTEGER PRIMARY KEY, next_at INTEGER, every INTEGER);
    CREATE TABLE runs (job INTEGER, due INTEGER, UNIQUE (job, due));       -- the safety net against doubles
    CREATE INDEX due ON jobs (next_at);
""")
keep.executemany("INSERT INTO jobs VALUES (?, ?, ?)", [(i, 100, 60) for i in range(1, 501)])   # all at the same time!
one_at_a_time, taken = threading.Lock(), []                                 # stands for the row locks of a real database


def scheduler(name, now):
    con = sqlite3.connect(DB, uri=True, isolation_level=None)
    while True:
        with one_at_a_time:                                                 # one transaction
            batch = con.execute("SELECT id, next_at, every FROM jobs WHERE next_at <= ? ORDER BY next_at LIMIT 50", (now,)).fetchall()
            con.execute("BEGIN")
            for job, due, every in batch:
                con.execute("INSERT INTO runs VALUES (?, ?)", (job, due))                 # 1. note the run
                con.execute("UPDATE jobs SET next_at = ? WHERE id = ?", (due + every, job))   # 2. set the next time
            con.execute("COMMIT")
        if not batch:
            return
        taken.append((name, len(batch)))


threads = [threading.Thread(target=scheduler, args=(f"S{i}", 100)) for i in range(4)]
[t.start() for t in threads], [t.join() for t in threads]
print("runs created:", keep.execute("SELECT COUNT(*) FROM runs").fetchone()[0], "for 500 jobs, by 4 schedulers")
print("next time:   ", keep.execute("SELECT DISTINCT next_at FROM jobs").fetchall())
```

```txt
runs created: 500 for 500 jobs, by 4 schedulers
next time:    [(160,)]
```

**The order is important:** noting the run and moving the time on happen in **one** transaction. If the scheduler crashes before it, nothing has happened, and the next one takes it. If it crashes after it, the run stands in the table.

In PostgreSQL several schedulers get different rows with `FOR UPDATE SKIP LOCKED`, without waiting for each other. And the unique key (job, due time) makes a double impossible in any case.

Then the run goes into a **queue** (again with the outbox trick, [Distributed Transactions](/wiki/system-design/distributed-transactions)), and workers fetch it.

---

## The midnight problem

Nobody writes "at 0:07:23". Everybody writes "daily at midnight". So nothing happens for 24 hours, and then a million at once.

- **Prepare:** fetch the jobs of the next few minutes into memory beforehand, sorted by time. At midnight they only have to be released
- **Divide:** each scheduler is responsible for its own part of the jobs (by hash)
- **Spread, if allowed:** "some time between 0:00 and 0:10" is enough for most. Offer it as a setting, and make it the default for new jobs
- **Queue as a buffer:** starting on time, and finished when there is room

---

## Who still does the work?

A worker takes a run and dies. Who notices?

- It gets the run only **on loan**, for 60 seconds, and extends it all the time (*lease and heartbeat*)
- If the extension stops, the loan expires, and somebody else gets the run

**Danger:** the first was not dead, just slow. Now two are working on it! So each loan has a **rising number**, and results with an old number are refused. And the job itself should be able to bear it if it runs twice ([Distributed Locks](/wiki/system-design/distributed-locks), [Idempotency](/wiki/system-design/idempotency)).

"Exactly once" cannot be promised. "At least once, and rarely twice" is honest.

---

## When it fails: whose fault is it?

| | Example | What to do |
| --- | --- | --- |
| **The program** | Division by zero, exit code 1 | Repeat two or three times with pauses, then report to the owner |
| **We** | Machine died, network gone | Repeat at once, and do **not** count it against the owner's attempts |

This distinction saves a lot of annoyance. In addition a time limit for each run, otherwise one hangs for a week.

**What if it was missed?** We were down from 1:00 to 3:00. The job of 2:00: run it later, or leave it out? And one that runs every minute: 120 times now? So there is a setting: *catch up once* (good default), *all*, or *none*.

**What if the last one is still running?** "Every 5 minutes", but it takes 7. Allow both, skip, or wait. Skip is usually right.

---

## Fairness

One customer starts 100,000 jobs. Everybody behind him waits for hours.

- A limit for each customer: at most 500 at the same time
- **A queue per customer,** and the workers go round: one from A, one from B, one from C
- Separate groups for special things: graphics cards, a lot of memory

---

## Security

This service runs **other people's programs**, regularly, and with their passwords. So:

- Every run in a cage of its own ([Design LeetCode](/wiki/system-design/design-leetcode))
- Passwords never in the job, only a reference to a safe. The worker fetches them just before starting
- Write down who changed what and when. "Who switched off the backup?" is a question that will come
- Rights per job: see, start, change

---

## Closing down a machine

When a worker is updated: accept nothing new, finish what is running (with a time limit), and give back the rest. It counts as "our fault" and is started elsewhere.

---

## What must be watched

The most important number: **how late do jobs start?** Also: how long is the queue, how many fail, and, above all, **which job has not run although it should have?** A scheduler that is silently standing still does not report any errors.

---

## Deep dive (interview Q&A)

<toggle>
"In 30 days, delete this account", a billion of these. How?

These are once-only jobs far in the future. They cost only storage: 100 GB. Only the next hour or so is held in memory. Divided by day, one never touches the rest. Simple alternative: a column `delete_at` on the account and a nightly job.
</toggle>

<toggle>
"Daily at 2:30" on the night when the clocks change?

In spring 2:30 does not exist, in autumn twice. Define: run at the next valid time, and in autumn only once. Store the time zone with the job. And advise everyone to use world time for technical jobs.
</toggle>

<toggle>
Is a normal database enough for a million jobs?

Easily. A million rows with an index on the time is small, and finding the due ones costs milliseconds. Only with very many **per second** do you divide. I would begin with one PostgreSQL.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Table with time, queue, workers, repeating |
| Senior | Job, run, attempt. Midnight, loans, no doubles, missed ones |
| Staff | Fairness, whose fault, security, what is watched |

---

## Interview cheatsheet

- Job, run, attempt
- Note the run and move the time on in one step
- Midnight: prepare, divide, spread
- Work on loan, with a rising number
- Our fault or theirs?
- Watch how late it starts, and what has not run
