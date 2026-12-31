---
title: "Hands-on Lab: Replication & Partitioning"
slug: "hands-on-lab-replication-partitioning"
section: "Fundamentals"
group: "Storage"
order: 2078
icon: "🧪"
cover: "https://images.unsplash.com/photo-1672092590672-3feb81f3123a"
coverPosition: "50%"
---

<callout icon="🧪" color="green_bg">
**Reading about replicas is one thing. Watching one fall behind is another.** This lab runs on your laptop.

- Copy a database to a second server, then see stale data with your own eyes
- Split one big table into parts and watch the database skip most of them
- Break things on purpose, because that is what you will be asked about
</callout>

<table-of-contents />

---

## In plain words

You can read about riding a bicycle for a year and still fall off. This page is the ride.

**Replication** is keeping a full copy of a notebook on a second desk, so that others can read it and nothing is lost if the first desk burns. **Partitioning** is splitting one thick notebook into one per month, so you only open the one you need.

You will build both, then break them. The theory is in [Database Replication](/wiki/system-design/database-replication) and [Database Partitioning](/wiki/system-design/database-partitioning).

---

## What you need

PostgreSQL installed on your computer, nothing else. On a Mac: `brew install postgresql@16`, and make sure its `bin` folder is on your path. Everything stays in one folder, and you can delete that folder at the end.

<callout icon="🧾" color="gray_bg">
The output shown here is from a real run on PostgreSQL 16 on Linux. Your timings will be different.
</callout>

---

## Part 1: build a copy

### Step 1: start the first server

```bash
export LAB=~/pg-lab
initdb -D $LAB/main -U postgres -A trust
cat >> $LAB/main/postgresql.conf <<'EOF'
port = 5501
unix_socket_directories = '/tmp'
EOF
pg_ctl -D $LAB/main -l $LAB/main.log -w start
psql -h /tmp -p 5501 -U postgres -c "
  CREATE TABLE orders (id bigserial PRIMARY KEY, note text, at timestamptz DEFAULT now());"
```

`-A trust` means no password. Fine for a lab on your own laptop, never anywhere else.

### Step 2: make the copy

```bash
pg_basebackup -h /tmp -p 5501 -U postgres -D $LAB/copy -R -X stream
echo "port = 5502" >> $LAB/copy/postgresql.conf
pg_ctl -D $LAB/copy -l $LAB/copy.log -w start
```

One command copies all files. The `-R` adds the setting that says "I am a copy, and this is where I get my changes".

**How does the copy stay up to date?** Before the main server changes any data, it writes the change into a log called the **WAL** (write-ahead log). It needs this anyway, to survive a crash. The copy simply reads the same log and repeats every step.

![Flow diagram: Your write, Main server port 5501, WAL list of every change, Copy port 5502, Reads](diagram:flow-336eb8c438e4.svg)

### Step 3: write here, read there

```bash
psql -h /tmp -p 5501 -U postgres -c "INSERT INTO orders(note) VALUES ('first')"
psql -h /tmp -p 5502 -U postgres -c "SELECT id, note FROM orders"
```

```txt
 id | note
----+-------
  1 | first
```

And a write to the copy is refused:

```txt
ERROR:  cannot execute INSERT in a read-only transaction
```

---

## Part 2: see stale data with your own eyes

On one laptop the copy is only a blink behind. Real copies fall behind when they are busy or far away. We can fake it by telling the copy to wait 5 seconds:

```bash
psql -h /tmp -p 5502 -U postgres -c "ALTER SYSTEM SET recovery_min_apply_delay = '5s'"
psql -h /tmp -p 5502 -U postgres -c "SELECT pg_reload_conf()"

psql -h /tmp -p 5501 -U postgres -c "INSERT INTO orders(note) VALUES ('second')"
psql -h /tmp -p 5502 -U postgres -c "SELECT count(*) FROM orders"     # at once
sleep 6
psql -h /tmp -p 5502 -U postgres -c "SELECT count(*) FROM orders"     # later
```

```txt
replica now: 1
replica after 6 s: 2
```

This is the classic complaint: "I saved my order, and the page says I have none." The save went to the main server, and the page was read from the copy.

**Ways out:** read from the main server for a short time after a user writes, or remember the position of the user's last write and only use a copy that has reached it.

You can see how far behind a copy is, measured in bytes of log:

```sql
SELECT state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS bytes_behind
FROM pg_stat_replication;
```

```txt
   state   | sync_state | bytes_behind
-----------+------------+--------------
 streaming | async      |            0
```

`async` means the main server does **not** wait for the copy. So if it dies now, the last writes may be lost. That is the price of being fast.

---

## Part 3: kill the main server

Turn the delay off, stop the main server as if the power failed, and promote the copy:

```bash
psql -h /tmp -p 5502 -U postgres -c "ALTER SYSTEM RESET recovery_min_apply_delay"
psql -h /tmp -p 5502 -U postgres -c "SELECT pg_reload_conf()"

pg_ctl -D $LAB/main -m immediate stop
psql -h /tmp -p 5502 -U postgres -c "SELECT count(*) FROM orders"      # reading still works
psql -h /tmp -p 5502 -U postgres -c "SELECT pg_promote()"              # you are in charge now
psql -h /tmp -p 5502 -U postgres -c "INSERT INTO orders(note) VALUES ('after failover')"
psql -h /tmp -p 5502 -U postgres -c "SELECT id, note FROM orders ORDER BY id"
```

```txt
 id |      note
----+----------------
  1 | first
  2 | second
 34 | after failover
```

<callout icon="🔎" color="yellow_bg">
<b>Why did the id jump from 2 to 34?</b> Nothing was lost. PostgreSQL reserves 32 numbers at a time in its log, to avoid writing the log for every single number. After a takeover it skips the reserved ones to be safe. So: never build anything that needs ids without gaps.
</callout>

**What you did by hand is the hard part in real life.** Who decides that the main server is really dead, and not just slow? If the old one comes back and still thinks it is in charge, two servers accept writes. This is called *split brain*. Automatic tools use a vote among several machines to decide, see [Consensus](/wiki/system-design/consensus).

---

## Part 4: split one big table

Use the promoted server. The table is split by month:

```sql
CREATE TABLE events (
  id      bigint GENERATED ALWAYS AS IDENTITY,
  user_id int,
  at      date NOT NULL,
  amount  int
) PARTITION BY RANGE (at);

CREATE TABLE events_2026_10 PARTITION OF events FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE events_2026_11 PARTITION OF events FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE events_2026_12 PARTITION OF events FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

INSERT INTO events (user_id, at, amount)
SELECT (random() * 10000)::int, date '2026-10-01' + (i % 92), 1
FROM generate_series(1, 900000) i;
ANALYZE events;
```

You still use one table, `events`. PostgreSQL puts each row in the right part.

### A question that contains the date

```sql
EXPLAIN SELECT count(*) FROM events WHERE at >= '2026-12-01' AND at < '2026-12-08';
```

The plan mentions only **`events_2026_12`**. The other two parts were never opened. This is called **pruning**, and it is the reason to partition.

### A question that does not

```sql
EXPLAIN SELECT count(*) FROM events WHERE user_id = 42;
```

Now the plan lists **all three** parts. PostgreSQL cannot know where user 42 is, so it must look everywhere.

![The split only helps questions that use the column you split by](sd-lab-pruning.svg)

### Deleting a month

| How | Time in my run |
| --- | --- |
| `DELETE FROM events WHERE at < '2026-11-01'` (303,272 rows) | 96 ms, and the space still has to be cleaned up later |
| `DROP TABLE events_2026_10` (300,000 rows) | 4 ms, and the space is free at once |

With a billion rows the first can take hours, and the second still takes moments. It does lock the whole table for that moment, so run it when the table is quiet.

### Break it: insert a date with no home

```sql
INSERT INTO events (user_id, at, amount) VALUES (1, '2027-01-05', 1);
```

```txt
ERROR:  no partition of relation "events" found for row
DETAIL:  Partition key of the failing row contains (at) = (2027-01-05).
```

This happens to real companies at midnight on the first of the month. Create the next parts well in advance, with a scheduled job **and** an alarm that checks it.

---

## Part 5: split by hash

Months are uneven, and all new data lands in the newest one. If you only want to **spread** the rows, use a hash:

```sql
CREATE TABLE users_h (id int, name text) PARTITION BY HASH (id);
CREATE TABLE users_h0 PARTITION OF users_h FOR VALUES WITH (MODULUS 3, REMAINDER 0);
CREATE TABLE users_h1 PARTITION OF users_h FOR VALUES WITH (MODULUS 3, REMAINDER 1);
CREATE TABLE users_h2 PARTITION OF users_h FOR VALUES WITH (MODULUS 3, REMAINDER 2);
INSERT INTO users_h SELECT i, 'u' || i FROM generate_series(1, 30000) i;
SELECT tableoid::regclass AS part, count(*) FROM users_h GROUP BY 1 ORDER BY 1;
```

```txt
   part   | count
----------+-------
 users_h0 |  9937
 users_h1 | 10148
 users_h2 |  9915
```

Almost equal. The cost: "all users from 1 to 100" now touches every part.

**From here to sharding** is one step. Put each part on a **different server** and you have sharding. The gains grow, and so do the problems: joins across servers, transactions across servers, and moving data when you add a server. That last one is solved in [Consistent Hashing](/wiki/system-design/consistent-hashing).

---

## Clean up

```bash
pg_ctl -D $LAB/copy stop
rm -r ~/pg-lab
```

---

## What to try next

1. Make the copy synchronous with `synchronous_standby_names`, stop the copy, and try to write. What happens, and is it what you want?
2. Add an index on `user_id` and run the second question again
3. Add a `DEFAULT` partition and insert the January date. Why is a default partition useful, and why can it become a trap?

<toggle>
Answers

1. The write waits, because the main server promised not to confirm without the copy. You traded availability for safety. That is why people use two copies and wait for either one.
2. Each part gets its own index. PostgreSQL still visits all three, but each visit is now quick.
3. Nothing is refused any more. But rows collect there unnoticed, and before you can add a January partition later, PostgreSQL must check the default one for January rows and refuses if it finds any.
</toggle>

---

## Interview cheatsheet

- "A copy replays the log of the main server, so it can be behind"
- After a write, read your own data from the main server
- `async` can lose the last writes, `sync` can block when the copy is gone
- Partition by the column your questions use, or nothing gets faster
- Dropping a partition is nearly free, deleting rows is not
- Promoting is easy. Being sure the old main server is dead is hard

Sources: [PostgreSQL: warm standby and streaming replication](https://www.postgresql.org/docs/16/warm-standby.html), [PostgreSQL: table partitioning](https://www.postgresql.org/docs/16/ddl-partitioning.html)
