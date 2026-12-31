---
title: "Design Distributed Message Queue"
slug: "design-distributed-message-queue"
section: "Real Use Cases"
group: ""
order: 4012
icon: "🎨"
cover: "https://images.unsplash.com/photo-1635776062360-af423602aff3"
coverPosition: "50%"
---

<callout icon="📓" color="blue_bg">
**A diary that lies open to all: you only write at the end, and every reader has a bookmark.** Here we build Kafka from the inside.

- Fast, because it only ever writes straight on
- Safe, because several machines keep the same pages
- Readers only see what lies on all copies in step
</callout>

<table-of-contents />

---

## In plain words

Imagine a **diary that lies open to all**. Whoever has something to say writes it at the end. Nothing is erased. Whoever wants to read puts in **his own bookmark** and reads at his own pace. If a new reader comes, he can start at page 1.

That is how Kafka works, and in this task we build it ourselves. How you **use** such a queue is explained in [Kafka](/wiki/system-design/kafka) and [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based). Here we look **inside**: how do you write half a million entries a second, how do you make sure that nothing is lost if a machine burns, and who notices that it is burning?

---

## What we are building

<columns>
<column>
### It must

1. Topics, divided into partitions
2. Append messages
3. Reader groups, each with its own place
4. Keep everything for 7 days
</column>
<column>
### And it should be

- **500,000 messages a second,** 1 KB each
- **Confirmed means safe,** even if a machine dies
- **In order** within a partition
- Under 100 ms from writing to reading
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> several continents, moving old data to object storage, rights.
</callout>

---

## Rough numbers

- 500,000 x 1 KB = **500 MB a second** coming in
- Each written three times: 1.5 GB a second on disks
- 7 days: 300 TB, times 3 = 900 TB
- With 10 TB per machine: **90 machines**. For the speed alone, 15 would be enough. So the **storage time** decides on the size

---

## Why this is so fast

No tree, no index per message, no changing. Only **appending**. Disks love that: even an ordinary one can write hundreds of MB a second if it does not have to jump.

Three more tricks:

1. **In groups.** 100 messages in one packet save 99 trips. The writer waits 5 to 10 ms for this
2. **No cache of our own.** The operating system keeps what was last written in memory anyway. Readers who are up to date never touch the disk
3. **Passing on without looking.** The bytes go directly from the file to the network (`sendfile`), and the machine does not even unpack them

---

## The log on the disk

A partition is a folder with **segments**, files of about 1 GB. The name is the number of the first message in it:

```txt
orders-3/
  00000000000000000000.log    00000000000000000000.index
  00000000000004812000.log    00000000000004812000.index
  00000000000009633500.log    <- only this one is written to
```

**"Give me message 5,000,000":** which file? By the names, the second. Where in it? A small index knows the place of every hundredth or so. From there read a few further.

**Deleting after 7 days:** remove the oldest file. No searching, no gaps.

```python
import bisect
import os
import struct
import tempfile


class Log:
    """One partition: append at the end, find by number, delete whole old files."""

    def __init__(self, folder, segment_bytes=4000, index_every=10):
        self.folder, self.max, self.every = folder, segment_bytes, index_every
        self.starts, self.index, self.next = [], {}, 0
        self._new()

    def _path(self, start):
        return os.path.join(self.folder, f"{start:020d}.log")

    def _new(self):
        self.starts.append(self.next)
        self.index[self.next] = []                                       # (message number, place in the file)
        self.out = open(self._path(self.next), "ab")

    def append(self, message):
        if self.out.tell() >= self.max:
            self.out.close()
            self._new()
        if (self.next - self.starts[-1]) % self.every == 0:
            self.index[self.starts[-1]].append((self.next, self.out.tell()))
        self.out.write(struct.pack(">I", len(message)) + message)
        self.next += 1
        return self.next - 1

    def read(self, number, count):
        self.out.flush()
        start = self.starts[bisect.bisect_right(self.starts, number) - 1]    # which file
        marks = self.index[start]
        at, place = marks[bisect.bisect_right(marks, (number, 1 << 62)) - 1]  # nearest mark before it
        result, self.skipped = [], number - at
        with open(self._path(start), "rb") as f:
            f.seek(place)
            while len(result) < count and (head := f.read(4)):
                body = f.read(struct.unpack(">I", head)[0])
                if at >= number:
                    result.append((at, body.decode()))
                at += 1
        return result                                                        # at most to the end of this file

    def drop_oldest(self):
        os.remove(self._path(self.starts[0]))
        del self.index[self.starts.pop(0)]


with tempfile.TemporaryDirectory() as folder:
    log = Log(folder)
    for i in range(1000):
        log.append(f"order {i}".encode())
    print("files:", len(os.listdir(folder)), "| first:", sorted(os.listdir(folder))[0])
    print("from 777:", log.read(777, 3), "| skipped", log.skipped)
    log.drop_oldest()
    print("after deleting, oldest message:", log.starts[0], "| from 777 still:", log.read(777, 1))
```

```txt
files: 4 | first: 00000000000000000000.log
from 777: [(777, 'order 777'), (778, 'order 778'), (779, 'order 779')] | skipped 2
after deleting, oldest message: 317 | from 777 still: [(777, 'order 777')]
```

---

## Dividing: partitions

One file on one machine has a limit. So a topic is cut into, say, 100 partitions, spread over the machines.

- **Which one?** Hash of the key. Everything about order 4711 lands in the same one and therefore stays in order
- **Order over everything** does not exist. Whoever really needs it takes one partition, and lives with its limit

---

## Not losing anything: copies

![Only what lies on all the copies in step may be read](sd-msgqueue-replica.svg)

Every partition has a **leader** and two **followers** on other machines. All writing goes to the leader. The followers fetch from it all the time, exactly like normal readers.

**When is a message "confirmed"?**

| Setting | Waits for | Risk |
| --- | --- | --- |
| `acks=0` | Nothing | Can get lost at any time |
| `acks=1` | Leader | Lost if it dies at once |
| `acks=all` | All followers that are **in step** | Safe, 1 to 5 ms more |

**In step** (*in-sync replicas*, ISR): whoever hangs behind for more than some seconds is removed from the list, so that one slow machine does not hold up everything. But at least two must be in it (`min.insync.replicas=2`), otherwise the partition accepts nothing more. *Better no writing than false safety.*

**The high-water mark:** readers only see what lies on all in-step copies. Otherwise somebody could read message 105, then the leader dies, the new one never had it, and 105 suddenly means something else.

(You may be surprised: it is **not** forced onto the disk with each message. Three machines in three buildings are considered safer than one disk.)

---

## A machine dies

1. The **controller** (a small group that agrees by majority, [Consensus](/wiki/system-design/consensus)) no longer receives signs of life
2. It appoints a new leader from the **in-step** copies for every partition that was led there
3. It increases a round number, the *epoch*. If the old one comes back and still thinks it is the leader, it is refused by its old number
4. The old one cuts off its log at the point where it differs, and fetches the rest

Writers get an error, ask for the new list, and continue. Takes a few seconds.

---

## Reading: groups and bookmarks

- Each group ("invoices", "statistics") reads **everything**, independently of the others
- Within a group, each partition belongs to **one** member. 100 partitions: at most 100 can work at the same time
- **The bookmark** (*offset*) is stored in the queue itself, as a message in a special topic

If a member dies, its partitions are distributed to the others (*rebalance*). They continue from the last bookmark. What had been done since then is done **a second time**. So: at least once, and the reader must cope with doubles.

**Fetch instead of push:** readers fetch as much as they can manage. A slow one harms nobody and just falls behind. That is the reason for this direction.

---

## Exactly once?

- **Writing twice** (because the answer got lost): each writer numbers its messages, and the leader throws away doubles
- **Read, calculate, write back into the queue:** result and bookmark in one transaction. Then it is really exactly once
- **As soon as something outside is involved** (email, bank): only with a number against doubles at the receiver

---

## Keeping only the latest

For some topics you do not want 7 days, but **the latest state per key**: "address of customer 42". Then a cleaner removes older entries with the same key (*compaction*). In this way a new reader can load the complete state from the queue.

---

## Deep dive (interview Q&A)

<toggle>
One partition is overloaded because half of all messages have the same key.

First: does it have to stay in order? If not, add a random part to the key. If so, it is one customer, and then he gets his own topic with more power, or his work is divided more finely, for example by order instead of by customer.
</toggle>

<toggle>
Can you increase the number of partitions later?

Yes, but then hash modulo gives a different one, and the order for a key is disturbed at the point of change. So begin generously. If it has to be: new topic, copy over, switch.
</toggle>

<toggle>
All three copies fail. What do you do?

Decide between two evils. Wait until one that was in step comes back: nothing lost, but standstill. Or take one that lags behind: goes on immediately, but messages are missing. The default is waiting, and for measured values you can choose the other.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Partitions, groups, bookmarks, keep instead of delete |
| Senior | Segments, in-step copies, high-water mark, change of leader |
| Staff | Epochs, choice when all fail, cost through storage time, transactions |

---

## Interview cheatsheet

- A diary: only append, everyone has a bookmark
- Fast because straight on, in groups, passed on unread
- Order only within a partition
- `acks=all` + at least two in step
- Readers only up to the high-water mark
- At least once, plus readers who cope with doubles
