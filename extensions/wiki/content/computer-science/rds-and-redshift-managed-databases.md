---
title: "RDS and Redshift: Managed Databases"
slug: "rds-and-redshift-managed-databases"
section: "Cloud & DevOps"
group: "AWS"
order: 6012
icon: "🛢️"
cover: "https://images.unsplash.com/photo-1601066525716-3cca33c6d4c6"
coverPosition: "50%"
---

<callout icon="🛢️" color="blue_bg">
<b>RDS is your ordinary database, for example PostgreSQL, with a caretaker. The caretaker makes backups, installs updates and holds a second one ready. The tables and the slow queries remain your job.</b>

- <b>Multi-AZ</b> = second database for the <b>emergency</b>. <b>Read replica</b> = second database for <b>more reading</b>. Not the same
- <b>Aurora</b> = Amazon's own version of PostgreSQL and MySQL, with separate storage
- <b>Redshift</b> = for analysing billions of rows, not for the shop's orders
</callout>


<table-of-contents />

---

## In plain words

You can run a <b>garden</b> in three ways:

- <b>Your own garden</b> (a database on your own EC2 computer): you mow, water, prune. Total freedom, total work.
- <b>A garden with a gardener</b> (RDS): the gardener mows and waters. You decide what is planted. But you do not get the key to the tool shed.
- <b>A hotel park</b> (Aurora Serverless, DynamoDB): it is simply there. It grows when guests come.

Where the comparison stops: a gardener notices if you have planted something in a bad place. RDS does not. If an index is missing, it looks after your slow database very conscientiously.

---

## What the caretaker does, and what he does not

| RDS does it | You do it |
| --- | --- |
| Installing and starting | Choosing engine and size |
| Backups every day, restoring to any point in time | Testing whether restoring really works |
| Installing updates in a time window | Moving to a new major version on time |
| Switching over on a failure | Building the connection up again in the program |
| Replacing broken disks | Tables, indexes, queries: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side) |

What you <b>do not</b> get: access to the operating system, the real superuser, and any extension you like.

<b>Engines:</b> PostgreSQL, MySQL, MariaDB, Oracle, SQL Server and Db2. And Aurora, which behaves like PostgreSQL or like MySQL. (Many texts still say Aurora can only do MySQL.)

---

## Multi-AZ or read replica?

This is <b>the</b> exam question about RDS.

![Left insurance, right reinforcement](cs-rds-multiaz-replica.svg)

| | Multi-AZ | Read replica |
| --- | --- | --- |
| For | <b>Reliability</b> | <b>Speed</b> in reading |
| Copying | At the same time (synchronous) | A little later (asynchronous) |
| Can it be read? | The classic one: <b>no</b>. It only waits | Yes, that is what it is for |
| On a failure | Takes over by itself, usually after 60 to 120 seconds | Only if you promote it by hand |
| Where | Another zone | Same or another region |
| Address | Stays the same | Has its own |

There is a third variant, the <b>Multi-AZ cluster</b>: one that writes and two that can be read <b>and</b> take over, usually in under 35 seconds. Only for PostgreSQL and MySQL.

What "a little later" means in practice:

```py
log = ["address: old street", "note: a", "note: b", "address: new street"]
address = lambda entries: [e for e in entries if e.startswith("address")][-1]
print("main:   ", address(log)); print("replica:", address(log[:-1]), "  <- one entry behind")
```

Output:

```text
main:    address: new street
replica: address: old street   <- one entry behind
```

The customer changes his address, sees the old one and changes it again. Whoever wants to read what was <b>just</b> written asks the main database. More on this: [Database Replication](/wiki/system-design/database-replication).

---

## Creating one

```py
import boto3
from moto import mock_aws
with mock_aws():
    rds = boto3.client("rds")
    rds.create_db_instance(DBInstanceIdentifier="shop", Engine="postgres", DBInstanceClass="db.t4g.medium", AllocatedStorage=50, StorageType="gp3",
                           MasterUsername="shopadmin", ManageMasterUserPassword=True,          # AWS invents the password and keeps it in Secrets Manager
                           MultiAZ=True, BackupRetentionPeriod=14, StorageEncrypted=True, PubliclyAccessible=False, DeletionProtection=True)
    rds.create_db_instance_read_replica(DBInstanceIdentifier="shop-read", SourceDBInstanceIdentifier="shop")
    for d in rds.describe_db_instances()["DBInstances"]: print(d["DBInstanceIdentifier"], "|", d["Engine"], "| copy of " + d["ReadReplicaSourceDBInstanceIdentifier"] if d.get("ReadReplicaSourceDBInstanceIdentifier") else f"| Multi-AZ: {d['MultiAZ']} | backups: {d['BackupRetentionPeriod']} days")
    try: rds.delete_db_instance(DBInstanceIdentifier="shop", SkipFinalSnapshot=True)
    except Exception as e: print("delete:", type(e).__name__, "- deletion protection is on")
```

Output:

```text
shop | postgres | Multi-AZ: True | backups: 14 days
shop-read | postgres | copy of shop
delete: ClientError - deletion protection is on
```

The five switches from <code>MultiAZ</code> to <code>DeletionProtection</code> belong in every production database: second zone, backup, encryption, not public, protected against deleting.

### Backups

- <b>Automatic:</b> kept for up to <b>35</b> days. Together with the log you can go back to any second, up to about five minutes ago.
- <b>By hand</b> (snapshot): stays until you delete it.
- Restoring always creates a <b>new</b> database with a new address. It never overwrites the old one.

How this works inside: [Backup and Recovery](/wiki/computer-science/backup-and-recovery).

---

## Aurora: storage and computer separated

![One shared storage for all](cs-aurora-storage.svg)

With normal PostgreSQL every copy has its own disk and has to write everything again. With Aurora there is <b>one</b> storage which all share. It keeps every block <b>six</b> times in three zones.

- Up to <b>15</b> readers, which lag behind by very little, because they read the same storage.
- A new reader is ready in minutes, because nothing has to be copied.
- <b>Writing</b> needs 4 of 6 copies, <b>reading</b> (for repairs) 3 of 6. So a whole zone may fail, and writing goes on:

```py
for lost, what in ((0, "all fine"), (1, "one disk"), (2, "a whole zone"), (3, "a zone and one disk more"), (4, "two zones")):
    left = 6 - lost; print(f"{what:<26} {left} of 6 | writing: {'yes' if left >= 4 else 'no ':<4}| reading: {'yes' if left >= 3 else 'no'}")
```

Output:

```text
all fine                   6 of 6 | writing: yes | reading: yes
one disk                   5 of 6 | writing: yes | reading: yes
a whole zone               4 of 6 | writing: yes | reading: yes
a zone and one disk more   3 of 6 | writing: no  | reading: yes
two zones                  2 of 6 | writing: no  | reading: no
```

- <b>Aurora Serverless</b> grows and shrinks by itself, down to zero in breaks. Good for irregular load, more expensive with constant load.

---

## Too many connections: RDS Proxy

Every connection to PostgreSQL is a process of its own and costs memory. A thousand Lambda functions = a thousand connections = trouble. A <b>pool</b> in front shares a few connections among many:

```py
import random; random.seed(1)
clients, busy = 1000, .03                                            # each one uses the database only 3% of the time
at_once = [sum(random.random() < busy for _ in range(clients)) for _ in range(500)]
print("without a proxy:", clients, "connections"); print("really needed at the same time: on average", round(sum(at_once) / 500), "at most", max(at_once))
```

Output:

```text
without a proxy: 1000 connections
really needed at the same time: on average 30 at most 45
```

---

## Redshift: the one for analysing

An ordinary database answers "what did customer 4711 order?" in a millisecond. "Turnover per region and month in ten years" is a different kind of question. For that there is a <b>data warehouse</b>. The difference in detail: [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics).

![One distributes, all calculate](cs-redshift-mpp.svg)

- <b>Leader node:</b> takes the question, makes a plan, adds up the partial results.
- <b>Compute nodes:</b> each has a part of the data and calculates on it. This is called <b>MPP</b>, massively parallel processing.
- <b>By column</b> instead of by row, and compressed: [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression).

How the rows are distributed decides the speed. The slowest node determines when you are finished:

```py
import random; from collections import Counter; random.seed(4)
rows = [("DE" if random.random() < .7 else random.choice(["AT", "CH", "FR", "IT"]), random.randrange(100_000)) for _ in range(80_000)]
for name, key in (("by country", lambda r: sum(map(ord, r[0])) * 7), ("by customer", lambda r: r[1])):
    c = Counter(key(r) % 8 for r in rows); n = [c.get(i, 0) for i in range(8)]; print(f"distributed {name:<12}{n}  -> {80_000 / max(n):.1f} times as fast as one node, instead of 8")
```

Output:

```text
distributed by country  [5989, 0, 0, 12149, 0, 6100, 0, 55762]  -> 1.4 times as fast as one node, instead of 8
distributed by customer [9822, 10124, 10018, 10032, 10032, 9899, 9992, 10081]  -> 7.9 times as fast as one node, instead of 8
```

A good <b>distribution key</b> has many different values and is the column by which you join. By now Redshift chooses it itself if you let it (<code>DISTSTYLE AUTO</code>).

In the shop window today: <b>Redshift Serverless</b> (you pay while it calculates) and, since May 2026, the RG nodes with Graviton. The figures in older texts (160 GB on one node, from $0.25 an hour) come from node types that are no longer recommended. With <b>zero-ETL</b> the data come over from Aurora or RDS by themselves.

---

## Which database for what?

| Data | Service |
| --- | --- |
| Orders, customers, invoices | <b>RDS</b> or <b>Aurora</b> |
| Billions of simple accesses by key | <b>DynamoDB</b> |
| Analyses over everything | <b>Redshift</b>, or Athena directly on S3 |
| Very fast, may get lost | <b>ElastiCache</b>: [ElastiCache](/wiki/computer-science/elasticache) |
| Searching text | <b>OpenSearch</b> |
| Relationships | <b>Neptune</b> |
| Relational, in several regions at once | <b>Aurora DSQL</b> |

In doubt: PostgreSQL. The general decision: [Types Of Databases](/wiki/system-design/types-of-databases).

<b>Moving:</b> the <b>Database Migration Service</b> copies the old data and then keeps following the changes until you switch over. The standstill shrinks from hours to minutes.

---

## Common mistakes

- <b>Thinking Multi-AZ makes it faster.</b> The second one only waits, and writing even takes slightly longer.
- <b>Thinking a replica is a backup.</b> <code>DROP TABLE</code> arrives there too, a second later.
- <b>Reachable from the internet.</b>
- <b>Password in the code</b> instead of in Secrets Manager or via IAM.
- <b>Bigger computer instead of an index.</b>
- <b>Ignoring the end of a version.</b> After that extended support costs extra.
- <b>Redshift for the web application.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between Multi-AZ and a read replica?

Multi-AZ keeps a synchronous copy for failures, classically not readable. A read replica is asynchronous and relieves the main database when reading.
</toggle>

<toggle>
What happens in a Multi-AZ failover?

The standby becomes the main database and the DNS name points to it. The address stays the same, connections have to be built up again.
</toggle>

<toggle>
How does Aurora differ from RDS PostgreSQL?

Aurora separates computers and storage. All instances share one storage that keeps six copies in three zones.
</toggle>

<toggle>
How do you restore to 14:32?

With point-in-time recovery: the last backup plus the log up to 14:32, into a new instance.
</toggle>

<toggle>
Why is Redshift faster at analyses?

Column storage, compression and parallel calculation on many nodes.
</toggle>

<toggle>
What is a bad distribution key?

One with few or very unevenly distributed values. Then one node has most of the work.
</toggle>

<toggle>
What is RDS Proxy good for?

It shares a few database connections among many clients and shortens failovers.
</toggle>

---

## Interview cheatsheet

- Multi-AZ = insurance. Replica = reinforcement.
- Backup up to 35 days, restore = new instance.
- Aurora: 6 copies, 3 zones, 4 to write.
- Redshift: leader + compute, columns, MPP.
- Private, encrypted, protected.

## Where this leads

- [Databases and the DBMS](/wiki/computer-science/databases-and-the-dbms): what a database does anyway
- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): into the private part with it
- [High Availability](/wiki/system-design/high-availability): planning for failures
- [How to Scale Databases](/wiki/system-design/how-to-scale-databases): when one is not enough

Sources: [AWS, RDS Multi-AZ failover](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html), [backup retention](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html), [Aurora Serverless](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.how-it-works.html). The create example ran against the simulator moto, not against AWS.
