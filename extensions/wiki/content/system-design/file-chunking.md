---
title: "File Chunking"
slug: "file-chunking"
section: "Domain Knowledge"
group: "Media Systems"
order: 3024
icon: "💼"
cover: "/wiki/covers/nasa-robert-stewart-spacewalk-2.jpg"
coverPosition: "40%"
---

<callout icon="📦" color="pink_bg">
**Move house with many small boxes instead of one gigantic one.** If one falls, you only pack this one again.

- Continue after an interruption, several at the same time, each one checked
- Named by their fingerprint, equal pieces are stored only once
- 4 to 16 MB is a good size
</callout>

<table-of-contents />

---

## In plain words

You move house with one gigantic box. If it falls down on the stairs, you start again from the beginning. And only one person can carry it.

With 50 small boxes: several people carry at the same time, and if one falls, you only pack this one again. And if you number them, nobody loses track.

**File chunking** is moving house with small boxes. Files are cut into pieces, and each is sent, checked and stored on its own.

---

## What you gain

1. **Continue instead of beginning again.** 1 GB, and the wifi breaks off at 90%? Only the missing pieces
2. **Several at once,** so the line is used better
3. **Checking each one.** A piece arrived damaged? Send it again
4. **Storing the same thing only once** (more on that below)
5. **Little memory.** The phone reads 5 MB, sends it, reads the next, and never needs the whole file at once

---

## How it works

![Flow diagram: App, Your service, Object storage](diagram:flow-0efdfa943977.svg)

Each piece has: the upload number, its position, its length, and a **fingerprint** (checksum) of its content.

You do not have to build this yourself. S3 and others offer it as **multipart upload** (pieces from 5 MB, up to 10,000 of them), and there is an open standard called **tus** for it.

```python
import hashlib
import random

random.seed(2)
PIECE = 1000
file = random.randbytes(20_500)
print_of = lambda b: hashlib.sha256(b).hexdigest()


class Server:
    def __init__(self):
        self.have = {}

    def put(self, n, data, fingerprint):
        if print_of(data) != fingerprint:
            return False                              # damaged on the way
        self.have[n] = data                           # the same piece twice does no harm
        return True

    def finish(self, count, fingerprint):
        whole = b"".join(self.have[n] for n in range(count))
        return print_of(whole) == fingerprint


pieces = [file[i:i + PIECE] for i in range(0, len(file), PIECE)]
server, rounds, sent = Server(), 0, 0
while missing := [n for n in range(len(pieces)) if n not in server.have]:
    rounds += 1
    for n in missing:
        sent += 1
        luck = random.random()
        if luck < 0.15:
            continue                                  # lost
        data = pieces[n] if luck > 0.25 else b"?" + pieces[n][1:]      # sometimes damaged
        server.put(n, data, print_of(pieces[n]))

print(f"{len(pieces)} pieces, {rounds} rounds, {sent} sent, whole file correct:", server.finish(len(pieces), print_of(file)))
```

```txt
21 pieces, 2 rounds, 25 sent, whole file correct: True
```

A quarter of all attempts went wrong, and still only a few pieces were sent twice. With the whole file at once, each attempt would have failed.

---

## How large should a piece be?

| | Small (1 MB) | Large (64 MB) |
| --- | --- | --- |
| Loss when breaking off | Little | Much |
| Administration, requests | Many | Few |
| Memory in the app | Little | Much |
| Suits | Phone on the move | Data centre |

**4 to 16 MB** is a good middle. Some apps begin small and enlarge the pieces when the line is good.

---

## Storing the same thing only once

A thousand employees have the same 200 MB installation file in their cloud folder. That is 200 GB for nothing.

**The trick:** the name of a piece is its **fingerprint**. Equal content, equal fingerprint, equal name. If it exists already, nothing is stored. A file is then only a **list of fingerprints**:

![Two files, one shared store of pieces](sd-chunking-dedup.svg)

Even the uploading can be skipped: "Do you know `ab12...`?" "Yes." Done. That is why some uploads are finished in a second.

(Can two different contents have the same fingerprint? With SHA-256 in theory, in practice never. More on this in the CS wiki: [Cryptographic Hashing and Storing Passwords](/wiki/computer-science/cryptographic-hashing-and-storing-passwords).)

### The problem with fixed pieces

Somebody inserts **one word at the beginning** of the text. Everything behind it slips by a few letters, all boundaries cut somewhere else, and **every** piece is new. The advantage is gone.

**The solution: let the content decide where to cut.** A small window glides over the file, and whenever the calculation from the last few bytes gives a certain pattern, there is a cut. If something is inserted at the front, the pattern further back is still in the same place **in the content**.

```python
import hashlib
import random

random.seed(4)
old = random.randbytes(1_000_000)
new = old[:500] + b"one more sentence" + old[500:]
TABLE = [random.getrandbits(32) for _ in range(256)]


def fixed(data, size=8192):
    return [data[i:i + size] for i in range(0, len(data), size)]


def by_content(data, mask=(1 << 13) - 1):            # on average about 8 KB
    out, start, h = [], 0, 0
    for i, b in enumerate(data):
        h = (h << 1) + TABLE[b] & 0xFFFFFFFF         # only the last 32 bytes still have an influence
        if h & mask == 0 and i - start > 2048 or i - start > 65536:
            out.append(data[start:i + 1])
            start, h = i + 1, 0
    return out + [data[start:]]


for name, cut in (("fixed pieces", fixed), ("cut by content", by_content)):
    known = {hashlib.sha256(p).digest() for p in cut(old)}
    fresh = [p for p in cut(new) if hashlib.sha256(p).digest() not in known]
    assert b"".join(cut(new)) == new
    print(f"{name:<15} {len(known):>3} pieces, after the change {len(fresh):>3} new ones = {sum(map(len, fresh)) / 1000:,.0f} KB")
```

```txt
fixed pieces    123 pieces, after the change 123 new ones = 1,000 KB
cut by content   98 pieces, after the change   1 new ones = 12 KB
```

A single inserted sentence: with fixed pieces the whole megabyte again, by content one piece. Backup programs work this way.

### Deleting becomes difficult

If a piece belongs to several files, you must not delete it with the first. So count how many use it, and let a cleaning job remove those with 0 after some days. (Not immediately: an upload that is just running may be about to use it.)

---

## Synchronising

If a large file changes, only the changed pieces travel. Then everybody else is told: "file X now consists of this list". And their devices fetch only what they do not have. The complete design: [Design Dropbox](/wiki/system-design/design-dropbox).

---

## Downloading

The same backwards. HTTP can deliver parts: `Range: bytes=1000-1999`. So films jump to the middle, and interrupted downloads continue.

---

## Common mistakes

- Trusting the app that it has sent everything. The server must check the total
- Never cleaning up half-finished uploads. In S3 they cost money without being visible. There is a rule that deletes them after 7 days
- Sending pieces through your own service instead of directly to the storage
- Saying "already there" to strangers. If someone sends a fingerprint and thereby gets a file that he never had, that is a security hole. So share pieces only within one account or company, or demand proof

---

## Deep dive (interview Q&A)

<toggle>
The upload is finished, but putting it together takes a long time. What does the user see?

Say "is being processed" at once and do the rest in the background. With multipart in object storage it is usually only a second, because nothing is copied: the storage remembers the list of parts.
</toggle>

<toggle>
How do you encrypt when pieces are to be shared?

Contradiction: if everyone encrypts with their own key, the same content looks different, and nothing can be shared. You have to choose: share within a company with a common key, or real end-to-end encryption without sharing. There is a middle way, making the key from the content itself, but then somebody can find out whether you own a **known** file.
</toggle>

---

## Interview cheatsheet

- Continue, in parallel, check, little memory
- 4 to 16 MB, directly to the object storage
- Fingerprint as the name: the same only once
- Cutting by content survives an insertion
- Count before deleting, clean up half uploads
