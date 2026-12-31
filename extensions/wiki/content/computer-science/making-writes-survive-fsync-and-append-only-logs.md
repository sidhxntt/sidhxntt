---
title: "Making Writes Survive: fsync and Append-Only Logs"
slug: "making-writes-survive-fsync-and-append-only-logs"
section: "Computer Systems"
group: "Operating Systems"
order: 1020
icon: "🪵"
cover: "https://images.unsplash.com/photo-1571330735066-03aaa9429d89"
coverPosition: "50%"
---

<callout icon="🪵" color="orange_bg">
<b>When your program says "saved", the data is usually still in memory. It is safe only after the disk confirms it.</b>

- `write` hands the data to the operating system. `fsync` waits until it is really on the disk
- `fsync` is slow, so systems group many writes into one, or write to a simple <b>append-only log</b> first
- Almost every database rests on one rule: <b>write it to the log before you change anything else</b>
</callout>


<table-of-contents />

---

## In plain words

You drop a letter into the post box. It feels sent. But until the van has collected it, a fire in that box would destroy it. If the letter really matters, you go to the counter and wait for a receipt.

`write` is the post box. `fsync` is the counter with the receipt.

And here is what a shopkeeper does. During the day she does not rearrange the big ledger after every sale. She notes each sale at the bottom of a pad: quick, in order, never changing old lines. In the evening she updates the ledger from the pad. If she is interrupted, the pad tells her exactly what happened.

That pad is an <b>append-only log</b>.

Where the comparison stops: a shopkeeper loses minutes when interrupted. A computer can lose power between any two bytes, so the pad has to notice a half-written line.

---

## The stops between your program and the disk

![How far has your data really got?](cs-write-path.svg)

| It has reached | Survives a crash of your program? | Survives a power cut? |
| --- | --- | --- |
| Your program's own buffer | No | No |
| The page cache (after `write`) | Yes | No |
| The disk (after `fsync`) | Yes | Yes, if the disk tells the truth |

The <b>page cache</b> is spare memory in which the operating system keeps file contents. It makes reading and writing feel quick, and it writes changes to disk a little later, typically within about 30 seconds on Linux.

Some cheap drives confirm a write that is still in their own small memory. Server drives have a capacitor to finish the job when the power fails.

### Worked example: the price of certainty

```py
import os, time

def save(n, sync_each):
    fd = os.open("data.log", os.O_WRONLY | os.O_CREAT | os.O_TRUNC)
    t = time.perf_counter()
    for i in range(n):
        os.write(fd, b"order placed\n")
        if sync_each: os.fsync(fd)
    if not sync_each: os.fsync(fd)                # one receipt for all of them
    os.close(fd)
    return time.perf_counter() - t

each, group = save(500, True), save(500, False)
print(f"fsync after every write: {each * 1000:7.1f} ms")
print(f"one fsync for all 500:   {group * 1000:7.1f} ms")
```

Output:

```text
fsync after every write:    15.9 ms
one fsync for all 500:       0.3 ms
```

This was a quick virtual disk, and the gap is already dozens of times. On an ordinary hard disk one `fsync` can cost around 10 ms, so 500 of them would take about five seconds.

Doing one `fsync` for a batch of waiting requests is called <b>group commit</b>. Every request still gets a real receipt, they just share it.

---

## Saving a file without ever breaking it

Overwriting a file in place is dangerous: a crash halfway leaves half old, half new. The safe recipe:

1. Write the new content to a temporary file in the same folder.
2. `fsync` that file.
3. Rename it over the old one. A rename within one file system happens completely or not at all.
4. `fsync` the folder, because the new name is stored there.

```py
import os
def save_safely(path, data):
    tmp = path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data); f.flush(); os.fsync(f.fileno())
    os.replace(tmp, path)                          # the atomic step
    d = os.open(os.path.dirname(os.path.abspath(path)), os.O_RDONLY)
    os.fsync(d); os.close(d)

save_safely("settings.json", b'{"theme": "dark"}')
save_safely("settings.json", b'{"theme": "light"}')
print(open("settings.json").read(), [n for n in os.listdir(".") if "settings" in n])
```

Output:

```text
{"theme": "light"} ['settings.json']
```

At every moment the file holds either the complete old version or the complete new one.

---

## The append-only log

The rule is simple: only add at the end, never change what is there. That gives you a lot for free:

- <b>Speed.</b> Adding at the end is sequential, the cheapest thing a disk can do: [Disks, SSDs and RAID](/wiki/computer-science/disks-ssds-and-raid).
- <b>Easy recovery.</b> A crash can only damage the last line.
- <b>History.</b> The log says not only what the state is but how it came about.
- <b>Order.</b> Everyone who reads the log sees the same events in the same order.

### Worked example: a tiny database that survives a crash

It keeps values in memory for quick reads and every change in a log. Each line carries a checksum, so a half-written line can be recognised.

```py
import os, json, zlib

class TinyDB:
    def __init__(self, path):
        self.path, self.data = path, {}
        if os.path.exists(path): self._recover()
        self.f = open(path, "ab")
    def _recover(self):
        good = 0
        for line in open(self.path, "rb"):
            crc, _, body = line.rstrip(b"\n").partition(b" ")
            if not line.endswith(b"\n") or crc != b"%08x" % zlib.crc32(body): break
            rec = json.loads(body); self.data[rec["k"]] = rec["v"]; good += len(line)
        lost = os.path.getsize(self.path) - good
        if lost: os.truncate(self.path, good); print(f"recovery: dropped {lost} damaged bytes at the end")
    def set(self, k, v):
        body = json.dumps({"k": k, "v": v}).encode()
        self.f.write(b"%08x %s\n" % (zlib.crc32(body), body)); self.f.flush()
        os.fsync(self.f.fileno())                 # log first...
        self.data[k] = v                          # ...then change the state

db = TinyDB("tiny.log"); db.set("asha", 100); db.set("ben", 50); db.set("asha", 70)

with open("tiny.log", "ab") as f: f.write(b'1a2b3c4d {"k": "ben", "v')     # power cut in the middle of a write

print(TinyDB("tiny.log").data)
```

Output:

```text
recovery: dropped 24 damaged bytes at the end
{'asha': 70, 'ben': 50}
```

Every confirmed write is back. The half-written one, which nobody was told had succeeded, is gone. That is precisely what a user should expect.

### Keeping the log short

A log grows for ever, and replaying a year of it takes a long time. Two cures:

- <b>Checkpoint:</b> save the current state now and then, and replay only what came after it.
- <b>Compaction:</b> rewrite the log and keep only the newest entry for each key.

---

## Write-ahead logging, in one picture

![Flow diagram: Log (sequential, Table files (random](diagram:flow-8c6c4eeaecf0.svg)

This rule, <b>write-ahead logging</b> (WAL), lets a database answer quickly and still keep its promise. The confirmation needs one small sequential write. The slow, scattered changes to the table files can wait.

---

## Common mistakes

- <b>Thinking `close()` means "on disk".</b> It does not force anything to disk.
- <b>Ignoring the result of `fsync`.</b> If it fails, the data may be gone even though the next call succeeds. Treat it as a real failure.
- <b>Calling `fsync` after every tiny step.</b> Group them.
- <b>Confusing durable with backed up.</b> `fsync` protects you from a power cut, not from a dead disk or a wrong `DELETE`.

---

## Deep dive (interview Q&A)

<toggle>
What does "durable" mean?

Once the system has said "done", the change survives a crash and a power cut.
</toggle>

<toggle>
Why is a log quicker than updating the table directly?

Appending is one sequential write. Updating a table touches several blocks in different places. The log makes the promise, the table catches up later.
</toggle>

<toggle>
What happens if the power fails while the log itself is being written?

The last record is incomplete. Its checksum does not match, so recovery ignores it. That is fine, because it was never confirmed.
</toggle>

<toggle>
When may you skip fsync?

When losing the last seconds is acceptable: metrics, caches, data you can fetch again, or when other machines already hold a copy.
</toggle>

---

## Interview cheatsheet

- `write` = handed over. `fsync` = receipt.
- Log first, change later. That is write-ahead logging.
- Append-only: fast, ordered, easy to repair.
- Safe save: temporary file, fsync, rename, fsync the folder.
- Group commit: many writers, one fsync.

## Where this leads

- [Database Transactions](/wiki/system-design/database-transactions): durability is the D in ACID
- [Kafka](/wiki/system-design/kafka): a whole product built on the append-only log
- [Change Data Capture](/wiki/system-design/change-data-capture): reading a database's log to feed other systems

Sources: [fsync manual](https://man7.org/linux/man-pages/man2/fsync.2.html), [ext4 journal](https://docs.kernel.org/filesystems/ext4/journal.html). The programs were run on Linux. The crash was imitated by writing half a line.
