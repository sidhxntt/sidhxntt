---
title: "Backup and Recovery"
slug: "backup-and-recovery"
section: "Databases & SQL"
group: "Database Theory"
order: 4008
icon: "🛟"
cover: "https://images.unsplash.com/photo-1701141311633-855eec1b0bb2"
coverPosition: "50%"
---

<callout icon="🛟" color="red_bg">
<b>Recovery after a crash is done by the log, automatically. Recovery after a mistake is done by you, with a backup. The second only works if you have practised it.</b>

- <b>Crash:</b> redo what was confirmed, undo what was not
- <b>Backup:</b> a full copy plus all changes since then. So you can go back to any minute
- <b>A copy on a second server is no backup.</b> A wrong `DELETE` arrives there within a second too
</callout>


<table-of-contents />

---

## In plain words

You write a novel.

- The computer <b>crashes</b>. The program opens again and offers you the last version. Annoying, but nothing is lost. That is crash recovery.
- You <b>delete chapter 7 by mistake</b> and save. No automatic function helps now, because the computer did exactly what you said. You need yesterday's copy.
- The house <b>burns down</b>. Yesterday's copy was on the desk next to the laptop. Now you need one that was somewhere else.

Three misfortunes, three protections. Whoever has only one of them believes they are safe.

Where the comparison stops: with a novel, "yesterday's version" is fine. With bank accounts you must not lose the last minute either. That is why the full copy is joined by a log of every single change.

---

## What can go wrong?

| Kind | Example | What helps |
|---|---|---|
| <b>Transaction fails, logic</b> | Account overdrawn, rule violated | Roll back (automatic) |
| <b>Transaction fails, system</b> | Deadlock, no memory | Roll back, try again |
| <b>System crash</b> | Power cut, operating system | The log, at the restart (automatic) |
| <b>Disk broken</b> | Bad sectors, total failure | RAID, replica, backup |
| <b>Human error</b> | `DELETE` without `WHERE` | <b>Only a backup</b> |
| <b>Catastrophe</b> | Fire, flood, blackmail software | A backup <b>somewhere else</b> that nobody can overwrite |

---

## Part 1: after a crash

Working memory is quick but forgetful. A database keeps its pages there and writes them to disk later. So at the moment of the crash two things may be wrong:

- Something <b>confirmed</b> is not on the disk yet.
- Something <b>unconfirmed</b> already is.

The solution: write to a <b>log</b> first, then change the data. How this write-ahead log works in detail is described in [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs). Here is what happens with it afterwards.

A log entry looks something like this:

| Entry | Means |
|---|---|
| `T1 START` | Transaction 1 begins |
| `T1 A 100 90` | It changes A from 100 (old) to 90 (new) |
| `T1 COMMIT` | It is confirmed |

- With the <b>new</b> value you can repeat: <b>redo</b>.
- With the <b>old</b> value you can take back: <b>undo</b>.

### Who needs which list?

| The database writes to the data ... | Needs redo? | Needs undo? |
|---|---|---|
| Only after the commit (<b>deferred</b>) | Yes | No |
| At any time (<b>immediate</b>) | Yes | Yes |

Most use the second. PostgreSQL has its own way: it does not overwrite old rows but adds new ones. So it needs no undo. The unconfirmed versions simply stay invisible and are cleared up later.

### Checkpoints

Without a limit the database would have to repeat the log from the very first day. So every few minutes it writes all changed pages to disk and notes it down: a <b>checkpoint</b>. After a crash it begins there.

![Five transactions, one checkpoint, one crash](cs-recovery-timeline.svg)

### Worked example: recovery in a few lines

```py
log = [("START", "T1"), ("SET", "T1", "A", 100, 90), ("COMMIT", "T1"),
       ("START", "T2"), ("SET", "T2", "B", 50, 70),
       ("CHECKPOINT", {"T2"}),                                     # T2 was still running
       ("START", "T3"), ("SET", "T3", "C", 10, 25), ("COMMIT", "T3"),
       ("SET", "T2", "A", 90, 80), ("COMMIT", "T2"),
       ("START", "T4"), ("SET", "T4", "C", 25, 99)]                # crash! T4 was never confirmed

disk = {"A": 90, "B": 70, "C": 99}                                 # what is on the disk by chance: T4 is, T2's A is not
print("after the crash:", disk)

start = max(i for i, e in enumerate(log) if e[0] == "CHECKPOINT")
confirmed = {e[1] for e in log[start:] if e[0] == "COMMIT"}
active = log[start][1] | {e[1] for e in log[start:] if e[0] == "START"}
print("redo:", sorted(confirmed), "| undo:", sorted(active - confirmed))

for e in log[start:]:                                              # 1. forwards: repeat everything
    if e[0] == "SET": disk[e[2]] = e[4]
for e in reversed(log):                                            # 2. backwards: take back what was not confirmed
    if e[0] == "SET" and e[1] in active - confirmed: disk[e[2]] = e[3]
print("after recovery: ", disk)
```

Output:

```text
after the crash: {'A': 90, 'B': 70, 'C': 99}
redo: ['T2', 'T3'] | undo: ['T4']
after recovery:  {'A': 80, 'B': 70, 'C': 25}
```

T1 does not appear in either list: it was finished before the checkpoint. T2 and T3 are repeated, T4 is taken back. The well-known method ARIES does it in the same order: look, repeat, take back.

And if it crashes again <b>during</b> recovery? No problem. Setting a value to 25 twice still gives 25.

---

## Part 2: backups

### Kinds

| | Full | Incremental | Differential |
|---|---|---|---|
| Contains | Everything | Changes since the <b>last backup of any kind</b> | Changes since the last <b>full</b> backup |
| Space | A lot | Little | Medium, growing |
| To restore you need | One file | The full one + <b>every</b> one since | The full one + the latest |
| Risk | | One broken link and everything after it is lost | |

And a second distinction:

| | <b>Logical</b> (dump) | <b>Physical</b> |
|---|---|---|
| What | SQL commands that create everything again | The files themselves |
| PostgreSQL | `pg_dump` | `pg_basebackup` |
| Good for | Small databases, single tables, change of version | Large databases, going back to any minute |
| Restoring | Slow: all indexes are built anew | Quick |

<b>Offline</b> (cold) means the database is stopped for it. <b>Online</b> (hot) means it carries on running. Today nearly everything is online.

### Back to any minute

A full copy at night, plus every piece of the log: with this you can restore <b>any</b> moment in between. This is called <b>point-in-time recovery</b> (PITR).

![Full copy plus log, up to just before the mistake](cs-pitr-line.svg)

Here it is for real. The script creates a small database, copies it, continues working, deletes the table by mistake and brings it back:

```bash
cat > /tmp/pitr_demo.sh <<'END'
export PATH=/usr/lib/postgresql/16/bin:$PATH
W=$(mktemp -d); cd $W; mkdir archive
initdb -D shop -A trust > /dev/null
cat >> shop/postgresql.conf <<CONF
listen_addresses = ''
unix_socket_directories = '$W'
archive_mode = on
archive_command = 'test ! -f $W/archive/%f && cp %p $W/archive/%f'
CONF
pg_ctl -D shop -w -l log1 start > /dev/null
sql() { psql -h $W -d postgres -Atc "$1"; }

sql "CREATE TABLE orders (id int, item text); INSERT INTO orders VALUES (1, 'tea')" > /dev/null
pg_basebackup -h $W -D night_copy                                         # 1. the nightly full copy
sql "INSERT INTO orders VALUES (2, 'coffee'), (3, 'cake')" > /dev/null    # 2. the day's work
sql "SELECT pg_create_restore_point('before_the_mistake')" > /dev/null
sql "DROP TABLE orders" > /dev/null                                       # 3. the mistake
sql "SELECT pg_switch_wal()" > /dev/null
echo "after the mistake: $(sql 'SELECT count(*) FROM orders' 2>&1 | head -1)"
pg_ctl -D shop -w stop > /dev/null

cat >> night_copy/postgresql.conf <<CONF
restore_command = 'cp $W/archive/%f %p'
recovery_target_name = 'before_the_mistake'
recovery_target_action = 'promote'
CONF
touch night_copy/recovery.signal                                          # 4. start the copy in recovery mode
pg_ctl -D night_copy -w -l log2 start > /dev/null; sleep 1
echo "after the recovery:"; sql "SELECT * FROM orders ORDER BY id"
pg_ctl -D night_copy -w stop > /dev/null; rm -rf $W
END
chmod 644 /tmp/pitr_demo.sh; su postgres -c "cd /tmp && bash /tmp/pitr_demo.sh"
```

Output:

```text
after the mistake: ERROR:  relation "orders" does not exist
after the recovery:
1|tea
2|coffee
3|cake
```

Coffee and cake are back, although they were <b>not</b> in the nightly copy. They came from the log. In real life you would give a time instead of a name: `recovery_target_time`.

---

## How much may be lost? How long may it take?

- <b>RPO</b> (recovery point objective): how much data may be lost, measured in time. "At most 5 minutes."
- <b>RTO</b> (recovery time objective): how long until it runs again. "At most 1 hour."

Beginners forget to calculate the second one:

```py
for size_gb, mb_per_s in ((50, 200), (2_000, 200), (2_000, 1_000)):
    print(f"{size_gb:>5} GB at {mb_per_s:>5} MB/s: {size_gb * 1000 / mb_per_s / 60:>4.0f} minutes, only for copying")
```

Output:

```text
   50 GB at   200 MB/s:    4 minutes, only for copying
 2000 GB at   200 MB/s:  167 minutes, only for copying
 2000 GB at  1000 MB/s:   33 minutes, only for copying
```

If you have promised one hour, but copying alone takes almost three, the promise is worthless.

### The 3-2-1 rule

- <b>3</b> copies of the data
- on <b>2</b> different kinds of storage or systems
- <b>1</b> of them somewhere else

Today people often add: one that <b>cannot be changed</b> (against blackmail software), and <b>zero</b> errors when testing.

Magnetic tapes are by no means extinct, by the way. They are cheap, last for decades, and what lies in a cupboard cannot be encrypted from outside.

---

## The most important step

<b>A backup that has never been restored is a hope, not a backup.</b> Restore it regularly, automatically, on a different computer. Then check: is the number of rows right? Is the newest entry new enough?

Known surprises: the backup job has been failing for months and nobody read the e-mail. The files are there, but the key is missing. The backup lacks the users and permissions.

---

## Common mistakes

- <b>Taking replication for backup.</b> It also copies the mistake: [Database Replication](/wiki/system-design/database-replication).
- <b>Taking RAID for backup.</b> The same: [Disks, SSDs and RAID](/wiki/computer-science/disks-ssds-and-raid).
- <b>Backup on the same machine</b> or with the same login.
- <b>Copying the files of a running database</b> with an ordinary copy command. The copy is torn.
- <b>Only keeping yesterday's copy.</b> Some mistakes are noticed after three weeks.
- <b>Not knowing the time it takes.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between redo and undo?

Redo repeats changes of confirmed transactions that may be missing on disk. Undo takes back changes of unconfirmed ones that may already be there.
</toggle>

<toggle>
What is a checkpoint for?

It limits the part of the log that must be processed after a crash.
</toggle>

<toggle>
Why is a replica no backup?

Because every change is copied immediately, including wrong deletions.
</toggle>

<toggle>
What is the difference between incremental and differential?

Incremental: since the last backup of any kind. Differential: since the last full one. The first saves space, the second makes restoring simpler.
</toggle>

<toggle>
How does point-in-time recovery work?

You restore a full copy and then replay the archived log up to the time wanted.
</toggle>

<toggle>
What are RPO and RTO?

RPO is the maximum tolerated loss of data in time, RTO the maximum tolerated downtime.
</toggle>

---

## Interview cheatsheet

- Crash: log. Mistake: backup. Fire: backup elsewhere.
- Redo confirmed, undo unconfirmed.
- Full copy + log = any minute.
- RPO: loss. RTO: time.
- 3-2-1, and test the restore.

## Where this leads

- [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs): the log in detail
- [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery): surviving when a whole region fails
- [Database Replication](/wiki/system-design/database-replication): against failures, not against mistakes
- [Backfills in Practice](/wiki/system-design/backfills-in-practice): repairing wrong data afterwards

Sources: [PostgreSQL on continuous archiving and point-in-time recovery](https://www.postgresql.org/docs/current/continuous-archiving.html). The recovery was run with PostgreSQL 16.
