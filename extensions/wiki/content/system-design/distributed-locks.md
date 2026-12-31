---
title: "Distributed Locks"
slug: "distributed-locks"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2073
icon: "🔒"
cover: "https://images.unsplash.com/photo-1614064849431-65b8359979f9"
coverPosition: "50%"
---

<callout icon="🔒" color="red_bg">
**A distributed lock lets only one of many machines do a job at a time.** It is easy to get almost right, and the "almost" is where money gets lost.

- A lock must expire, or one crash blocks everyone forever
- A lock that expires can end while its owner is still working
- So the thing you protect must also check, and refuse late writes
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations), [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers)

## In plain words

A cafe has one bathroom and one key hanging at the counter. Whoever has the key goes in. Everyone else waits. That is a lock.

Now make it a chain of cafes with the key kept in a central office. Three new problems appear:

1. Someone takes the key and **never comes back**. The bathroom is closed for good.
2. So the office adds a rule: after ten minutes, a new key is given out. Now a slow person may still be **inside when the next one walks in**.
3. The office itself can **close**. Who has the key then?

Every design on this page is an answer to those three problems. Where the comparison stops: a person notices somebody is already inside. A program does not, unless you make it check.

---

## Do you need one at all?

On a single machine, threads share memory, so an ordinary lock from your programming language is enough. The trouble starts when the same code runs on ten servers that share nothing but the network.

First ask **why** you want the lock. There are two very different reasons:

| Reason | What happens if two workers run at once | What you need |
| --- | --- | --- |
| **Efficiency** | The same report is built twice. A little money wasted | A simple lock is fine, rare failure is acceptable |
| **Correctness** | A customer is charged twice, a file is corrupted | A lock **plus** a check at the storage |

Then ask whether something simpler does the job:

| Situation | Simpler than a lock |
| --- | --- |
| Stop a second signup with the same email | A unique constraint in the database |
| Do not sell more than the stock | `UPDATE ... SET stock = stock - 1 WHERE stock > 0` |
| Two people edit one record | A version number, see [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency) |
| A repeated payment request | An idempotency key, see [Idempotency](/wiki/system-design/idempotency) |
| Many workers share a list of jobs | `SELECT ... FOR UPDATE SKIP LOCKED`, or a queue |

<callout icon="💡" color="yellow_bg">
<b>The best lock is often no lock.</b> If all the data lives in one database, let that database decide. It already knows how.
</callout>

---

## Building one, mistake by mistake

### Version 1: write a flag

"If the key does not exist, create it." With two separate steps, both workers look, both see nothing, and both create it. **Looking and taking must be one step.** Redis does it with `SET key value NX`, where `NX` means "only if it is not there".

### Version 2: the owner crashes

Worker A takes the lock and its server loses power. Nobody ever deletes the flag. So we add a time limit, called a **lease**: `SET key value NX PX 30000` gives the lock for 30 seconds, then it disappears by itself.

### Version 3: deleting somebody else's lock

A's job takes 40 seconds. At 30 the lease ends and B takes the lock. At 40 A finishes and deletes the lock, which now belongs to **B**. C walks in, and B and C work together.

The fix is to write a random value that only the owner knows, and delete the lock only if that value is still there. Checking and deleting must also be one step.

### Version 4: the owner is late and does not know it

This is the one people miss. A checks "is the lock mine?", gets yes, and is then **frozen** for a minute: a long garbage collection pause, a virtual machine being moved, a slow network. When it wakes up, it writes. The lock expired long ago.

![No lock service can prevent this by itself, because the pause can happen after the last check](sd-dlock-late-writer.svg)

The fix is a **fencing token**: a number that goes up every time the lock is given. The worker sends the number with each write, and the storage refuses any number lower than the highest it has seen.

---

## Fencing in code

This small program shows the failure and the fix. The first storage trusts everyone. The second remembers the highest token.

```python
class LockService:
    def __init__(self):
        self.token = 0
        self.owner = None

    def acquire(self, who):          # the lease of the old owner has expired
        self.token += 1
        self.owner = who
        return self.token


class TrustingStorage:
    def __init__(self):
        self.value = None

    def write(self, value, token):
        self.value = value
        return "accepted"


class FencedStorage(TrustingStorage):
    highest = 0

    def write(self, value, token):
        if token < self.highest:
            return f"refused, {token} is older than {self.highest}"
        self.highest = token
        self.value = value
        return "accepted"


for storage in (TrustingStorage(), FencedStorage()):
    locks = LockService()
    a = locks.acquire("A")           # A gets the lock, then freezes
    b = locks.acquire("B")           # the lease ends, B gets the lock
    print(type(storage).__name__)
    print("  B:", storage.write("from B", b))
    print("  A:", storage.write("from A", a))
    print("  stored value:", storage.value)
```

```txt
TrustingStorage
  B: accepted
  A: accepted
  stored value: from A
FencedStorage
  B: accepted
  A: refused, 1 is older than 2
  stored value: from B
```

In a real database the check is one extra condition:

```sql
UPDATE accounts
SET balance = 900, lock_token = 34
WHERE id = 7 AND lock_token <= 34;
-- 0 rows changed means: you are late, stop
```

---

## Where to keep the lock

| Option | How it works | Strength | Weak spot |
| --- | --- | --- | --- |
| **Your SQL database** | A row lock, or an advisory lock in PostgreSQL | No new system. Freed when the connection drops | Holds a connection for the whole job |
| **Redis, one primary** | `SET NX PX` and a Lua script to release | Very fast, simple | A failover can lose a lock that was just given |
| **Redis, Redlock** | Ask 5 independent servers, win with 3 | Survives losing a server | Depends on clocks and timing. Still needs fencing for correctness |
| **ZooKeeper, etcd, Consul** | A group that agrees by majority vote | Built for this. Gives numbers you can use as fencing tokens | One more system to run, slower |

The last row relies on machines voting, which is explained in [Consensus](/wiki/system-design/consensus). Working Redis code for taking and releasing a lock is on the [Redis](/wiki/system-design/redis) page.

### How the voting systems notice a dead owner

The worker opens a **session** and sends a small "I am alive" message every few seconds. If the messages stop, the session ends and the lock is freed. In ZooKeeper the lock is an *ephemeral* node, which means it disappears together with the session. In etcd the key is attached to a *lease* that has to be renewed.

### Waiting without a stampede

If 500 workers wait for one lock and all of them are woken when it is freed, 499 wake up for nothing. The usual ZooKeeper recipe avoids this: each waiter takes a numbered ticket and watches **only the ticket just before its own**. When that one goes, exactly one worker wakes up.

![Flow diagram: Ticket 4 waits, Ticket 3 waits, Ticket 2 waits, Ticket 1 has the lock](diagram:flow-e439a85644e0.svg)

---

## Choosing the lease time

- **Too short:** healthy workers lose the lock in the middle of the job
- **Too long:** after a crash, everybody waits for nothing

A common approach is a short lease that is **renewed** by a background thread while the job runs, for example 30 seconds renewed every 10. If a renewal fails, stop the job at once. This helps, but it does not replace fencing: a frozen process also freezes its renewal thread.

---

## A lock in use: the nightly report

Ten servers have the same timer. At 02:00 all ten wake up.

![Flow diagram: Server 1, Lock service, Server 2, Database](diagram:flow-edea800d706a.svg)

The date is also the **primary key** of the report. If the lock ever fails, the second insert is rejected. The lock saves work, and the database keeps the result correct.

---

## Common mistakes

- No expiry time, so the first crash needs a person to fix it
- Releasing without checking the owner
- One lock for the whole table when one per customer would do
- Holding the lock during a slow call to another company
- Believing a lock gives "exactly once". It gives "usually one at a time"
- Comparing clocks of different servers to decide who is late

---

## Deep dive (interview Q&A)

<toggle>
Why is a lock with an expiry not enough for correctness?

Because the owner cannot know the exact moment it stops being the owner. It can check the time and be paused right after the check. Only the storage sees writes in the order they really arrive, so the storage has to decide.
</toggle>

<toggle>
Is Redlock safe?

For saving duplicate work, yes. For correctness it is disputed. Its safety depends on clocks that run at about the same speed and on pauses being shorter than the lease. Neither is guaranteed. If a mistake costs money, use a system based on majority agreement and add fencing, or let the database decide.
</toggle>

<toggle>
What if the storage cannot check tokens?

Put a small service in front of it that can, or make the work safe to repeat, or write to a new location each time (`report-token-34.csv`) and switch a pointer with a conditional update.
</toggle>

<toggle>
How is choosing a leader different from a lock?

It is the same tool held for longer. The leader holds the lock and keeps renewing it. If it stops, someone else takes over. The late-writer problem is the same, so leaders also use a growing number, usually called the term or epoch.
</toggle>

<toggle>
How do you make a very busy lock faster?

Split it. Lock one seat, not the whole show. Shorten the work done while holding it. Or send all requests for one key to one worker through a partitioned queue, so there is nobody to compete with.
</toggle>

---

## Interview cheatsheet

- Ask first: "Is this lock for efficiency or for correctness?"
- "Lease for crashes, owner id for safe release, fencing token for late writers"
- "I would try a unique constraint or a conditional update before adding a lock service"
- Redis for speed, etcd or ZooKeeper when it must be right
- The lock decides who starts. The storage decides whose write counts

Sources: [Redis distributed locks](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/), [PostgreSQL explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html), [ZooKeeper recipes](https://zookeeper.apache.org/doc/r3.9.3/recipes.html)
