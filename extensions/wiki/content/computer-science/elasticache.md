---
title: "ElastiCache"
slug: "elasticache"
section: "Cloud & DevOps"
group: "AWS"
order: 6016
icon: "🧊"
cover: "https://images.unsplash.com/photo-1751759195549-453a9103e383"
coverPosition: "50%"
---

<callout icon="🧊" color="blue_bg">
<b>ElastiCache is a Redis or Valkey that somebody else looks after. A notepad next to the database: what is asked for all the time is on it, and does not have to be looked up again.</b>

- Three engines: <b>Valkey</b> (take this one), <b>Redis OSS</b>, <b>Memcached</b> (only for the very simplest cases)
- <b>Replicas</b> against failure and for more reading. <b>Shards</b> for more data and more writing
- It replaces no database. If it is empty, everything must still work, only slower
</callout>


<table-of-contents />

---

## In plain words

In a <b>chemist's shop</b> the most frequently asked-for things lie <b>on the counter</b>: headache tablets, cough syrup. For everything else the chemist goes into the store room.

- The counter is small and quick. The store room is large and slow.
- If something changes in the store room (a new price), somebody has to change it on the counter too. Otherwise the wrong price is there.
- If the counter is cleared at night, nobody loses anything. The first customers in the morning just wait a little longer.

Where the comparison stops: the counter in the shop has one square metre. Here you can add as many counters as you like, and distribute the goods over them.

How the thing itself works, with its lists, sets and counters: [Redis](/wiki/system-design/redis). When and how to use a cache at all: [Caching Fundamentals](/wiki/system-design/caching-fundamentals). This page is about what AWS makes of it.

---

## Which engine?

| | Valkey | Redis OSS | Memcached |
| --- | --- | --- | --- |
| What | The free successor of Redis, since 2024 | The older one, up to version 7.1 | Simple key → value |
| Data types | Lists, sets, sorted sets, streams, JSON, vector search | Almost the same | Only text and bytes |
| Copies, automatic takeover | Yes | Yes | <b>No</b> |
| Backups | Yes | Yes | Only in the serverless variant |
| Price | Lowest | Higher | Like Redis |

Why there are two: in 2024 Redis changed its licence. A group including AWS and Google continued the last free version under the name <b>Valkey</b>. Your program notices almost nothing, commands and libraries are the same.

---

## Serverless or your own nodes?

- <b>Serverless:</b> just create it. Grows by itself, you pay for gigabytes and requests. Good for getting started and for irregular load.
- <b>Nodes:</b> you choose size and number. Cheaper with even load, and you have to plan.

How big does it have to be?

```py
def size_gb(count, value_bytes, key_bytes=40, extra=60): return count * (value_bytes + key_bytes + extra) / 1024**3
need = size_gb(5_000_000, 800); print(f"5 million products of 800 bytes: {need:.1f} GB"); print(f"with 25% kept free for background work and 30% growth: {need / .75 * 1.3:.1f} GB")
print(f"only the 20% that are in demand: {need * .2 / .75 * 1.3:.1f} GB")
```

Output:

```text
5 million products of 800 bytes: 4.2 GB
with 25% kept free for background work and 30% growth: 7.3 GB
only the 20% that are in demand: 1.5 GB
```

(The 60 bytes of management per entry are a rough guess.) The last line is the point of a cache: you do <b>not</b> need everything in it.

---

## Replicas and shards

![Replicas copy, shards divide](cs-elasticache-shards.svg)

- <b>Without cluster mode:</b> one shard, up to 5 replicas. One writes, all can read. All the data must fit into one computer.
- <b>With cluster mode:</b> the data are divided over several shards, up to 500 of them.

Which key belongs where is decided by a fixed calculation. There are always <b>16,384 slots</b>, which are distributed over the shards. This is the real formula:

```py
def crc16(data):
    crc = 0
    for byte in data:
        crc ^= byte << 8
        for _ in range(8): crc = (crc << 1) ^ 0x1021 if crc & 0x8000 else crc << 1
        crc &= 0xFFFF
    return crc
def slot(key):
    if "{" in key and "}" in key[key.index("{"):]: key = key[key.index("{") + 1:key.index("}")] or key       # only the part in {} counts
    return crc16(key.encode()) % 16384
for k in ("user:1", "user:3", "user:4", "basket:0", "{user:1}:basket", "{user:1}:orders"): s = slot(k); print(f"{k:<17} slot {s:>6} -> shard {s * 3 // 16384 + 1} of 3")
```

Output:

```text
user:1            slot  10778 -> shard 2 of 3
user:3            slot   2648 -> shard 1 of 3
user:4            slot  15039 -> shard 3 of 3
basket:0          slot   2664 -> shard 1 of 3
{user:1}:basket   slot  10778 -> shard 2 of 3
{user:1}:orders   slot  10778 -> shard 2 of 3
```

The curly brackets are a <b>hash tag</b>: they ensure that things that belong together land on the same shard. You need this for commands that touch several keys at once. Otherwise you get the error <code>CROSSSLOT</code>.

### When one fails

With <b>Multi-AZ</b> the replicas lie in other zones, and one takes over automatically. What was not yet copied is lost, because copying runs slightly behind. (Many texts say that "Redis Sentinel" does this. In ElastiCache it is AWS's own mechanism.)

---

## Can data get lost?

By default: <b>yes</b>, and that is all right for a cache. If it must not happen, there are:

- <b>Snapshots</b> to S3, for example every night.
- <b>Durable mode</b> (new): writes to a log across several zones. Either you wait a few milliseconds for it, then nothing gets lost, or not, then very little.
- <b>MemoryDB:</b> the sister service that was built as a real database in memory.

---

## What is it used for?

| Use | How | Typical TTL |
| --- | --- | --- |
| Results of slow queries | Look in the cache first, then in the database | Minutes |
| <b>Sessions</b> | One key per visitor. Thus the servers stay interchangeable: [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful) | 30 minutes, extended with each click |
| <b>Leaderboard</b> | Sorted set | None |
| Limiting requests | Counter with an expiry | 1 minute |
| Announcing (Pub/Sub) | Send to all who are listening right now. Whoever is not there <b>misses it</b> | None |

What the first line brings can be calculated. The most surprising thing about it is how much the <b>last few per cent</b> matter:

```py
db, cache, rps = 20, 1, 2000
print("hit rate | average wait | queries on the database"); 
for h in (0, .5, .8, .9, .95, .99): print(f"{h:>7.0%}  | {cache + (1 - h) * db:>8.1f} ms  | {rps * (1 - h):>7.0f} per second")
```

Output:

```text
hit rate | average wait | queries on the database
     0%  |     21.0 ms  |    2000 per second
    50%  |     11.0 ms  |    1000 per second
    80%  |      5.0 ms  |     400 per second
    90%  |      3.0 ms  |     200 per second
    95%  |      2.0 ms  |     100 per second
    99%  |      1.2 ms  |      20 per second
```

From 90% to 99% the database gets <b>ten times</b> less to do. And the other way round: if the cache fails, the 2,000 suddenly come all at once. The database must be able to survive that, or you have to slow them down.

---

## Setting it up

```py
import boto3
from moto import mock_aws
with mock_aws():
    ec = boto3.client("elasticache")
    ec.create_replication_group(ReplicationGroupId="shop", ReplicationGroupDescription="products and sessions", Engine="valkey", CacheNodeType="cache.t4g.small",
                                NumNodeGroups=2, ReplicasPerNodeGroup=1, AutomaticFailoverEnabled=True, MultiAZEnabled=True, TransitEncryptionEnabled=True, AtRestEncryptionEnabled=True)
    g = ec.describe_replication_groups(ReplicationGroupId="shop")["ReplicationGroups"][0]
    print(g["ReplicationGroupId"], "| Multi-AZ:", g["MultiAZ"], "| failover:", g["AutomaticFailover"], "| encrypted on the way:", g["TransitEncryptionEnabled"]); print("shards:", len(g["NodeGroups"]), "| computers to pay for:", 2 * (1 + 1))
```

Output:

```text
shop | Multi-AZ: enabled | failover: enabled | encrypted on the way: True
shards: 2 | computers to pay for: 4
```

It lies in the <b>private</b> part of your network and has no public address. "I can not reach it from my laptop" is therefore not a fault: [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network).

### What to watch

- <b>Evictions:</b> it throws out entries because it is full. A few are normal, many mean: too small.
- <b>Hit rate.</b> If it falls, something about the keys or expiry times has changed.
- <b>EngineCPUUtilization</b>, not the CPU of the whole computer. Commands run mainly in <b>one</b> thread, so with 4 processors the total shows only 25% when it is already full.
- <b>Connections.</b> If they rise and rise, somebody is not giving them back.

Set alarms on them: [CloudWatch](/wiki/computer-science/cloudwatch).

---

## Common mistakes

- <b>Entries without an expiry.</b>
- <b>Using it as the only place</b> for something important, in the default setting.
- <b><code>KEYS *</code> in production.</b> Stops everything until it has gone through all of them. Use <code>SCAN</code>.
- <b>One giant key</b>, on which everybody hangs. Shards do not help against that.
- <b>A new connection per request</b> instead of a pool.
- <b>A cache instead of an index.</b> First make the query fast: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).

---

## Deep dive (interview Q&A)

<toggle>
What is ElastiCache?

A managed in-memory store with the engines Valkey, Redis OSS and Memcached.
</toggle>

<toggle>
Redis or Memcached?

Redis or Valkey with data types, copies, failover and backups. Memcached only for simple values that may disappear, with several threads per computer.
</toggle>

<toggle>
What is the difference between a shard and a replica?

A shard holds a part of the data. A replica holds a copy of a shard.
</toggle>

<toggle>
How is the shard for a key found?

CRC16 of the key modulo 16,384 gives the slot, and each slot belongs to one shard.
</toggle>

<toggle>
What is a hash tag?

The part in curly brackets. Only it is used for the calculation, so related keys land in the same slot.
</toggle>

<toggle>
What happens on a failover?

A replica becomes the primary, the address stays the same. Writes that were not yet copied can be lost.
</toggle>

<toggle>
How do you recognise that the cache is too small?

By rising evictions and a falling hit rate.
</toggle>

---

## Interview cheatsheet

- Valkey first.
- Replica = copy, shard = part.
- 16,384 slots, {} keeps together.
- Default: may lose data. MemoryDB or durable mode if not.
- Watch: evictions, hit rate, engine CPU.

## Where this leads

- [Redis](/wiki/system-design/redis): data types and commands
- [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing): when the counter has the wrong price
- [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases): the store room behind it
- [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality): why memory is so much faster

Sources: [AWS, replication and shards](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Replication.html), [ElastiCache FAQs](https://aws.amazon.com/elasticache/faqs/), [Valkey and serverless](https://aws.amazon.com/blogs/database/amazon-elasticache-serverless-turns-three/). The set-up example ran against the simulator moto, not against AWS.
