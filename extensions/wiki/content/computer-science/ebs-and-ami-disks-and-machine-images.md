---
title: "EBS and AMI: Disks and Machine Images"
slug: "ebs-and-ami-disks-and-machine-images"
section: "Cloud & DevOps"
group: "AWS"
order: 6009
icon: "💿"
cover: "https://images.unsplash.com/photo-1616938848272-fe72826ec52c"
coverPosition: "50%"
---

<callout icon="💽" color="purple_bg">
<b>EBS is the disk of your rented computer. It is attached over the network, survives the computer, and can be moved to another one.</b>

- Normally take <b>gp3</b>. Everything else needs a reason
- <b>Snapshot</b> = photo of the disk in S3. The first one is complete, afterwards only the differences
- <b>AMI</b> = a complete, ready-made computer as a template
</callout>


<table-of-contents />

---

## In plain words

Your computer has two kinds of storage:

- <b>EBS</b> is an <b>external hard disk</b> on a very good cable. If the computer breaks, you unplug the disk and connect it to the next one.
- <b>Instance store</b> is a <b>whiteboard</b> in the rented office. Extremely quick to write on. But when you hand back the office, the cleaner wipes it.

And an <b>AMI</b> is a <b>baking mould</b>. You prepare one cake perfectly, take a mould of it, and from then on every cake looks the same, whether you need one or a hundred.

Where the comparison stops: an external disk can be carried to the neighbouring town. An EBS disk stays in its <b>Availability Zone</b>. If you want to take it elsewhere, the way leads through a snapshot.

---

## Which disk?

| Type | Technology | At most (per disk) | For |
| --- | --- | --- | --- |
| <b>gp3</b> | SSD | 80,000 IOPS, 2,000 MiB/s, 64 TiB | <b>Almost everything</b>: systems, normal databases |
| gp2 | SSD | 16,000 IOPS, 250 MiB/s, 16 TiB | The predecessor. Switch to gp3, about 20% cheaper |
| <b>io2</b> Block Express | SSD | 256,000 IOPS, 4,000 MiB/s, 64 TiB | Large, important databases. Can be attached to several computers |
| <b>st1</b> | Hard disk | 500 IOPS (of 1 MiB), 16 TiB | Reading large files from front to back: logs, data warehouse |
| <b>sc1</b> | Hard disk | 250 IOPS (of 1 MiB), 16 TiB | Rarely needed, cheapest |

(State: December 2026. In older texts 10,000 or 16,000 IOPS are given as the limit for gp. "Magnetic" is no longer meant for new disks.)

<b>IOPS</b> = how many accesses per second. <b>Throughput</b> = how many megabytes per second. Both are limits, and you hit the one that comes first:

```py
def reach(iops_limit, mb_limit, block_kb):
    by_iops = iops_limit * block_kb / 1024
    return f"{min(by_iops, mb_limit):6.0f} MiB/s, limited by the {'accesses' if by_iops < mb_limit else 'throughput'}"
print("gp3 as you get it (3,000 IOPS, 125 MiB/s):")
for name, kb in (("database, 8 kB", 8), ("mixed, 64 kB", 64), ("large files, 1 MB", 1024)): print(f"  {name:<20}{reach(3000, 125, kb)}")
print("gp2 gave 3 IOPS per GB:", {f"{gb} GB": max(100, min(16000, 3 * gb)) for gb in (20, 100, 1000)}, "| gp3: always at least 3,000")
```

Output:

```text
gp3 as you get it (3,000 IOPS, 125 MiB/s):
  database, 8 kB          23 MiB/s, limited by the accesses
  mixed, 64 kB           125 MiB/s, limited by the throughput
  large files, 1 MB      125 MiB/s, limited by the throughput
gp2 gave 3 IOPS per GB: {'20 GB': 100, '100 GB': 300, '1000 GB': 3000} | gp3: always at least 3,000
```

A database with small blocks needs IOPS, a video archive needs throughput. With gp3 you buy both <b>separately</b> from the size. With gp2 you had to buy a huge disk just to get speed.

And the computer sets a limit too: a small instance can not make use of a fast disk.

There are also newer types with an <b>a</b> at the end (gp3a, io2a), which charge only for what is really stored.

---

## EBS or instance store?

| | EBS | Instance store |
| --- | --- | --- |
| Where | In the network | Built into the host |
| After <b>stopping</b> | Still there | <b>Empty</b> |
| After <b>terminating</b> | The system disk is deleted by default, others stay | Empty |
| After a restart | There | There |
| Move to another computer | Yes, in the same zone | No |
| Speed | Good | Highest |
| For | Everything that is to stay | Cache, intermediate results, databases that copy themselves |

An old rule says "EBS-backed means that data survive terminating". That is only half true: for the <b>system disk</b> the switch <code>DeleteOnTermination</code> is on by default.

---

## Snapshots

![Only what is new is copied](cs-ebs-snapshots.svg)

```py
class Disk:
    def __init__(self, n): self.blocks = {i: "v0" for i in range(n)}
def snapshot(disk, last): return {i: b for i, b in disk.blocks.items() if last is None or last.get(i) != b}
d, full, chain = Disk(100), None, []
for day, changes in enumerate(([], [3, 7], [7, 50, 51], [])):
    for b in changes: d.blocks[b] = f"v{day}"
    s = snapshot(d, full); chain.append(s); full = dict(d.blocks); print(f"day {day}: {len(changes)} blocks changed, {len(s)} copied")
restored = {}; [restored.update(s) for s in chain]; print("restored is the same:", restored == d.blocks, "| stored:", sum(map(len, chain)), "instead of", 4 * 100)
```

Output:

```text
day 0: 0 blocks changed, 100 copied
day 1: 2 blocks changed, 2 copied
day 2: 3 blocks changed, 3 copied
day 3: 0 blocks changed, 0 copied
restored is the same: True | stored: 105 instead of 400
```

(In the model you need all the parts of the chain. With AWS you may delete any snapshot, and it keeps the blocks that others still need.)

- Can be copied to <b>another region</b> or account. That is your insurance against fire, and against blackmail.
- New disks from a snapshot are slow at first, because blocks are only fetched on first access. There is an extra option against this (Fast Snapshot Restore).
- <b>Data Lifecycle Manager</b> or AWS Backup: every night, keep 14 days.
- A snapshot of a running database is like after a power cut. It must be able to recover from that: [Backup and Recovery](/wiki/computer-science/backup-and-recovery).

---

## AMI: the ready-made computer

An AMI contains: snapshot of the system disk, processor type (Intel or ARM), and who may use it.

```py
import boto3
from moto import mock_aws
with mock_aws():
    ec2 = boto3.client("ec2"); base = ec2.describe_images(Owners=["amazon"])["Images"][0]["ImageId"]
    vm = ec2.run_instances(ImageId=base, InstanceType="t3.small", MinCount=1, MaxCount=1)["Instances"][0]["InstanceId"]
    mine = ec2.create_image(InstanceId=vm, Name="shop-2026-12-31")["ImageId"]                    # the finished computer becomes a template
    three = ec2.run_instances(ImageId=mine, InstanceType="t3.small", MinCount=3, MaxCount=3)["Instances"]
    print("three equal ones from", [i["Name"] for i in ec2.describe_images(ImageIds=[mine])["Images"]], "->", len(three))
    ec2.deregister_image(ImageId=mine); print("template removed, the computers keep running:", {i["State"]["Name"] for r in ec2.describe_instances(InstanceIds=[i["InstanceId"] for i in three])["Reservations"] for i in r["Instances"]})
```

Output:

```text
three equal ones from ['shop-2026-12-31'] -> 3
template removed, the computers keep running: {'running'}
```

Life of an AMI: create → start computers from it → copy to other regions → deregister. After deregistering, the <b>snapshots</b> stay and go on costing money, unless you delete them as well.

### Baked in or set up on starting?

| | "Golden image": everything baked in | Script on the first start |
| --- | --- | --- |
| Ready after | Under a minute | Several minutes |
| Same everywhere | Yes | If the internet delivers the same today as yesterday |
| Change | Build a new image | Change the script |

For Auto Scaling baked in is better: in a rush nobody wants to wait five minutes. Tools: EC2 Image Builder, Packer. Containers are the same idea one size smaller: [Docker](/wiki/computer-science/docker).

---

## Common mistakes

- <b>Important things on the instance store.</b>
- <b>Forgotten disks.</b> Computer deleted, disk stays, bill too.
- <b>io2 because "database".</b> Measure first. gp3 is usually enough.
- <b>Passwords in an AMI.</b> Everybody who starts it has them. Public AMIs even more so.
- <b>Snapshots only in the same account.</b> Whoever takes over the account also deletes them.
- <b>Not encrypting.</b> Can be switched on as a default per region, costs nothing noticeable.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between EBS and instance store?

EBS is network storage that exists independently of the instance. Instance store is a local disk whose content is lost on stopping.
</toggle>

<toggle>
How do snapshots work?

Incrementally: only changed blocks are saved to S3. Each snapshot can nevertheless be restored on its own.
</toggle>

<toggle>
How do you move a disk to another zone?

Create a snapshot and create a new disk from it in the other zone.
</toggle>

<toggle>
What is the difference between IOPS and throughput?

IOPS is the number of accesses, throughput the amount of data per second. Small blocks reach the IOPS limit, large ones the throughput limit.
</toggle>

<toggle>
What does an AMI contain?

The template for the system disk, the architecture, start permissions and the assignment of disks.
</toggle>

<toggle>
How do you enlarge a disk while it is running?

Enlarge the volume, then the partition and the file system in the operating system. Shrinking is not possible.
</toggle>

---

## Interview cheatsheet

- gp3 unless there is a reason.
- EBS stays, instance store goes.
- Disk = one zone. Snapshot = region.
- AMI = mould.
- Deregister ≠ snapshots deleted.

## Where this leads

- [EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers): the computer to go with it
- [Disks, SSDs and RAID](/wiki/computer-science/disks-ssds-and-raid): what IOPS really are
- [S3: Object Storage](/wiki/computer-science/s3-object-storage): when a disk is the wrong thing
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): rolling out new images safely

Sources: [AWS, EBS volume types](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html), [gp3 limits raised, September 2025](https://aws.amazon.com/about-aws/whats-new/2025/09/amazon-ebs-size-provisioned-performance-gp3-volumes). The AMI example ran against the simulator moto, not against AWS.
