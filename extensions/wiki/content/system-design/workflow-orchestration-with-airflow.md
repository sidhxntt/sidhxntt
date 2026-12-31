---
title: "Workflow Orchestration with Airflow"
slug: "workflow-orchestration-with-airflow"
section: "Fundamentals"
group: "Big Data"
order: 2067
icon: "🌬️"
cover: "https://images.unsplash.com/photo-1668605186805-c7eb9e09a93e"
coverPosition: "50%"
---

<callout icon="💍" color="purple_bg">
**Airflow is a wedding planner for data jobs. She bakes no cake, but she knows what depends on what, and whom to call if something is missing.**

- A plan of tasks and arrows, without circles
- Every task belongs to a day and may be repeated without harm
- Call for help when the data is late, not at every hiccup
</callout>

<table-of-contents />

---

## In plain words

A wedding. The cake can only be decorated when it is baked. It can only be baked when the oven is free. The photographer comes at 2 p.m. The flowers are late.

The wedding planner does **not bake a single cake**. She has a list: what depends on what, when does it start, whom do I call if somebody does not come? If the flowers do not arrive by 11, she phones again at 11:10, then at 11:30, and at 12 she calls the bride.

**Airflow** is a wedding planner for data jobs. It does not calculate itself. It knows the order, starts, waits, repeats and calls for help.

---

## Isn't cron enough?

Cron is the alarm clock of the computer: "start this at 2 a.m." For one task it is wonderful. But:

| You need | Cron | A planner |
| --- | --- | --- |
| Start at 2 | Yes | Yes |
| "Only when the other one is finished" | You guess: "certainly finished by 3" | Knows it |
| Repeat with a pause if it fails | Build it yourself | Built in |
| Last Tuesday once more | By hand | One command |
| What went wrong last night? | Search on the server | One look at the screen |

The second line is the reason for most nightly accidents. For two years it was finished by 3. Then one day it wasn't.

How to build such a planner yourself is on [Design Job Scheduler](/wiki/system-design/design-job-scheduler).

---

## The plan: arrows without a circle

![A plan with dependencies. The planner finds out by itself what can run at the same time](sd-af-dag.svg)

A plan consists of tasks and arrows. The arrow means "only after that". Circles are forbidden, because if A waits for B and B for A, nothing ever begins. This is called a **DAG**: *directed* (arrows), *acyclic* (no circle), *graph* (network).

---

## A complete example

```python
from datetime import datetime, timedelta

from airflow.sdk import dag, task


@dag(
    schedule="0 2 * * *",                       # every night at 2
    start_date=datetime(2026, 1, 1),
    catchup=False,                              # don't make up for missed nights by yourself
    max_active_runs=1,
    default_args={
        "retries": 3,
        "retry_delay": timedelta(minutes=5),
        "retry_exponential_backoff": True,      # 5, 10, 20 minutes
        "execution_timeout": timedelta(hours=1),
    },
)
def daily_revenue():
    @task
    def load(ds=None):                          # ds: the day this run belongs to
        return f"/lake/staging/orders/date={ds}/"

    @task
    def check(path):
        return path                             # raise an error here if a rule is broken

    @task
    def publish(path, ds=None):
        print(f"replace day {ds} with {path}")

    publish(check(load()))


daily_revenue()
```

I ran it with Airflow 3.4.1 for one day (`airflow dags test daily_revenue 2026-12-30`). All three tasks ran, and the last one reported:

```txt
replace day 2026-12-30 with /lake/staging/orders/date=2026-12-30/
```

### The most important little variable: `ds`

The run in the night of the 31st processes the data of the **30th**. So `ds` is the 30th. That confuses everybody at first. Think of a newspaper: the newspaper of the 31st reports what happened on the 30th.

Why is this so important? Because then you can repeat **any** day. If the code contains "today" (`now()`) instead, then a repeat of last March will process today's data and write it into March.

---

## Six rules that prevent most accidents

1. **The day comes from the planner,** never from `now()`
2. **Replace the day, don't append.** Then a repeat is harmless ([Idempotency](/wiki/system-design/idempotency))
3. **Hand over the path, not the data.** Between tasks there is only room for a slip of paper (XCom), not for 10 GB
4. **Let others do the heavy work:** Spark, the database. Airflow only presses the button
5. **Always set a time limit.** A hanging task blocks a place without a sound
6. **Nothing expensive at the top of the file.** The file is read again and again, even when nothing is running. A database query there runs thousands of times a day

---

## What runs inside

![Flow diagram: Your files, Reader, Scheduler: who is next?, Executor: where does it run?, Workers, API server, Waiting room, Screen](diagram:flow-707380635bea.svg)

| Part | At the wedding |
| --- | --- |
| **DAG processor** | Reads the lists and writes them neatly into the book |
| **Scheduler** | Looks into the book: who is next? |
| **Executor** | Decides who gets the task |
| **Worker** | The people who do it |
| **Triggerer** | One person who waits for fifty phone calls at the same time |
| **API server** | The counter through which all have to go |

**Where do the tasks run?** All on one machine (*Local*, for small things). On workers that are always ready (*Celery*, good for many short tasks). Or in a freshly started container each (*Kubernetes*, cleanly separated, but each start takes some seconds).

---

## Waiting, without standing in the way

Often a task has to wait: for a file, for a partner. There are clumsy and clever ways.

![Three waiting people on three chairs, and the one they are waiting for has no chair](sd-af-sensor.svg)

This is the **waiting trap**: 16 tasks are waiting for files. They occupy all 16 places. The tasks that would create these files do not get a place. Everything stands still, and nothing is red.

| Way | How | Good for |
| --- | --- | --- |
| Sit and wait (*poke*) | Occupies a place all the time | Under a minute |
| Come back later (*reschedule*) | Gives the place back between looks | Minutes to hours |
| **Leave your number** (*deferrable*) | The waiting room calls. One process can wait for thousands | Almost always the best |
| **Don't wait at all** (*asset*) | "Start when this table is new" | When another plan creates it |

The last one is the most elegant. No clock, no guessing. As soon as the orders are there, the revenue starts.

---

## What came with version 3

If you find older instructions, look out for these points:

- `from airflow.sdk import dag, task` is the new way
- What used to be called *dataset* is now called **asset**
- Plans have **versions**: the screen shows an old run with the plan of that time
- Recalculating the past (*backfill*) is now done by the scheduler itself, startable from the screen or with `airflow backfill create`
- Workers no longer talk directly to the database, but to the API server
- Missed nights are **not** made up for any more by default (`catchup` is off). Nevertheless write it down explicitly

---

## Common mistakes

- **Everything starts at midnight.** 200 plans at the same second. Spread them
- **An alarm for each failed attempt.** The third attempt usually works. Call only if the data is **too late** or all attempts are used up
- **One huge task** instead of five small ones. If it breaks at the end, everything starts from the beginning
- **A task for each customer**, 40,000 of them. The planner suffocates in bookkeeping
- **Overrunning the source.** Ten plans read from the same small database

---

## Deep dive (interview Q&A)

<toggle>
A task was successful, but its machine dies before it can report it.

The scheduler does not receive a sign of life any more and starts it again. So it runs twice. Airflow promises *at least once*, never *exactly once*. That is why rule 2 is so important: replace, don't append.
</toggle>

<toggle>
How do you protect a weak database that all plans want to read from?

With a **pool**: three places, and every task that wants something from this database has to take one. No matter how many plans want to, there are never more than three at the same time.
</toggle>

<toggle>
Everything starts at 2 and nothing gets finished by 8. What do you do?

First look at where the time goes: waiting for places or calculating? If waiting: spread the start times, important plans first, limits per plan. Then switch from clock to assets. If calculating: work on the heavy task, not on Airflow.
</toggle>

<toggle>
What do you give an alarm for?

"The revenue has to be there by 7." Exactly for that. In addition: the scheduler no longer gives a sign of life. Everything else can be seen in the morning.
</toggle>

<toggle>
Airflow, Dagster, Prefect or Temporal?

**Airflow:** most widespread, connections to everything. **Dagster:** thinks in tables instead of tasks, good to test on your own laptop. **Prefect:** light, ordinary Python. **Temporal:** for processes in an application (an order that waits three days for payment), not for nightly data.

For a new team that already uses a cloud: the managed Airflow there, because running it yourself is real work.
</toggle>

---

## Interview cheatsheet

- The planner doesn't bake
- The day from the planner, replace the day
- Hand over paths, not data
- Wait by leaving your number, or start when the data is there
- Alarm for "too late", not for "one attempt failed"
- Recalculating the past: [Backfills in Practice](/wiki/system-design/backfills-in-practice), calculating itself: [Batch Processing](/wiki/system-design/batch-processing)
