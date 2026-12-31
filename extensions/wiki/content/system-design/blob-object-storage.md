---
title: "Blob/Object Storage"
slug: "blob-object-storage"
section: "Fundamentals"
group: "Storage"
order: 2037
icon: "🥏"
cover: "https://images.unsplash.com/photo-1606489129187-1eee19a0a103"
coverPosition: "50%"
---

<callout icon="🪣" color="yellow_bg">
**Object storage is a self-storage hall for files: give a box a name, and get exactly this box back.**

- Any size, cheap, and very hard to lose
- No searching inside, no changing in the middle
- The list of boxes belongs in a database
</callout>

<table-of-contents />

---

## In plain words

At a large self-storage company you give away a box and get a number. You do not know in which hall it stands, and you do not care. With the number you get exactly this box back, whether it holds a photo album or a piano.

But you cannot say "bring me all boxes with something blue inside". And you cannot change one page of the album while it is there. You take the box home, change it, and bring a new one.

That is **object storage**: name in, file out. *Blob* stands for *binary large object*, meaning "some large lump of bytes".

---

## Why was it needed?

A video site has a hundred million films.

- **In the database?** The backup would take days. Memory would fill up with film pieces that nobody can search
- **On a file server?** One machine has only so many disks. Folders with a hundred million files become slow, and if the machine fails, everything is gone. People on another continent wait

So: a service that spreads files over thousands of disks, keeps several copies, and gives everything out by web address.

---

## What an object is

| Part | Example |
| --- | --- |
| **Key** (the name) | `videos/2026/paris.mp4` |
| **Data** | The bytes themselves |
| **Metadata** | Type `video/mp4`, size, date, own notes |

Objects lie in a **bucket**, a large container with rights and settings.

**There are no folders.** `videos/2026/paris.mp4` is one long name in which slashes happen to occur. Tools show it like folders, because you can ask for "all names that begin with `videos/2026/`".

![Name, bytes and notes, in a flat container](sd-blob-parts.svg)

---

## Four things you can do

```bash
aws s3 cp paris.mp4 s3://my-videos/2026/paris.mp4        # store
aws s3 cp s3://my-videos/2026/paris.mp4 .                # fetch
aws s3 ls s3://my-videos/2026/                           # list by beginning of name
aws s3 rm s3://my-videos/2026/paris.mp4                  # delete
```

You can also fetch only a part ("bytes 1,000 to 2,000"), and that is how a film player jumps to the middle. What you **cannot** do is change a part. An object is replaced as a whole.

---

## The rule: list upstairs, box in the cellar

![Flow diagram: App, Your service, Database, Object storage](diagram:flow-bb60ee193b9b.svg)

- **The database knows:** who owns it, who may see it, what it is called, how large it is
- **Object storage has:** the bytes
- The large file **never passes through your service.** A *signed address* (presigned URL) allows exactly this one upload for a short time

Downloading works the same way: the service checks the rights, and hands out a signed address, or the CDN does.

---

## How safe is it?

- **Not losing it (durability):** each object lies on several disks in several buildings. Amazon states 99.999999999% per year for S3, eleven nines. With ten million objects you would lose one in 10,000 years, on average
- **Reaching it (availability):** a different thing, and lower: 99.99% by design for the standard class
- **Checksums** find bytes that have changed by themselves

**Against people, copies do not help.** If someone deletes a file, it is deleted in all copies. So switch on **versioning**: overwriting and deleting then keep the old version. And for backups, a lock that forbids deleting for a set time.

---

## What it costs

Storing is cheap. But pay attention to three other items: **requests** (millions of tiny files are dear), **data going out** to the internet, and early deleting in the cheap classes.

| Class | For | Catch |
| --- | --- | --- |
| Standard | Used often | |
| Infrequent access | Used now and then | Cheaper to store, a fee for fetching |
| Archive | Hardly ever: old backups | Fetching can take minutes to hours |

**Rules do the moving:** "after 90 days to the cheaper class, after 7 years delete" (*lifecycle policy*).

---

## When to use it

- Pictures, films, documents from users
- Backups
- Fixed websites: HTML, scripts, styles
- Raw data for analytics, see [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet)
- Handing large files from one service to another

**And when not:** for small things you search or change often. For a database file that a program must write in the middle. For real folders with locks (there is network file storage for this).

---

## Large files

Files of several gigabytes are uploaded in **parts** (*multipart upload*): several at the same time, and if one fails, only this one is repeated. Then the storage joins them. More in [File Chunking](/wiki/system-design/file-chunking).

**In front of it, a CDN.** The storage lies in one region. The CDN brings copies near the people, and it is usually also cheaper than sending everything from the storage itself.

---

## Common mistakes

- A bucket that everybody can read. Keep it closed by default, and give out signed addresses
- File names from users as keys: `invoice.pdf` overwrites `invoice.pdf`. Use your own id
- Deleting the entry in the database and forgetting the file, or the other way round. A nightly job should compare
- Trusting the file ending. Check the content

---

## Deep dive (interview Q&A)

<toggle>
Do I see a new file immediately?

On S3, Google Cloud Storage and Azure yes: after a confirmed write, everybody reads the new version. (S3 has worked this way since the end of 2020, and older articles say otherwise.) But a CDN in front may still show the old one, so use a new name for new content.
</toggle>

<toggle>
The same file is uploaded a thousand times. Must I store it a thousand times?

Use a fingerprint of the content as the key. If it exists already, store only a new entry in the database. Then you must count how many entries use the file before you delete it.
</toggle>

<toggle>
How do you delete all files of a user?

Put the user into the key (`users/42/...`), or find them through the database. Then delete in batches in the background. Do not forget old versions, the CDN, and reduced copies of pictures.
</toggle>

---

## Interview cheatsheet

- Name in, file out. No searching, no changing in the middle
- List in the database, bytes in the object storage
- Signed address: large files do not pass through your service
- Durable is not available: eleven nines against four
- Versioning against people, CDN for nearness, rules for cost

Source: [Amazon S3: data durability](https://docs.aws.amazon.com/AmazonS3/latest/userguide/DataDurability.html)
