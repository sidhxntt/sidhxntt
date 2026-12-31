---
title: "Redis"
slug: "redis"
section: "Fundamentals"
group: "Caching"
order: 2072
icon: "🧰"
cover: "https://images.unsplash.com/photo-1527430253228-e93688616381"
coverPosition: "50%"
---

<callout icon="🧰" color="red_bg">
**Redis is a server full of data structures that live in memory.** Calling it "the cache" undersells it.

- It is fast because the data is in RAM and each command does very little
- It is simple to reason about because commands run **one at a time**
- It can lose your most recent writes, so decide early whether that matters
</callout>

<table-of-contents />

---

## Where it fits in a design

| Good job for Redis | Why | Keep the truth somewhere else? |
| --- | --- | --- |
| Cache in front of a database | Reads skip the disk and the query planner | Yes, always |
| Counters and rate limits | <code>INCR</code> cannot race with another <code>INCR</code> | Usually not needed |
| Leaderboards | Sorted sets keep the order for you | Yes, if the scores matter |
| Sessions | Quick lookups that expire by themselves | No, if signing in again is acceptable |
| Short locks | One command decides the winner | Yes, see the lock section |
| Light job queue | Streams track who has finished what | Depends on the cost of losing a job |

Look elsewhere when the data is much bigger than your memory budget, when you need joins and ad hoc queries, or when losing one second of writes is not acceptable.

---

## One command at a time

![](sd-redis-one-thread.svg)

Many clients can be connected, but a single main thread runs their commands in turn. Two things follow from that:

1. <b>Every command is atomic.</b> Nothing can sneak in halfway through an <code>INCR</code>.
2. <b>Every slow command is everybody's problem.</b> While Redis walks through a million keys, all other clients wait.

| Avoid on a live server | Use instead |
| --- | --- |
| <code>KEYS user:*</code> | <code>SCAN</code>, which works in small steps |
| <code>DEL</code> on a huge key | <code>UNLINK</code>, which frees the memory in the background |
| <code>HGETALL</code>, <code>SMEMBERS</code> on huge keys | <code>HSCAN</code>, <code>SSCAN</code>, or smaller keys |
| Long Lua scripts | Short scripts, with the heavy work in your app |

<callout icon="🧵" color="gray_bg">
Newer versions can use extra threads to read from and write to sockets. Running the commands is still the main thread's job, so the two rules above hold.
</callout>

### Pipelining: stop paying for the round trip

The command itself takes microseconds. The trip across the network takes far longer. A pipeline sends many commands without waiting for each reply.

A quick test with 10,000 <code>SET</code> commands on one machine took 0.35 s one by one and 0.06 s in a pipeline. Across a real network the difference is much bigger.

A pipeline is <b>not</b> a transaction: other clients can run commands in between. For all-or-nothing work use <code>MULTI</code>/<code>EXEC</code> or a Lua script.

---

## Pick the structure, and the design follows

| Structure | Typical commands | Reach for it when you need |
| --- | --- | --- |
| String | <code>GET</code>, <code>SET</code>, <code>INCR</code> | A cached value, a counter, a flag |
| Hash | <code>HSET</code>, <code>HGET</code> | An object whose fields change separately |
| List | <code>LPUSH</code>, <code>BRPOP</code> | A simple queue, the latest N items |
| Set | <code>SADD</code>, <code>SISMEMBER</code> | Unique members, "has this user already…?" |
| Sorted set | <code>ZADD</code>, <code>ZRANGE</code> | Anything ranked or ordered by time |
| Stream | <code>XADD</code>, <code>XREADGROUP</code>, <code>XACK</code> | Events that must be processed and confirmed |
| HyperLogLog | <code>PFADD</code>, <code>PFCOUNT</code> | Roughly how many different visitors, in about 12 KB |
| Geo | <code>GEOADD</code>, <code>GEOSEARCH</code> | What is near this point |

Geo is a sorted set underneath, with a [Geohash](/wiki/system-design/geohash) as the score.

---

## Using it as a cache

Two settings matter more than the rest: <code>maxmemory</code> and <code>maxmemory-policy</code>.

| Policy | When memory is full | Use when |
| --- | --- | --- |
| <code>noeviction</code> (the default) | Writes fail with an error | Redis holds data you cannot lose |
| <code>allkeys-lru</code> | Drops keys not used recently | General cache |
| <code>allkeys-lfu</code> | Drops keys used least often | A few items stay popular for a long time |
| <code>volatile-ttl</code> | Drops keys closest to expiring | Cache and permanent keys share one server |

<callout icon="⚠️" color="yellow_bg">
The default refuses writes when memory runs out. That is right for a data store and a surprise for a cache, so set the policy yourself.
</callout>

Stampedes, cold starts and expiry tricks have their own pages: [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes) and [Invalidation, Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing).

---

## What survives a crash?

| Option | How it works | What you can lose |
| --- | --- | --- |
| Nothing saved | Memory only | Everything |
| RDB snapshot | A copy of the whole dataset every so often | Everything since the last snapshot |
| AOF, <code>everysec</code> | A log of every write, flushed once a second | About one second |
| AOF, <code>always</code> | Flushed before each reply | Almost nothing, but writes get much slower |

- With both turned on, Redis restarts from the AOF because it is the more complete of the two.
- AOF is off until you set <code>appendonly yes</code>.
- Snapshots fork the process. With a very large dataset that can freeze Redis for a moment, so leave spare memory and watch latency.

### Replicas do not close the gap

![Flow diagram: Client, Primary, Replica](diagram:flow-87ba14d42a9d.svg)

The primary answers first and copies afterwards. If it dies in between, a write the client saw as successful is gone. <code>WAIT 1 100</code> holds the reply until a replica has the write or 100 ms pass. That makes the loss less likely, not impossible.

---

## Four patterns worth knowing by heart

### 1) Leaderboard

A sorted set keeps members in score order. Adding a score and finding a rank both take <code>O(log N)</code>.

```py
import redis
r = redis.Redis(decode_responses=True)

r.zadd("lb:week1", {"asha": 120, "ben": 95, "chen": 120})
r.zincrby("lb:week1", 30, "ben")                               # ben is now 125

print(r.zrevrange("lb:week1", 0, 2, withscores=True))          # top 3
print(r.zrevrank("lb:week1", "asha") + 1)                      # asha's place: 3
```

Asha and Chen both have 120, and Redis breaks the tie by name. If the earlier score should win, build the time into the score.

### 2) Sliding window rate limiter

Keep one entry per request, scored by time. Drop the old ones, count what is left, then decide. It has to be a script, because "count, then add" in two steps is a race.

```py
import uuid, redis
r = redis.Redis(decode_responses=True)

SLIDING_WINDOW = r.register_script("""
local now    = redis.call('TIME')
local ms     = now[1] * 1000 + math.floor(now[2] / 1000)
local window = tonumber(ARGV[1])
local limit  = tonumber(ARGV[2])

redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, ms - window)   -- forget old requests
if redis.call('ZCARD', KEYS[1]) >= limit then
  return 0
end
redis.call('ZADD', KEYS[1], ms, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window)
return 1
""")

def allowed(user, limit=3, window_ms=1000):
    return SLIDING_WINDOW(keys=[f"rl:{user}"], args=[window_ms, limit, uuid.uuid4().hex]) == 1

print([allowed("asha") for _ in range(5)])   # [True, True, True, False, False]
```

It is exact, but it stores every request. For large limits a token bucket needs only two numbers per user: [Design Rate Limiter](/wiki/system-design/design-rate-limiter).

### 3) A lock that does not lie to you

```py
import secrets, redis
r = redis.Redis(decode_responses=True)

ACQUIRE = r.register_script("""
if redis.call('SET', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2]) then
  return redis.call('INCR', KEYS[2])       -- fencing token, always growing
end
return false
""")

RELEASE = r.register_script("""
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
""")

def acquire(name, ttl_ms=10_000):
    owner = secrets.token_hex(16)
    fence = ACQUIRE(keys=[f"{{{name}}}:lock", f"{{{name}}}:fence"], args=[owner, ttl_ms])
    return (owner, fence) if fence else None

def release(name, owner):
    return RELEASE(keys=[f"{{{name}}}:lock"], args=[owner]) == 1
```

- <b>NX</b> means only the first caller wins. <b>PX</b> means a crashed owner cannot hold the lock forever.
- The random owner value stops you from deleting a lock that has already passed to someone else.
- From Redis 8.4, <code>DELEX key IFEQ value</code> does the safe release without a script.

The expiry brings its own problem. A worker can freeze, lose the lock, wake up and carry on as if nothing happened:

![](sd-redis-fencing.svg)

So the thing you are protecting must check the token too, for example <code>UPDATE … WHERE last_token < :token</code>.

<callout icon="🧭" color="blue_bg">
<b>Which lock do you need?</b> To avoid doing the same work twice, a Redis lock is enough. To prevent real damage, such as paying twice, let the database decide with a fencing token, a unique key or a conditional update.
</callout>

### 4) Messages: Pub/Sub or Streams?

| | Pub/Sub | Streams |
| --- | --- | --- |
| Subscriber is offline | Misses the message | Reads it later |
| Stored | No | Yes, until trimmed |
| Several workers share the load | No, everyone gets a copy | Yes, with a consumer group |
| Confirms the work is done | No | Yes, <code>XACK</code> |
| Fits | Live cursors, "something changed" hints | Jobs, order events, audit trails |

```py
import redis
r = redis.Redis(decode_responses=True)

r.xgroup_create("orders", "billing", id="0", mkstream=True)
r.xadd("orders", {"order_id": 1, "total": 499}, maxlen=100_000, approximate=True)
r.xadd("orders", {"order_id": 2, "total": 120}, maxlen=100_000, approximate=True)

# worker-1 reads both, finishes only the first, then crashes
_, messages = r.xreadgroup("billing", "worker-1", {"orders": ">"}, count=10)[0]
r.xack("orders", "billing", messages[0][0])
print(r.xpending("orders", "billing")["pending"])              # 1

# worker-2 takes over what was left unfinished (0 ms here, minutes in real life)
_, claimed, _ = r.xautoclaim("orders", "billing", "worker-2", min_idle_time=0)
print(claimed[0][1])                                           # {'order_id': '2', 'total': '120'}
```

A message can be handled twice, so the worker must be safe to repeat: [Idempotency](/wiki/system-design/idempotency). For long retention, replay or very high volume, use [Kafka](/wiki/system-design/kafka).

---

## When one server is not enough

| Problem | Answer |
| --- | --- |
| The server might die | A replica, with Sentinel to promote it |
| Too many reads | Read from replicas, and accept slightly old data |
| Too much data or too many writes | Redis Cluster |

![](sd-redis-cluster-slots.svg)

- The key space is cut into <b>16,384 slots</b>, and each primary owns some of them.
- A command that touches several keys works only if they share a slot. Curly braces force that, as in <code>cart:{101}</code>.
- Ask the wrong server and it replies <code>MOVED</code> with the right address. Client libraries remember the map.
- Copies are still made after the reply, so a failover can lose recent writes here too.

### One hot key

A cluster spreads keys, not traffic. If everyone wants the same key, one server does all the work.

- <b>Hot reads:</b> keep a copy inside each app server for a second or two, or read from replicas
- <b>Hot counter:</b> split it into <code>views:{1}</code> to <code>views:{16}</code>, add to a random one, and sum them when reading
- <b>Finding it:</b> <code>redis-cli --hotkeys</code> (needs an LFU policy) and <code>redis-cli --bigkeys</code>

---

## Redis, Valkey or Memcached?

| | Choose it when |
| --- | --- |
| Redis | You want the newest features. Version 8 added the open source AGPLv3 licence as an option |
| Valkey | You want a permissive licence. It is the community fork of Redis 7.2 and speaks the same protocol |
| Memcached | You only need simple values, and want one process to use many CPU cores |

---

## Deep dive (interview Q&A)

<toggle>
Why is Redis fast with only one thread doing the work?

There is no disk in the read path, no waiting for locks between threads, and most commands touch very little memory. The network is usually the limit before the CPU is.
</toggle>

<toggle>
What happens when memory is full?

It depends on the policy. The default refuses writes. A cache policy removes keys, chosen from a small random sample rather than a perfect ordering, because tracking exact order would cost memory on every key.
</toggle>

<toggle>
Can Redis be the main database?

Yes, if the data fits in memory and losing about a second is acceptable. Turn on AOF, run a replica, and test a restore. For money, keep the truth in a database that confirms writes on disk.
</toggle>

<toggle>
Lua script or MULTI/EXEC?

<code>MULTI</code> queues commands blindly, so you cannot read a value and then decide. A script can. Neither one undoes earlier writes if a later command fails.
</toggle>

<toggle>
What about Redlock?

It takes the lock on a majority of several independent servers, so one failover cannot give it away twice. A frozen client can still act too late, so for correctness you need the fencing token anyway.
</toggle>

<toggle>
Redis goes down. What does the user see?

Plan it per use. A cache: go to the database, but limit how many requests do so at once. A rate limiter: usually let traffic through. A lock: stop the work.
</toggle>

---

## Interview cheatsheet

- Name the <b>structure</b>, not just the product: "a sorted set in Redis", not "we'll use Redis".
- "Commands run one at a time, so a single command or script is my atomic step."
- "Replication happens after the reply, so I can lose the last writes in a failover."
- "The lock avoids duplicate work. The fencing token protects the data."
- Mention hot keys before the interviewer does.
- See it in use: [Design a Flash Sale](/wiki/system-design/design-a-flash-sale-inventory-system), [Design LeetCode](/wiki/system-design/design-leetcode)

Sources: [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/), [distributed locks](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/), [cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/), [Redis 8 release](https://redis.io/blog/redis-8-ga/)
