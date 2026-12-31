---
title: "Design Dropbox"
slug: "design-dropbox"
section: "Real Use Cases"
group: ""
order: 4011
icon: "🚄"
cover: "https://images.unsplash.com/photo-1646038572806-3d5f4252c567"
coverPosition: "50%"
---

<callout icon="📁" color="blue_bg">
**A warehouse with numbered boxes and a logbook. Each device remembers up to which line it has read.**

- Files are cut into pieces, and only new pieces travel
- The notification is only a doorbell, the truth is in the logbook
- Two change the same file: keep both, never overwrite
</callout>

<table-of-contents />

---

## In plain words

You have the same folder on your laptop, your phone and at work. If you change something in one, it should change in the others by itself, "as if by magic".

Behind the magic are two quite ordinary things:

- **A warehouse** with numbered boxes: the contents of all files, cut into pieces
- **A logbook:** "14:02, report.docx now consists of boxes 7, 12 and 31"

Each device remembers **up to which line** it has read the logbook. If it was switched off for three days, it reads on from there and fetches the boxes it is missing. That is the entire synchronisation.

---

## What we are building

<columns>
<column>
### It must

1. Upload and download files, also very large ones
2. Keep all devices the same
3. Share folders
4. Earlier versions, and the recycle bin
</column>
<column>
### And it should be

- **Never lose a file.** Above everything else
- **Sparing:** with a small change do not send the whole file again
- **Tough:** wifi breaks off, laptop is closed
- **Quick:** visible on the other devices after a few seconds
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> working on the same document at the same time (that is <code>Google Docs</code>), searching in the contents.
</callout>

---

## Rough numbers

100 million users, 10 GB each: 1 **exabyte**, a billion gigabytes. So storage is the largest cost, and saving there is worth nearly any effort.

But entries: 1,000 files each are 100 billion entries at 200 bytes: 20 TB. Large, but a database divided by user can do that.

---

## Contents and list, separate

![The contents go directly to the warehouse, the logbook keeps the order](sd-dropbox-design.svg)

**Contents:** each file is cut into pieces of about 4 MB. The name of a piece is its fingerprint. Equal pieces are stored once. How and why: [File Chunking](/wiki/system-design/file-chunking).

**List:** a normal database with transactions.

| files | | journal | |
| --- | --- | --- | --- |
| folder, path | `/work`, `report.docx` | folder | `/work` |
| version | 8 | **number** | 4712 |
| pieces | `[ab.., 7c.., 31..]` | what | report.docx, version 8 |

The **journal** is the most important table. For each folder it counts upwards, without gaps.

---

## Uploading

1. The app notices that a file has changed. It waits until writing has stopped
2. Cut, calculate fingerprints
3. "Which of these pieces do you **not** know?" "Only 31"
4. Send piece 31, directly to the object storage
5. "report.docx is now `[ab, 7c, 31]`. **I last had version 7.**"
6. One transaction: new version, new line in the journal
7. All other devices are told: "there is something new in /work"

**First the pieces, then the entry.** So the list never refers to something that does not exist yet.

---

## The other devices

```python
import zlib


class Server:
    def __init__(self):
        self.files, self.journal, self.store = {}, [], {}

    def missing(self, prints):
        return [p for p in prints if p not in self.store]

    def commit(self, path, prints, based_on, device):
        version, _ = self.files.get(path, (0, []))
        if version != based_on:                                  # somebody else was faster
            name, dot, ending = path.rpartition(".")
            path, version = f"{name} (conflict, {device}).{ending}", 0
        self.files[path] = (version + 1, prints)
        self.journal.append(path)
        return path

    def since(self, line):
        return {p: self.files[p] for p in self.journal[line:]}, len(self.journal)


class Device:
    def __init__(self, name, server):
        self.name, self.s, self.line, self.have = name, server, 0, {}
        self.pieces, self.sent, self.fetched = {}, 0, 0

    def save(self, path, text):
        parts = [text[i:i + 4] for i in range(0, len(text), 4)]
        prints = [f"{zlib.crc32(p.encode()):08x}" for p in parts]       # stands for SHA-256
        for f, p in zip(prints, parts):
            self.pieces[f] = p
            if f in self.s.missing([f]):
                self.s.store[f], self.sent = p, self.sent + 1
        path = self.s.commit(path, prints, self.have.get(path, (0, []))[0], self.name)
        self.sync()
        return path

    def sync(self):
        news, self.line = self.s.since(self.line)
        for path, (version, prints) in news.items():
            for f in prints:
                if f not in self.pieces:
                    self.pieces[f], self.fetched = self.s.store[f], self.fetched + 1
            self.have[path] = (version, prints)

    def read(self, path):
        return "".join(self.pieces[f] for f in self.have[path][1])


s = Server()
laptop, phone = Device("laptop", s), Device("phone", s)
laptop.save("plan.txt", "AAAABBBBCCCCDDDD")
phone.sync()
laptop.save("plan.txt", "AAAABBBBxxxxDDDD")                        # one piece changed
print("laptop sent", laptop.sent, "pieces altogether (4 + 1)")
phone.sync()
print("phone reads:", phone.read("plan.txt"), "and fetched", phone.fetched)

phone.save("plan.txt", "AAAABBBBxxxxPHON")                         # both change it, laptop does not know yet
print("laptop's change is stored as:", laptop.save("plan.txt", "LAPTBBBBxxxxDDDD"))
print("laptop now has:", {p: laptop.read(p) for p in sorted(laptop.have)})
```

```txt
laptop sent 5 pieces altogether (4 + 1)
phone reads: AAAABBBBxxxxDDDD and fetched 5
laptop's change is stored as: plan (conflict, laptop).txt
laptop now has: {'plan (conflict, laptop).txt': 'LAPTBBBBxxxxDDDD', 'plan.txt': 'AAAABBBBxxxxPHON'}
```

### "There is something new"

How does the phone find out? It keeps a request open, and the server answers only when something happens, or after a minute with "nothing" (*long polling*, see [Push vs Pull](/wiki/system-design/push-vs-pull)). The message contains **nothing** except "look". Then the device asks for everything since line 4711.

That is very tough: messages can get lost, come twice or late. The next time it asks, it gets everything, without gaps. **The notification is only a doorbell, the truth is in the journal.**

---

## Two change the same thing

Laptop on the plane, phone at home, both on version 7. Whoever comes second says "I had version 7", but the server is already at 8.

- **Never simply overwrite.** Nobody would notice that a day's work is gone
- **Put it beside it:** `plan (conflict, laptop).txt`. Not elegant, but nothing is lost, and the person decides. Dropbox really does it this way

Joining automatically only works with text that the program understands.

---

## Sharing

A shared folder has **its own journal**. Each member follows the journals of all their folders. So one change is one line, no matter whether two or 2,000 people are in it. Rights are checked with every access, also when fetching pieces: whoever only knows a fingerprint does not get the content for that.

---

## Never lose anything

- Pieces lie several times in different buildings. For rarely used ones there is a cheaper way: 6 data pieces and 3 calculated ones, any 6 of the 9 are enough (*erasure coding*). Costs 1.5 times instead of 3 times the space
- **Check after arrival:** calculate the fingerprint again
- **Deleting is only marking.** 30 days of recycle bin. Only then does a cleaning job look for pieces that no version refers to any more, and it is the most dangerous program in the whole company. So first only list, then check, then delete
- **Against encryption viruses:** old versions stay. "Put back the whole folder to yesterday 12:00" is easy with a journal

---

## When something fails

| Failure | What happens |
| --- | --- |
| Wifi breaks off in the middle | Pieces that have arrived count. Continue with the rest |
| App crashes before the entry | Pieces without an owner, cleaned up later |
| Notification service | Devices ask by themselves every few minutes |
| Database of the list | A copy takes over. Until then you can read, but not store |

---

## Deep dive (interview Q&A)

<toggle>
A 5 GB file changes at one place at the very front. Is everything sent again?

With pieces of a fixed size: if something is **inserted**, yes, because all boundaries shift. With boundaries that depend on the content, only one or two pieces. With a video or a zip file, however, usually everything is different anyway.
</toggle>

<toggle>
A phone has only 64 GB, the folder is 500 GB.

Show only the list, and fetch the contents when opened. Files used recently stay, the oldest are removed locally. On computers the file is there as an empty placeholder, and the system fetches it when a program opens it.
</toggle>

<toggle>
Millions of tiny files in a folder. What becomes slow?

Not the data, but the back and forth. So ask and commit in groups: "here are 1,000 files with their fingerprints, which are missing?". And join small pieces into larger packets when storing.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Pieces, list separate from contents, notification |
| Senior | Journal with a line number, conflicts, order of storing, rights |
| Staff | Cleaning up safely, cost of storage, sharing without a flood, many small files |

---

## Interview cheatsheet

- Warehouse and logbook
- Each device: "up to which line do I know?"
- Doorbell only says that there is something new
- "I had version 7": otherwise a conflict copy
- First pieces, then entry. Delete last and carefully
