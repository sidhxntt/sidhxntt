---
title: "Files and File Systems"
slug: "files-and-file-systems"
section: "Computer Systems"
group: "Operating Systems"
order: 1019
icon: "📁"
cover: "https://images.unsplash.com/photo-1631515998707-f54897e89a68"
coverPosition: "50%"
---

<callout icon="📁" color="blue_bg">
<b>A disk is only a long row of numbered blocks. A file system turns that into names, folders, sizes and permissions.</b>

- A file's name lives in its folder. Everything else about it lives in a small record called an <b>inode</b>
- A file's blocks can be scattered all over the disk. An index says where they are
- How records are laid out inside a file decides which reads are quick and which are slow
</callout>


<table-of-contents />

---

## In plain words

Imagine a warehouse with a million identical, numbered boxes. You can store anything, but you must remember that "holiday photos" are in boxes 71, 72 and 9,040.

So you hire a clerk with a card index. Each card says: these boxes, in this order, owned by Asha, last changed on Tuesday, 3.2 MB. The names are on lists pinned to shelves, and each name points to a card number.

The boxes are <b>blocks</b>. The cards are <b>inodes</b>. The lists are <b>directories</b>. The clerk is the <b>file system</b>.

Where the comparison stops: a clerk can guess what was meant after an accident. A file system needs a strict routine to survive a power cut, which is described below.

---

## The words

| Word | Meaning |
| --- | --- |
| File | A named sequence of bytes. The system does not care what they mean |
| Directory (folder) | A special file that holds a list: name → inode number |
| Absolute path | The full route from the top: `/home/asha/notes.txt` |
| Relative path | From where you are now: `notes.txt` or `../ben/plan.txt` |
| Metadata | Data about the file: size, owner, permissions, times |
| Block | The smallest piece the file system hands out, usually 4 KB |
| Mount | Hanging one disk's tree onto a folder of another |

On Linux and macOS there is a single tree starting at `/`. Windows has one tree per drive letter.

---

## Name, inode, blocks

![From a name to the bytes on disk](cs-inode-map.svg)

This split explains several things that look odd at first:

- <b>Renaming is instant</b>, even for 100 GB. Only the list in the folder changes.
- <b>A file can have two names.</b> A <b>hard link</b> is a second entry pointing to the same inode. The data disappears only when the last name is gone.
- A <b>symbolic link</b> is different: it is a tiny file that contains a path, and it breaks if the target moves.
- <b>You can run out of inodes</b> while there is plenty of space left, by creating millions of tiny files.

```bash
echo "hello" > a.txt
ln a.txt b.txt              # hard link: second name, same inode
ln -s a.txt c.txt           # symbolic link: a file holding a path
stat -c '%n inode=%i links=%h size=%s' a.txt b.txt | sed 's/inode=[0-9]*/inode=(same number)/'
rm a.txt
cat b.txt                   # the data is still there
cat c.txt 2>&1              # the path leads nowhere now
```

Output:

```text
a.txt inode=(same number) links=2 size=6
b.txt inode=(same number) links=2 size=6
hello
cat: c.txt: No such file or directory
```

A small file still takes a whole block:

```bash
printf 'x' > tiny.txt
stat -c 'the file holds %s byte and occupies %b blocks of %B bytes' tiny.txt
```

Output:

```text
the file holds 1 byte and occupies 8 blocks of 512 bytes
```

---

## Permissions

Every file has an owner and a group, and three sets of switches: read, write, execute. `rwxr-x---` means the owner can do everything, the group can read and run, everybody else can do nothing. As numbers that is 750, because each group is a three-bit number: [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes).

For a directory, "execute" means "may pass through". Without it you cannot reach the files inside, even if you know their names.

---

## How blocks are handed out

| Method | Idea | Good | Bad |
| --- | --- | --- | --- |
| Contiguous | One unbroken stretch | Fast to read, trivial to jump inside | Growing is hard, gaps appear between files |
| Linked | Each block points to the next | No gaps wasted | To reach the middle you walk from the start. One bad block loses the rest |
| Indexed | An index lists all the blocks | Quick jumps, no gaps wasted | The index takes space |

Real systems combine the first and the last. Modern Linux file systems store <b>extents</b>, "blocks 5,000 to 5,999", so a large file needs only a few lines of index.

When free space is broken into many small pieces the disk is <b>fragmented</b>. Hard disks suffer from it because the arm has to jump. SSDs hardly notice, so do not defragment an SSD: it only wears it out.

---

## Three ways to read a file

- <b>Sequential:</b> from start to end. Logs, video, compiling source code, scanning a table.
- <b>Direct</b> (random): jump to position 8,192 and read 100 bytes.
- <b>Indexed sequential:</b> look in a small sorted index first, jump close to the right place, then read on from there. Old mainframe files worked this way, and database indexes still do.

```py
import os, struct
with open("people.bin", "wb") as f:                 # fixed-size records: 4-byte id + 12-byte name
    for i in range(100_000): f.write(struct.pack("<I12s", i, f"user{i}".encode()))

with open("people.bin", "rb") as f:
    f.seek(77_777 * 16)                              # jump straight to record 77,777
    i, name = struct.unpack("<I12s", f.read(16))
print(i, name.rstrip(b"\0").decode(), "| file size", os.path.getsize("people.bin"))
```

Output:

```text
77777 user77777 | file size 1600000
```

Because every record has the same size, its position is simple arithmetic. No search is needed.

### Opening and closing

A program opens a file in some mode (read, write, append), gets a ticket (the file descriptor), moves a position marker, reads or writes, and closes it. Closing matters: it hands over what is still in the program's buffer and frees the ticket. A process that never closes its files stops with "too many open files".

---

## How records are organised inside a file

A database stores its rows in files, and there are four classic layouts.

| Layout | Idea | Quick for | Slow for |
| --- | --- | --- | --- |
| Heap | Put it wherever there is room | Adding rows | Finding one without an index |
| Sequential (sorted) | Keep the rows in key order | Ranges, reading everything in order | Inserting in the middle |
| Hash | A formula turns the key into a position | Finding exactly one key | Ranges such as "from May to July" |
| Clustered | Rows that are used together live in the same block | Reading an order with its lines | Reading only one of the two |

The best layout depends on the questions you ask. That sentence is most of database tuning: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).

---

## Surviving a power cut: journaling

Adding a block to a file changes three things: the block itself, the inode and the list of free blocks. If the power fails after the first, the disk contradicts itself.

A <b>journal</b> fixes this. The system first writes "I am about to do these three things" to a small log, then does them. After a crash it reads the log and either finishes the job or forgets it.

Read the small print: by default the common Linux file system ext4 protects the <b>structure</b> this way, not the contents of your files. Making sure your own data is safe is your job: [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs).

---

## Which file system?

| Name | Where | Remember |
| --- | --- | --- |
| ext4 | Linux default in many distributions | Solid, journaled |
| XFS | Linux servers | Good with very large files |
| Btrfs, ZFS | Linux, BSD | Checksums and snapshots built in |
| NTFS | Windows | Journaled, permissions |
| APFS | macOS and iOS since 2017 | Replaced the older HFS+ |
| FAT32, exFAT | USB sticks, cameras | Readable everywhere. FAT32 files stop at 4 GB |

Looking after one means checking it after trouble (`fsck`), watching free space and free inodes (`df -h`, `df -i`) and keeping backups.

---

## Common mistakes

- <b>A million files in one folder.</b> Many tools become painfully slow. Spread them over subfolders.
- <b>Building paths by gluing strings.</b> Use the path functions of your language, and never trust a path that came from a user.
- <b>Assuming a rename across disks is instant.</b> Between two disks it is a copy followed by a delete.
- <b>Thinking a deleted file frees space at once.</b> If a program still has it open, the space comes back only when that program closes it.

---

## Deep dive (interview Q&A)

<toggle>
What is an inode?

The record with everything about a file except its name: owner, permissions, size, times and where the blocks are.
</toggle>

<toggle>
What is the difference between a hard link and a symbolic link?

A hard link is another name for the same inode and survives the deletion of the first name. A symbolic link stores a path and breaks when the target is gone.
</toggle>

<toggle>
The disk says "no space left", but df shows free space. Why?

Probably no free inodes. Check with `df -i`. Millions of tiny files are the usual cause.
</toggle>

<toggle>
Why do databases use fixed-size pages?

A page is the unit that moves between disk and memory. With a fixed size, the position of page N is simply N × size.
</toggle>

---

## Interview cheatsheet

- Name → inode → blocks.
- Rename changes the folder, not the data.
- Heap for writing, sorted for ranges, hash for exact keys.
- Journaling protects the structure of the file system, not automatically your contents.

## Where this leads

- [Blob/Object Storage](/wiki/system-design/blob-object-storage): what you use when one machine's file system is no longer enough
- [File Chunking](/wiki/system-design/file-chunking): cutting large files into blocks again, this time across a network
- [Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases): pages and layouts, seen from inside a database

Sources: [ext4 journal](https://docs.kernel.org/filesystems/ext4/journal.html). The commands were run on Linux.
