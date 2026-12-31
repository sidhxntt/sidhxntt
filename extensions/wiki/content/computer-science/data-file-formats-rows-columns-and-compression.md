---
title: "Data File Formats: Rows, Columns and Compression"
slug: "data-file-formats-rows-columns-and-compression"
section: "Data Mining & Spark"
group: "Big Data Basics"
order: 8001
icon: "🗂️"
cover: "https://images.unsplash.com/photo-1573566472937-1fa7a6230e93"
coverPosition: "50%"
---

<callout icon="🗂️" color="blue_bg">
<b>How you write a table into a file decides how quickly you can read it later. The biggest choice: row by row, or column by column.</b>

- <b>Rows</b> (CSV, JSON lines, Avro): good for writing and for reading whole records
- <b>Columns</b> (Parquet, ORC): good for questions such as "the sum of one column over a billion rows"
- Column files also compress much better, because similar values lie next to each other
</callout>


<table-of-contents />

---

## In plain words

You collect index cards about your friends: name, city, birthday.

<b>One card per friend.</b> A new friend: write one card, finished. "Tell me everything about Meera": pull one card. "Which cities do my friends live in?": pick up every single card. That is <b>row storage</b>.

<b>One sheet per property.</b> A sheet with all the names, one with all the cities, one with all the birthdays, in the same order. "Which cities?": take one sheet. And because Pune appears forty times in a row, you just write "Pune × 40". But a new friend means writing on three sheets. That is <b>column storage</b>.

Where the comparison stops: with three sheets it is easy to put a friend together again. With 200 columns and one wanted row, that becomes laborious.

---

## The formats

| Format | Text or binary | Layout | Knows its types? | Typical use |
| --- | --- | --- | --- | --- |
| CSV | Text | Rows | No | Exchange with people and spreadsheets |
| JSON lines | Text | Rows | Partly | Logs, answers from APIs, nested data |
| Avro | Binary | Rows | Yes, the schema is in the file | Messages, storing events one by one |
| Parquet | Binary | Columns | Yes | Analysis, data lakes. The standard |
| ORC | Binary | Columns | Yes | Analysis, mainly around Hive |

How single records become bytes (JSON, Protobuf, Avro) is explained in [Serialisation: JSON, Protobuf and Avro](/wiki/computer-science/serialisation-json-protobuf-and-avro). This page is about whole files.

---

## Worked example: one table, four files

500,000 sales, seven columns, written in four ways:

```py
import csv, json, os, random, tempfile, time
import fastavro, pyarrow as pa, pyarrow.csv as pc, pyarrow.parquet as pq
random.seed(1); os.chdir(tempfile.mkdtemp()); n = 500_000
cities, items = ["Pune", "Delhi", "Mumbai", "Chennai"], ["tea", "milk", "rice", "eggs", "jam"]
rows = [{"id": i, "day": f"2025-{1 + i * 12 // n:02d}-{1 + i % 28:02d}", "city": random.choice(cities), "item": random.choice(items),
         "qty": random.randint(1, 9), "price": round(random.uniform(10, 500), 2), "note": "delivered to the front door"} for i in range(n)]
with open("s.csv", "w", newline="") as f: w = csv.DictWriter(f, rows[0]); w.writeheader(); w.writerows(rows)
with open("s.jsonl", "w") as f: f.writelines(json.dumps(r) + "\n" for r in rows)
kinds = dict(id="long", day="string", city="string", item="string", qty="int", price="double", note="string")
with open("s.avro", "wb") as f: fastavro.writer(f, {"type": "record", "name": "sale", "fields": [{"name": k, "type": v} for k, v in kinds.items()]}, rows, codec="deflate")
table = pa.Table.from_pylist(rows); pq.write_table(table, "s.parquet", compression="zstd")

def timed(f): t = time.perf_counter(); r = f(); return r, (time.perf_counter() - t) * 1000
jobs = {"s.csv": lambda: sum(float(r["price"]) for r in csv.DictReader(open("s.csv"))), "s.jsonl": lambda: sum(json.loads(l)["price"] for l in open("s.jsonl")),
        "s.avro": lambda: sum(r["price"] for r in fastavro.reader(open("s.avro", "rb"))), "s.parquet": lambda: pa.compute.sum(pq.read_table("s.parquet", columns=["price"])["price"]).as_py()}
import pyarrow.compute
print(f"{'file':<11}{'size':>9}{'sum of one column':>20}")
for name, job in jobs.items(): total, ms = timed(job); print(f"{name:<11}{os.path.getsize(name) / 1e6:6.1f} MB{ms:16.0f} ms   {total:,.0f}")
```

Output:

```text
file            size   sum of one column
s.csv        33.3 MB             765 ms   127,500,326
s.jsonl      67.3 MB             876 ms   127,500,326
s.avro        6.1 MB             969 ms   127,500,326
s.parquet     2.4 MB              14 ms   127,500,326
```

Parquet reads only the column it needs, already has numbers and not text, and does the work in C++. Be fair, though: part of the time difference is Python itself, which has to go through the other files line by line.

---

## Why columns shrink so well

Next to each other lie values of the same kind. That allows simple and very effective tricks <b>before</b> any general compression:

![Three tricks for similar neighbours](cs-column-tricks.svg)

- <b>Dictionary:</b> write each different value once and then only small numbers.
- <b>Run length:</b> "the same 40 times" in place of forty copies.
- <b>Differences:</b> 1000, 1001, 1002 become 1000, +1, +1.

```py
import pyarrow as pa, pyarrow.parquet as pq, os, random, tempfile
random.seed(2); os.chdir(tempfile.mkdtemp()); n = 300_000
def size(values, **k): pq.write_table(pa.table({"x": values}), "t.parquet", **k); return os.path.getsize("t.parquet") / 1000
city = [random.choice(["Pune", "Delhi", "Mumbai", "Chennai"]) for _ in range(n)]
print(f"cities as plain text:             {sum(map(len, city)) / 1000 + n * 4 / 1000:7.0f} KB")
print(f"with a dictionary:                {size(city, compression='none'):7.0f} KB")
print(f"the same values, sorted:          {size(sorted(city), compression='none'):7.0f} KB")
print(f"running numbers, plain:           {size(list(range(n)), compression='none', use_dictionary=False):7.0f} KB")
print(f"running numbers, as differences:  {size(list(range(n)), compression='none', use_dictionary=False, column_encoding='DELTA_BINARY_PACKED'):7.0f} KB")
```

Output:

```text
cities as plain text:                2852 KB
with a dictionary:                     77 KB
the same values, sorted:                1 KB
running numbers, plain:              2402 KB
running numbers, as differences:        8 KB
```

<b>Sorting helps twice:</b> equal values come together, and, as you will see in a moment, whole parts of the file can be skipped.

---

## Inside a Parquet file

![Read the end first, then jump](cs-parquet-inside.svg)

- The table is cut into <b>row groups</b>, for example a million rows each.
- In each row group, every column is stored in one piece, the <b>column chunk</b>, made of small <b>pages</b>.
- At the <b>end</b> is the <b>footer</b>: the schema, where each piece begins, and for each piece the smallest and largest value. It stands at the end because these things are only known once everything has been written.

A reader starts with the footer and then skips whatever cannot match. Two savings with names:

- <b>Column pruning:</b> read only the columns asked for.
- <b>Predicate pushdown:</b> if the largest day in a row group is March, a question about June need not look inside.

```py
import pyarrow as pa, pyarrow.parquet as pq, random, os, tempfile
random.seed(3); os.chdir(tempfile.mkdtemp()); n = 400_000; days = [i * 365 // n for i in range(n)]
for name, d in (("sorted by day", days), ("in random order", random.sample(days, n))):
    pq.write_table(pa.table({"day": d, "x": list(range(n))}), "d.parquet", row_group_size=50_000); m = pq.ParquetFile("d.parquet").metadata
    s = [m.row_group(i).column(0).statistics for i in range(m.num_row_groups)]
    print(f"{name:<16} must read {sum(x.min <= 200 <= x.max for x in s)} of {m.num_row_groups} row groups for day 200 | first groups: {[(x.min, x.max) for x in s[:3]]}")
```

Output:

```text
sorted by day    must read 1 of 8 row groups for day 200 | first groups: [(0, 45), (45, 91), (91, 136)]
in random order  must read 8 of 8 row groups for day 200 | first groups: [(0, 364), (0, 364), (0, 364)]
```

Same data, same question: one group or all eight, depending only on the order.

---

## Compression: small or quick?

| Method | Character |
| --- | --- |
| gzip | Small, slowish. Understood everywhere |
| Snappy, LZ4 | Very quick, less small |
| Zstandard (zstd) | Nearly as small as gzip or smaller, and much quicker. A good default today |
| bzip2, xz | Very small, very slow. For archives |

```py
import gzip, lzma, random, time, zstandard
random.seed(4); data = "\n".join(f'{{"id": {i}, "city": "{random.choice(["Pune", "Delhi"])}", "ok": true, "ms": {random.randint(5, 900)}}}' for i in range(120_000)).encode()
print(f"original {len(data) / 1e6:.1f} MB")
for name, pack, unpack in (("gzip", lambda: gzip.compress(data, 6), gzip.decompress), ("zstd", lambda: zstandard.compress(data, 3), zstandard.decompress), ("xz", lambda: lzma.compress(data), lzma.decompress)):
    t = time.perf_counter(); p = pack(); a = time.perf_counter(); assert unpack(p) == data; b = time.perf_counter()
    print(f"{name:<5} {len(p) / len(data):5.1%} of the size, pack {(a - t) * 1000:5.0f} ms, unpack {(b - a) * 1000:4.0f} ms")
```

Output:

```text
original 6.4 MB
gzip   9.6% of the size, pack    58 ms, unpack    8 ms
zstd  10.6% of the size, pack    10 ms, unpack    4 ms
xz     6.1% of the size, pack  3586 ms, unpack   31 ms
```

<callout icon="⚠️" color="yellow_bg">
<b>Can the file be split?</b> Big data tools let many machines read one file at the same time. A <code>.csv.gz</code> can only be unpacked from the start, so one machine does all the work. Parquet, ORC and Avro compress <b>inside</b>, block by block, and can always be divided.
</callout>


---

## The problem of small files

Ten thousand files of 100 KB are far slower to read than eight files of 128 MB: each one has to be found, opened, and its footer read. They come from streams that write every few seconds, or from too many partitions. The cure is to merge them regularly (<b>compaction</b>). A size from 128 MB to 1 GB is a good target.

---

## The trouble with CSV

It looks simple, and that is the trap:

```py
import csv, io
line = 'Asha,"Rao, Dr.",00417,1.5,,"said ""hi"""'
print("cut at commas:  ", line.split(","))
print("with a library: ", next(csv.reader(io.StringIO(line))))
print("the number 00417 as a number:", int("00417"))
```

Output:

```text
cut at commas:   ['Asha', '"Rao', ' Dr."', '00417', '1.5', '', '"said ""hi"""']
with a library:  ['Asha', 'Rao, Dr.', '00417', '1.5', '', 'said "hi"']
the number 00417 as a number: 417
```

- Commas, quotation marks and line breaks may be part of the values.
- Nobody knows the types. Is 00417 a number or a postcode? Is empty the same as nothing?
- The character set is not noted anywhere. That is why ä turns into Ã¤.
- In some countries the decimal sign is a comma.

Use CSV to exchange data with people, and nothing else.

---

## Which one when?

| Situation | Take |
| --- | --- |
| Send a table to a colleague | CSV |
| Write logs line by line | JSON lines |
| Events into a queue, one by one | Avro or Protobuf |
| Analysis of large tables | Parquet |
| Settings read by people | YAML or JSON |

---

## Common mistakes

- <b>Parquet for single rows that change all the time.</b> It is written once and then only read. For changes you need a database or a table format on top.
- <b>One giant JSON array</b> in place of JSON lines. You have to read it all to get the first record.
- <b>Compressing again what is already compressed</b>, such as Parquet or pictures.
- <b>Reading all columns</b> (<code>SELECT *</code>) from a column file. That throws its advantage away.

---

## Deep dive (interview Q&A)

<toggle>
Row or column storage: what is the difference?

Row storage keeps all fields of a record together, which is good for writing and reading single records. Column storage keeps all values of a column together, which is good for analysis and compresses better.
</toggle>

<toggle>
Why is Parquet quick for analysis?

It reads only the needed columns, skips row groups by their minimum and maximum, and has little to read thanks to its encodings.
</toggle>

<toggle>
Why is the metadata at the end of a Parquet file?

Because positions and statistics are known only after writing. That way the file can be written in a single pass.
</toggle>

<toggle>
Why is a large gzip file a problem for Spark?

It cannot be divided, so a single task has to unpack it from the start.
</toggle>

<toggle>
Avro or Parquet?

Avro for records that arrive one at a time and are read whole. Parquet for tables that are queried by column.
</toggle>

---

## Interview cheatsheet

- Rows to write, columns to analyse.
- Parquet: row groups, column chunks, footer with min and max.
- Dictionary, run length, differences, then zstd.
- Sort by what you filter on.
- Few large files, never thousands of tiny ones.

## Where this leads

- [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet): Iceberg and Delta manage many Parquet files as one table
- [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics): the same choice of rows or columns, for whole databases
- [Database Partitioning](/wiki/system-design/database-partitioning): skipping data by folder before even opening a file

Sources: [Parquet file format](https://parquet.apache.org/docs/file-format/). The programs were run in Python with pyarrow and fastavro. The times are from one machine.
