---
title: "Types of Data You Can Mine"
slug: "types-of-data-you-can-mine"
section: "Data Mining & Spark"
group: "Data Mining"
order: 8006
icon: "🧺"
cover: "https://images.unsplash.com/photo-1625039217696-403773390a30"
coverPosition: "50%"
---

<callout icon="🧺" color="green_bg">
<b>Before you search, you should know what you are holding. A table, a photo and a stream of sensor values need completely different tools.</b>

- <b>Structured</b> (tables), <b>semi-structured</b> (JSON, XML), <b>unstructured</b> (text, pictures, sound)
- The order in unstructured data exists. It is only <b>not written down</b>
- For every kind there are places to store it and questions that suit it
</callout>


<table-of-contents />

---

## In plain words

Your kitchen has three kinds of storage:

- The <b>cutlery drawer</b>. Every knife in its compartment. You find it in the dark. That is <b>structured</b>.
- <b>Lunch boxes with labels</b>: "Mia, vegetarian, Tuesday". Each one different inside, but the label helps. That is <b>semi-structured</b>.
- The <b>box with "miscellaneous"</b>. It is all in there, but you have to look at each thing. That is <b>unstructured</b>.

Where the comparison stops: you can not turn the box into a cutlery drawer without throwing things away. With data you keep the original <b>and</b> make a table from it.

---

## Three degrees of order

![From the drawer to the box](cs-data-order.svg)

The same order in three ways. How much work is it to find the amount?

```py
import csv, io, json, re
table = "order,customer,amount\n17,Mia,24.90\n"
print("structured:     ", next(csv.DictReader(io.StringIO(table)))["amount"])
doc = '{"order": 17, "customer": {"name": "Mia"}, "items": [{"name": "book", "price": 19.90}, {"name": "pen", "price": 5.00}]}'
print("semi-structured:", f"{sum(i['price'] for i in json.loads(doc)['items']):.2f}")
for text in ("Hello, I am Mia. I ordered a book for 19.90 and a pen for 5.00 euros.", "Hi, the book (nineteen ninety) and the pen, a fiver, have not arrived!"):
    found = [float(x) for x in re.findall(r"\d+\.\d\d", text)]; print("unstructured:   ", f"{sum(found):.2f}" if found else "nothing found, though every human can read it")
```

Output:

```text
structured:      24.90
semi-structured: 24.90
unstructured:    24.90
unstructured:    nothing found, though every human can read it
```

| | Structured | Semi-structured | Unstructured |
| --- | --- | --- | --- |
| Form | Fixed columns | Names included, may vary | None |
| Examples | Database, spreadsheet | JSON, XML, log files, e-mail header | Text, picture, sound, video, PDF |
| Stored in | Relational database | Document database, also as JSON in PostgreSQL | Object storage |
| Asked with | SQL | SQL with JSON functions, paths | Models |

It is often said that 80% of all data are unstructured. Nobody knows the exact figure, but the tendency is certainly right: videos alone are gigantic.

---

## The sources one by one

### Flat files

CSV, text, logs. Everyone can read them, everyone can produce them. But there is <b>nobody who checks</b>:

```py
import io, pandas as pd
raw = "id;postcode;amount;date\n1;01067;1.234,50;03/04/2026\n2;80331;99,00;12/31/2026\n"
print(pd.read_csv(io.StringIO(raw), sep=";").to_dict("records")[0])
print(pd.read_csv(io.StringIO(raw), sep=";", dtype={"postcode": str}, decimal=",", thousands=".").to_dict("records")[0])
```

Output:

```text
{'id': 1, 'postcode': 1067, 'amount': '1.234,50', 'date': '03/04/2026'}
{'id': 1, 'postcode': '01067', 'amount': 1234.5, 'date': '03/04/2026'}
```

The first attempt eats the leading zero of the postcode, and the amount is a text. And is <code>03/04/2026</code> in March or in April? It is not in the file. Better formats: [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression).

### Relational databases

Tables with keys and rules. The best source, because someone has already made sure of order: [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints). Watch out: a query over the whole history can bring the <b>shop</b> to its knees. Ask a copy.

### Transactional databases

They hold what happens at the moment: one row per booking. "Transactional" refers to the way of working (all or nothing: [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs)), not to another kind of data. Ideal for "what was in the <b>same basket</b>?": [The Apriori Algorithm](/wiki/computer-science/the-apriori-algorithm).

### Data warehouse

Already collected and tidied up from many sources, for analyses: [Data Lakehouse: Iceberg, Delta & Parquet](/wiki/system-design/data-lakehouse-iceberg-delta-parquet). If you have one, begin there.

### Time series

A value with a time, again and again: temperature, share price, clicks. What is special about it is the <b>order</b>. Whoever shuffles the rows destroys it:

```py
import numpy as np, pandas as pd
t = pd.date_range("2026-01-05", periods=24 * 28, freq="h"); rng = np.random.default_rng(0)
visits = pd.Series(100 + 60 * np.sin((t.hour - 9) / 24 * 2 * np.pi) - 40 * (t.dayofweek >= 5) + rng.normal(0, 8, len(t)), t)
print("busiest hour:", visits.groupby(t.hour).mean().idxmax(), "o'clock | quietest day:", visits.groupby(t.day_name()).mean().idxmin()); print("similar to an hour ago:", round(visits.autocorr(1), 2), "| to a day ago:", round(visits.autocorr(24), 2), "| after shuffling:", round(pd.Series(rng.permutation(visits.values)).autocorr(24), 2))
```

Output:

```text
busiest hour: 16 o'clock | quietest day: Saturday
similar to an hour ago: 0.94 | to a day ago: 0.87 | after shuffling: 0.01
```

### Spatial data

Points, lines, areas: branches, roads, districts. The questions are "how far?", "inside or outside?". For that there are special indexes, for instance in PostGIS. A trap: on a sphere, degrees are not metres:

```py
from math import radians, sin, cos, asin, sqrt
def km(a, b): (la, lo), (lb, lp) = [tuple(map(radians, p)) for p in (a, b)]; return 2 * 6371 * asin(sqrt(sin((lb - la) / 2) ** 2 + cos(la) * cos(lb) * sin((lp - lo) / 2) ** 2))
print("one degree of longitude: at the equator", round(km((0, 0), (0, 1))), "km, in Berlin", round(km((52.5, 13), (52.5, 14))), "km"); print("Bangalore to Mumbai:", round(km((12.97, 77.59), (19.08, 72.88))), "km as the crow flies")
```

Output:

```text
one degree of longitude: at the equator 111 km, in Berlin 68 km
Bangalore to Mumbai: 845 km as the crow flies
```

### Multimedia

Pictures, sound, video. A computer sees only numbers. Today a model turns them into a <b>list of numbers with meaning</b>, an embedding, with which you can search and group: [Tokens and Context Windows](/wiki/computer-science/tokens-and-context-windows), [Convolutional Neural Networks (CNNs)](/wiki/computer-science/convolutional-neural-networks-cnns). Next to that, the <b>information about it</b> (when, where, with which camera) is often the quickest gold mine.

### Web

Pages, linked with each other. Three things can be mined: the <b>content</b> (texts, prices), the <b>structure</b> (who links to whom, that is how Google began: [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity)) and the <b>use</b> (who clicks on what). How to fetch it, and when you may: [Data Wrangling and Web Scraping](/wiki/computer-science/data-wrangling-and-web-scraping).

### Graphs and networks

Who knows whom, who sends money to whom? The <b>connections</b> say more than the individual points: [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs).

### Streams

Data that never end: sensors, clicks, payments. You can not look at them "all at once", only through a window: [Stream Processing](/wiki/system-design/stream-processing).

---

## Which question suits which?

| Data | Typical find |
| --- | --- |
| Baskets | "Whoever buys A also buys B" |
| Customer table | Groups of similar customers |
| Time series | Season, trend, "something was wrong here" |
| Places | Where is a branch missing? |
| Texts | What are people complaining about? |
| Networks | Rings of fraudsters |

---

## Check the source

Before you spend a week on it, ask:

1. <b>Who</b> collected it, and what for?
2. <b>Who is missing?</b> A survey on the internet does not reach those without internet.
3. <b>How old</b> is it?
4. What does an <b>empty field</b> mean: zero, unknown or not asked?
5. <b>May I</b> use it? Personal data, licence, contract.

Question 2 is the one most often forgotten. In the Second World War the plan was to reinforce returning planes where they had the most bullet holes. The statistician Abraham Wald said: the other way round. The planes hit in the <b>other</b> places did not come back.

---

## Common mistakes

- <b>Reading in without looking.</b> Print the first ten rows.
- <b>Postcodes and telephone numbers as numbers.</b>
- <b>Time without a time zone</b>: [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers).
- <b>Mining on the live database.</b>
- <b>Forcing pictures or text into tables</b> and throwing away the original.
- <b>Never asking who is missing.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between structured and semi-structured data?

Structured data follow a fixed schema. Semi-structured data carry their field names with them, and the fields may vary.
</toggle>

<toggle>
Is a CSV file structured?

In form yes, but without enforced types and rules. In practice it has to be checked.
</toggle>

<toggle>
What is special about time series?

The order and the distance in time carry information. Neighbouring values resemble each other, so you must not split them at random.
</toggle>

<toggle>
How do you make unstructured data usable?

By extracting features or embeddings, or by having a model extract fields into a table.
</toggle>

<toggle>
What is survivorship bias?

Only what survived a selection is in the data. Conclusions from it are distorted.
</toggle>

<toggle>
What is web mining?

Mining of content, link structure and usage data of the web.
</toggle>

---

## Interview cheatsheet

- Structured, semi, unstructured.
- CSV: check types, characters, dates.
- Time series: keep the order.
- Places: distance on a sphere.
- Who is missing in the data?

## Where this leads

- [KDD: From Raw Data to Knowledge](/wiki/computer-science/kdd-from-raw-data-to-knowledge): what happens with it afterwards
- [Data Wrangling and Web Scraping](/wiki/computer-science/data-wrangling-and-web-scraping): getting them into shape
- [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression): how files are built
- [Types Of Databases](/wiki/system-design/types-of-databases): where to put what

Sources: [pandas, reading CSV](https://pandas.pydata.org/docs/user_guide/io.html#csv-text-files), [PostGIS](https://postgis.net/docs/), [American Mathematical Society on Abraham Wald](https://www.ams.org/publicoutreach/feature-column/fc-2016-06).
