---
title: "Data Structures Behind Databases"
slug: "data-structures-behind-databases"
section: "Fundamentals"
group: "Storage"
order: 2033
icon: "🎡"
cover: "https://images.unsplash.com/photo-1620336655055-088d06e36bf0"
coverPosition: "50%"
---

<callout icon="🧭" color="gray_bg">
**Inside nearly every database is one of three ideas: write at the end, keep it sorted, or write first and sort later.**

- Hash index: one key, immediately
- B-tree: a sorted book with a table of contents, the best default
- LSM tree: made for a flood of writes, tidied up in the background
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees), [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs), [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side)

## In plain words

You keep a list of phone numbers on paper.

**Way 1: always write at the end.** Quick to add. To find someone, you read everything.

**Way 2: keep it sorted.** Quick to find. But for each new name you must make room in the middle.

**Way 3:** write new ones on a loose sheet, and once a week copy them into the sorted book.

Nearly every database in the world uses one of these ideas. Way 1 with a card index is the *hash index*, way 2 is the *B-tree*, way 3 is the *LSM tree*. If you know which one is inside, you know beforehand what the database will be good at.

---

## Why it matters: disks like to go straight on

Reading one piece here and one there is slow. Going straight on is quick. With old hard disks a mechanical arm has to jump, about 5 to 10 ms each time. Modern SSDs have no arm and are far better at jumping, but even they prefer large pieces in one go, and they wear out with many tiny changes.

So storage engines are, at heart, tricks to turn a hundred scattered changes into **one long straight write**.

---

## The simplest database

Write everything at the end of a file. Remember in memory where each key stands last:

```python
import io


class TinyStore:
    def __init__(self):
        self.file, self.where = io.BytesIO(), {}      # the log, and key -> position

    def put(self, key, value):
        self.where[key] = self.file.seek(0, 2)         # always at the end
        self.file.write(f"{key},{value}\n".encode())

    def get(self, key):
        self.file.seek(self.where[key])                # jump straight there
        return self.file.readline().decode().strip().split(",", 1)[1]


db = TinyStore()
db.put("mug", 300)
db.put("lamp", 900)
db.put("mug", 280)
print("mug:", db.get("mug"))
print(db.file.getvalue().decode())
```

```txt
mug: 280
mug,300
lamp,900
mug,280
```

This is already a real design: writing is as quick as it can be, and reading needs one jump. You also see its problems at once:

- The file grows forever, and the old `mug,300` is useless. Someone must tidy up (**compaction**)
- After a restart, the memory is empty, and the whole file has to be read once
- Deleting? You can only add a note "lamp is deleted" (a **tombstone**)

Everything that follows is a better answer to these three.

---

## 1) Hash index

A table in memory: key to position, as above.

- **Great for** "give me exactly this key"
- **Useless for** "all names from A to C", because the order is lost
- All keys should fit into memory

Used for caches and simple key-value stores. PostgreSQL also offers it as an index type.

---

## 2) B-tree: the sorted book

![Three steps lead to one page among millions](sd-dbinside-btree.svg)

A large sorted book with a table of contents, which has a table of contents itself. Each page holds **hundreds** of entries. So the tree is very flat: with 300 entries per page, three levels reach 27 million keys, and four levels 8 billion. And the top levels are always in memory, so usually only one or two reads from disk remain.

Why not a normal binary tree? It would have about 25 levels for 27 million keys, and each could be a jump on the disk.

**The lowest pages are linked with each other.** For "all orders from May" you find the first and go straight on. (This form is called a B+ tree, and nearly all databases mean it.)

**Writing** is more work. The new entry must go to its right place, so a page somewhere is changed. If it is full, it is split in two, and the page above gets another entry. For one small change, a whole page of 8 KB is written. That is called **write amplification**.

**Used in** PostgreSQL, MySQL, SQL Server, Oracle, SQLite. **The best default** for ordinary applications.

What does an index bring? PostgreSQL 16, a table with 3 million rows, searching for one:

| | Time |
| --- | --- |
| Without an index | 131 ms (reads everything) |
| With a B-tree index | under 1 ms |

The price in the same test: the index needed 64 MB next to a 335 MB table, and it must be updated with every change.

---

## 3) LSM tree: loose sheets and a sorted book

*Log-structured merge tree.* The third way from the beginning, very systematically:

![Writing only touches memory and the end of a log. Order is made later](sd-dbinside-lsm.svg)

1. **Write** goes into a log (for safety) and into a sorted list **in memory** (*memtable*). Done
2. When the memory list is full, it is written to disk in one go, as a sorted file (*SSTable*) that **never changes again**
3. In the background, several files are joined into one larger file. Only the newest version of each key remains

**Reading:** first in memory, then in the newest file, then in the next... Until it is found. A small helper prevents most useless looks: a [Bloom Filters](/wiki/system-design/bloom-filters) says "surely not in this file".

The core in a few lines:

```python
import bisect


class TinyLSM:
    """Newest data in memory, older data in sorted files that never change."""

    GONE = object()                                   # marks a deleted key

    def __init__(self, limit=3):
        self.limit, self.memory, self.files = limit, {}, []

    def put(self, key, value):
        self.memory[key] = value                      # a real one also writes a log here
        if len(self.memory) >= self.limit:
            self.files.append(sorted(self.memory.items(), key=lambda kv: kv[0]))
            self.memory = {}

    def delete(self, key):
        self.put(key, self.GONE)

    def get(self, key):
        looked = 1
        if key in self.memory:
            value = self.memory[key]
        else:
            value = None
            for file in reversed(self.files):         # newest first
                looked += 1
                i = bisect.bisect_left(file, key, key=lambda kv: kv[0])
                if i < len(file) and file[i][0] == key:
                    value = file[i][1]
                    break
        return (None if value is self.GONE else value), looked

    def compact(self):                                # tidy up: merge all, keep the newest
        merged = {}
        for file in self.files:
            merged.update(file)
        self.files = [sorted(((k, v) for k, v in merged.items() if v is not self.GONE), key=lambda kv: kv[0])]


db = TinyLSM()
for k, v in [("mug", 300), ("lamp", 900), ("book", 250), ("mug", 280), ("pen", 20), ("shoe", 700)]:
    db.put(k, v)
db.delete("lamp")
db.put("cup", 90), db.put("hat", 150)

print("files:", len(db.files), "| mug:", db.get("mug"), "| lamp:", db.get("lamp"), "| book:", db.get("book"))
db.compact()
print("files:", len(db.files), "| mug:", db.get("mug"), "| lamp:", db.get("lamp"), "| book:", db.get("book"))
```

```txt
files: 3 | mug: (280, 3) | lamp: (None, 2) | book: (250, 4)
files: 1 | mug: (280, 2) | lamp: (None, 2) | book: (250, 2)
```

The second number is how many places had to be searched. Before tidying up, `book` needed 4 looks, afterwards 2. And the lamp stays deleted: the note "gone" is newer than the old price.

**Used in** Cassandra, HBase, ScyllaDB, RocksDB, LevelDB.

**The price:** reading is more work, and the tidying needs disk and processor time in the background. If more is written than can be tidied, the number of files grows, and everything gets slow.

---

## Side by side

| | Hash index | B-tree | LSM tree |
| --- | --- | --- | --- |
| Find one | Fastest | Fast | Fast, sometimes several looks |
| From ... to ... | No | **Very good** | Good |
| Write | Fast | Medium | **Very good** |
| Space | Old entries until tidied | Pages often only two thirds full | Dense, but old versions for a while |
| Surprises | Memory full | Page splits | Tidying disturbs reading |
| Fits | Cache, sessions | Shop, bank, nearly all | Messages, sensors, logs |

---

## Hashing on disk

If a hash table lies on disk with a fixed number of boxes, they fill up over the years, and extra boxes are chained behind them. It gets slower. **Extendible hashing** solves it elegantly: use more bits of the hash value when needed, and split **only the full box**.

And the B-tree can be seen as "an index for the index for the index", kept in balance automatically.

---

## What to say in an interview

> "Here a million sensor values are written per second and read by device and time. That calls for an LSM engine such as Cassandra: writing is only appending. I pay with more work for reading, but I read whole time ranges, and they lie next to each other."

---

## Deep dive (interview Q&A)

<toggle>
Is the memory list not lost in a power cut?

No, because every write is also in the log, which lies on disk. After the restart the list is built again from it. Many databases let you choose whether the log is written after every change or every few milliseconds. That is the choice between "slower" and "the last moment may be lost".
</toggle>

<toggle>
Why does deleting not free any space at first?

Because files are not changed. The deletion is a new note. Space is freed only when the files are joined. In Cassandra the notes are even kept for some days, so that a machine that was away cannot bring the deleted entry back.
</toggle>

<toggle>
Why does an index make writing slower?

Because each index is a sorted book of its own. Five indexes mean: one new row, six places to change. So create those that a real question needs, and remove the others.
</toggle>

---

## Interview cheatsheet

- Straight on is quick, jumping is slow
- Hash: one key. B-tree: also from-to, best default. LSM: many writes
- A B-tree is flat: 3 to 4 levels for billions
- LSM: memory, sorted files, tidying up
- Name the price: page writes, or tidying and more looks
- Indexes help reading and cost writing
