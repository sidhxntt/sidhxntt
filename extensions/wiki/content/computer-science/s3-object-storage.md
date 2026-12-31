---
title: "S3: Object Storage"
slug: "s3-object-storage"
section: "Cloud & DevOps"
group: "AWS"
order: 6011
icon: "🪣"
cover: "https://images.unsplash.com/photo-1616706723013-6033a1f6c008"
coverPosition: "50%"
---

<callout icon="🪣" color="orange_bg">
<b>S3 is a huge coat check for files. You hand something in, get a number, and with the number you get it back, whether it is one file or a billion.</b>

- <b>Bucket</b> (container) + <b>key</b> (name) = one <b>object</b>. There are no real folders
- 11 nines of <b>durability</b>: practically nothing gets lost. But you can still <b>delete</b> it yourself
- <b>Private</b> is the default. Almost every "S3 leak" in the news was somebody's own setting
</callout>


<table-of-contents />

---

## In plain words

At the <b>coat check</b> of a theatre you hand in your coat and get a number. You do not know which hook it hangs on, and you do not care. With the number you get it back.

- You can not change the coat while it is hanging there. To sew on a button you fetch it, sew, and hand it in again. In S3 too you replace objects <b>as a whole</b>.
- What you rarely need goes into the <b>cellar</b>: cheaper, but fetching it takes longer. These are the <b>storage classes</b>.
- You can give a friend a <b>voucher</b> that is valid for ten minutes: a <b>presigned URL</b>.

Where the comparison stops: at the theatre your coat exists once. S3 stores every object several times, in at least three zones (except in the One Zone classes).

When to use object storage and when not, in general: [Blob/Object Storage](/wiki/system-design/blob-object-storage). This page is about S3 itself.

---

## Buckets, keys, objects

```py
import boto3
from moto import mock_aws
with mock_aws():
    s3 = boto3.client("s3"); s3.create_bucket(Bucket="shop-pictures-4711", CreateBucketConfiguration={"LocationConstraint": "eu-central-1"})
    for key in ("cats/mia.jpg", "cats/tom.jpg", "dogs/rex.jpg", "readme.txt"): s3.put_object(Bucket="shop-pictures-4711", Key=key, Body=b"...", ContentType="image/jpeg" if key.endswith("jpg") else "text/plain")
    print("everything:", [o["Key"] for o in s3.list_objects_v2(Bucket="shop-pictures-4711")["Contents"]])
    r = s3.list_objects_v2(Bucket="shop-pictures-4711", Delimiter="/"); print("'folders': ", [p["Prefix"] for p in r["CommonPrefixes"]], "| files:", [o["Key"] for o in r["Contents"]])
    o = s3.get_object(Bucket="shop-pictures-4711", Key="cats/mia.jpg"); print("one object:", o["ContentType"], o["ContentLength"], "bytes", o["ETag"])
```

Output:

```text
everything: ['cats/mia.jpg', 'cats/tom.jpg', 'dogs/rex.jpg', 'readme.txt']
'folders':  ['cats/', 'dogs/'] | files: ['readme.txt']
one object: image/jpeg 3 bytes "2f43b42fd833d1e77420a8dae7419000"
```

- The slash is an <b>ordinary character</b> in the name. "Folders" are only a way of displaying. Therefore "rename folder" means: copy and delete every single object.
- An object = <b>key + data + metadata</b> (type, date, your own labels) + a version number if switched on.
- One object can be up to <b>50 TB</b> in size. (Until December 2025 it was 5 TB, which is what most texts still say.) A bucket can hold any number.
- A bucket belongs to one <b>region</b>. The data stay there unless you copy them.
- The <b>name</b> is unique worldwide by default. If you delete a bucket, <b>somebody else</b> can take the name. Since March 2026 you can also choose names that apply only to your own account.

What you write is <b>immediately</b> visible to everybody, including in lists. (Before December 2020 that was different. Old texts still warn about it.)

---

## The storage classes

| Class | Fetching takes | Minimum time | For |
| --- | --- | --- | --- |
| <b>Standard</b> | Milliseconds | None | What is needed regularly |
| <b>Intelligent-Tiering</b> | Milliseconds | None | "I do not know." Moves by itself, small fee per object |
| <b>Standard-IA</b> | Milliseconds | 30 days | About once a month |
| <b>One Zone-IA</b> | Milliseconds | 30 days | What can be made again. Only <b>one</b> zone |
| <b>Glacier Instant</b> | Milliseconds | 90 days | Once a quarter, but then at once |
| <b>Glacier Flexible</b> | Minutes to hours | 90 days | Backups |
| <b>Glacier Deep Archive</b> | About 12 hours | 180 days | Ten years' retention for the tax office |
| <b>Express One Zone</b> | A few milliseconds, very many requests | 1 hour | Fast calculations, in special buckets |

(IA = infrequent access. Express also lies in only one zone.) The deeper the cellar, the cheaper the space, and the dearer the <b>fetching</b>. That is the point you have to calculate:

```py
classes = {"Standard": (.023, 0), "Standard-IA": (.0125, .01), "Glacier Instant": (.004, .03)}        # storage per GB and month, fetching per GB
print("1 TB, fetched completely ... times a month:"); print(f"{'':<17}" + "".join(f"{f:>8}" for f in (0, .1, 1, 2, 5)))
for name, (store, get) in classes.items(): print(f"{name:<17}" + "".join(f"{1000 * store + 1000 * f * get:>8.1f}" for f in (0, .1, 1, 2, 5)))
```

Output:

```text
1 TB, fetched completely ... times a month:
                        0     0.1       1       2       5
Standard             23.0    23.0    23.0    23.0    23.0
Standard-IA          12.5    13.5    22.5    32.5    62.5
Glacier Instant       4.0     7.0    34.0    64.0   154.0
```

(Prices in dollars, rounded list prices of US East, only for comparing. Fees per request come on top.)

And the minimum size: in IA every object counts as at least <b>128 KB</b>. A million tiny files of 2 KB are more expensive there than in Standard:

```py
n, kb = 1_000_000, 2
print(f"Standard:    {n * kb / 1e6 * .023:.3f} dollars a month"); print(f"Standard-IA: {n * max(kb, 128) / 1e6 * .0125:.3f} dollars a month")
```

Output:

```text
Standard:    0.046 dollars a month
Standard-IA: 1.600 dollars a month
```

### Lifecycle: moving down automatically

![The older, the deeper](cs-s3-lifecycle.svg)

A rule in the bucket: "after 30 days to IA, after 90 to Glacier, after 7 years delete." Do not forget the most useful rule of all: <b>clean up aborted uploads after 7 days</b>. Their parts are invisible, but cost money.

---

## Versioning: the undo button

```py
import boto3
from moto import mock_aws
with mock_aws():
    s3 = boto3.client("s3"); b = "contracts"; s3.create_bucket(Bucket=b, CreateBucketConfiguration={"LocationConstraint": "eu-central-1"})
    s3.put_bucket_versioning(Bucket=b, VersioningConfiguration={"Status": "Enabled"})
    first = s3.put_object(Bucket=b, Key="a.txt", Body=b"first")["VersionId"]; s3.put_object(Bucket=b, Key="a.txt", Body=b"overwritten")
    s3.delete_object(Bucket=b, Key="a.txt")
    try: s3.get_object(Bucket=b, Key="a.txt")
    except s3.exceptions.NoSuchKey: print("deleted? it looks like it")
    v = s3.list_object_versions(Bucket=b); print("really there:", len(v["Versions"]), "versions and", len(v["DeleteMarkers"]), "delete marker")
    print("the first version:", s3.get_object(Bucket=b, Key="a.txt", VersionId=first)["Body"].read())
    s3.delete_object(Bucket=b, Key="a.txt", VersionId=v["DeleteMarkers"][0]["VersionId"]); print("marker removed:   ", s3.get_object(Bucket=b, Key="a.txt")["Body"].read())
```

Output:

```text
deleted? it looks like it
really there: 2 versions and 1 delete marker
the first version: b'first'
marker removed:    b'overwritten'
```

Deleting only sticks a <b>note</b> on top. But all the versions cost money, so add a lifecycle rule for old ones.

- <b>Object Lock:</b> nobody can delete before a date, not even you. Against blackmail software and for legal retention.
- <b>Replication:</b> copies new objects automatically to another bucket, in the same or in another region. Runs a little later (asynchronously) and needs versioning on both sides. <b>It is not a backup against your own mistakes:</b> if you overwrite something, the overwritten version is copied too.

---

## Who may do what?

Everything is private by default, and <b>Block Public Access</b> is switched on for new buckets. Leave it. If somebody needs access:

| Who | How |
| --- | --- |
| Your own program | IAM role: [IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what) |
| Another account | Bucket policy |
| Visitors to a website | CloudFront in front, bucket stays private: [CloudFront](/wiki/computer-science/cloudfront) |
| One person, one file, for a short time | <b>Presigned URL</b> |

### Presigned URL

![The file never passes through your server](cs-s3-presigned.svg)

Your server signs a link with its own key. Whoever has the link may do exactly this one thing, until it expires. It also works for <b>uploading</b>.

```py
import boto3
from urllib.parse import urlparse, parse_qs
from moto import mock_aws
with mock_aws():
    s3 = boto3.client("s3", region_name="eu-central-1", endpoint_url="https://s3.eu-central-1.amazonaws.com")
    url = s3.generate_presigned_url("get_object", Params={"Bucket": "invoices", "Key": "2026/4711.pdf"}, ExpiresIn=600)
    q = parse_qs(urlparse(url).query); print(urlparse(url).path); print("valid for", q["X-Amz-Expires"][0], "seconds | signed:", q["X-Amz-SignedHeaders"][0], "| signature:", len(q["X-Amz-Signature"][0]), "characters")
```

Output:

```text
/invoices/2026/4711.pdf
valid for 600 seconds | signed: host | signature: 64 characters
```

Attention: a link is like cash. Whoever finds it can use it. So keep the time short. And a link signed with temporary credentials expires at the latest together with them.

### Encrypted?

Yes, always: since January 2023 S3 encrypts every new object by itself (SSE-S3). If you want to control the key and see in a log who used it, take <b>SSE-KMS</b>.

---

## Large files and speed

- <b>Multipart upload:</b> split into parts, upload at the same time, repeat only the failed one. Recommended from 100 MB, compulsory from 5 GB. The AWS tools do it by themselves.
- <b>Range requests:</b> fetch only bytes 1,000 to 2,000. That is how Parquet readers skip most of a file: [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression).
- <b>Prefixes:</b> at least 3,500 writes and 5,500 reads per second <b>per prefix</b>, and more prefixes give more.
- <b>Transfer Acceleration:</b> upload to the nearest edge location, from there on over the AWS network. Helps with long distances.

```py
import math
size_gb, part_mb, fail = 20, 64, .01
parts = math.ceil(size_gb * 1024 / part_mb); print(parts, "parts of", part_mb, "MB")
print(f"in one piece, connection breaks once near the end: send up to {size_gb} GB again"); print(f"in parts, 1% fail: about {parts * fail:.0f} parts = {parts * fail * part_mb / 1024:.1f} GB again")
```

Output:

```text
320 parts of 64 MB
in one piece, connection breaks once near the end: send up to 20 GB again
in parts, 1% fail: about 3 parts = 0.2 GB again
```

---

## What else it can do

- <b>Static website:</b> HTML, CSS and pictures straight from the bucket. With CloudFront in front, for HTTPS.
- <b>Events:</b> "new picture arrived" starts a function that shrinks it: [Lambda: Code Without Servers](/wiki/computer-science/lambda-code-without-servers).
- <b>Queries on files</b> with Athena, without a database.
- <b>Special buckets:</b> <i>table buckets</i> store Iceberg tables, <i>vector buckets</i> store embeddings for AI search.

---

## Common mistakes

- <b>Making a bucket public because it is quicker.</b>
- <b>Using it like a hard disk.</b> Changing one byte means writing the whole object. Small, constantly changing data belong in a database.
- <b>Millions of tiny files.</b> You pay per request. Pack them together.
- <b>Glacier for something you need tomorrow.</b>
- <b>Versioning without a rule for old versions.</b>
- <b>Durable = safe?</b> Durability protects against broken disks, not against <code>delete</code>.
- <b>Secrets in keys.</b> Names appear in logs.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between durability and availability?

Durability: is the object still there? (11 nines.) Availability: can I get it right now? (99.99% for Standard.)
</toggle>

<toggle>
Are there folders in S3?

No. Keys are flat strings. The slash is only used for grouping when displaying.
</toggle>

<toggle>
How consistent is S3?

Strongly consistent for reading, writing, deleting and listing since December 2020. With two writes at the same time, the last one wins.
</toggle>

<toggle>
How do you let a browser upload directly?

The server creates a presigned URL, the browser uploads straight to S3. The server is not burdened with the file.
</toggle>

<toggle>
How do you protect data from being deleted?

Versioning, Object Lock, replication to a separate account, tight permissions.
</toggle>

<toggle>
What do lifecycle rules do?

They move objects to cheaper classes after a time or delete them, including old versions and aborted uploads.
</toggle>

<toggle>
How do you deliver a private bucket through a website?

Through CloudFront with Origin Access Control. The bucket policy only allows this one distribution.
</toggle>

---

## Interview cheatsheet

- Bucket + key = object, no folders.
- 11 nines durable, up to 50 TB each.
- Private by default. Leave it.
- Cheap space = expensive fetching.
- Versioning + lifecycle belong together.
- Presigned URL = voucher with an expiry.

## Where this leads

- [CloudFront](/wiki/computer-science/cloudfront): bring it close to the visitor
- [EBS and AMI: Disks and Machine Images](/wiki/computer-science/ebs-and-ami-disks-and-machine-images): when you do need a disk
- [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression): what to store in it for analysis
- [Blob/Object Storage](/wiki/system-design/blob-object-storage): object storage in a design

Sources: [AWS, S3 FAQs](https://aws.amazon.com/s3/faqs/), [Glacier storage classes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/glacier-storage-classes.html), [account regional namespaces](https://aws.amazon.com/about-aws/whats-new/2026/03/amazon-s3-account-regional-namespaces/). The S3 examples ran against the simulator moto, not against AWS.
