---
title: "Elasticsearch Architecture Essentials"
slug: "elasticsearch-architecture-essentials"
section: "Domain Knowledge"
group: "Search Engine Mechanics"
order: 3021
icon: "🧸"
cover: "/wiki/covers/hudsonriverschool-catskillearlyautumn.jpg"
coverPosition: "45%"
---

<callout icon="🗂️" color="yellow_bg">
**Elasticsearch is many small search engines behind one desk.**

- Each question goes to all parts, and the best ten are put together
- 10 to 50 GB per part, and always access by an alias
- It is a copy for searching, not the place for the truth
</callout>

<table-of-contents />

---

## In plain words

One librarian knows a thousand books. For a hundred million you need many librarians. So you hire ten and give each a tenth of the books.

A visitor asks at the desk. The desk calls to **all ten**: "What are your ten best on gardens?" Each looks in his own card index. The desk receives 100 suggestions, chooses the ten best, and has only these ten books fetched.

That is **Elasticsearch**: many small search engines that look like one. (Each of the small ones is a program library called *Lucene*. OpenSearch is a close relative with the same construction.)

---

## The words

![Six shards and their copies on three machines](sd-elastic-parts.svg)

| Word | Meaning |
| --- | --- |
| **Document** | One entry, in JSON. A product, a log line |
| **Index** | All documents of one kind, `products` |
| **Shard** | One part of the index. A complete small search engine |
| **Replica** | A copy of a shard on **another** machine |
| **Node** | A machine |
| **Cluster** | All machines together |

**Which shard does a document go to?** Hash of its id, modulo number of shards. That is why **the number of shards cannot simply be changed later.** (There are ways, see below.)

**Copies** do two things: if a machine fails, the copy takes over. And it answers questions, so there is more capacity.

---

## The roles

- **Master:** keeps the list of what lies where, and notices when a machine is missing. It does not search. There should be **three** possible ones, so that a majority can decide ([Consensus](/wiki/system-design/consensus))
- **Data:** stores and searches. Needs memory and quick disks
- **Coordinator:** the desk. Any machine can do it, and large systems have separate ones

Small: three machines, each doing everything. From about ten machines on, separate masters are worth it.

---

## How a search works

![Flow diagram: App, Coordinator, All shards](diagram:flow-007b75608ca3.svg)

Two rounds, so that not a hundred complete documents travel through the network when only ten are needed.

**Turning the pages is expensive.** For page 1,000 each shard must deliver its best 10,000. That is why the limit is 10,000 results by default. Use `search_after` instead: "continue after this one".

---

## How a change works

1. It goes to the main shard, which passes it on to its copies
2. It is written into a log so that nothing is lost (*translog*)
3. It is in memory, and **once a second** it becomes searchable (*refresh*)
4. Small files are joined into larger ones in the background

**So there is about one second between saving and finding.** People call this *near real time*. If you fetch a document by its **id**, you see it immediately.

When loading a lot: send in groups (*bulk*), and set the refresh to 30 seconds or off for the time being.

---

## How many shards?

This is the question that is asked most often and answered wrongly most often.

- **Too many:** each costs memory and administration, and each question must go to all of them. 1,000 shards of 50 MB are a classic
- **Too few and too large:** moving one after a failure takes hours

**Rule of thumb: 10 to 50 GB per shard.** A product index with 5 GB needs **one**. (That has been the default for years.)

**For data with a time (logs):** a new index per day or by size. Then you can throw away old ones as a whole, and move them from expensive to cheap machines: *hot, warm, cold*. An automatic rule does that.

**If you were wrong:** build a new index with the right number, copy over (*reindex*), and switch the name (*alias*). So always access it by an alias from the beginning. Then the switch is one step, and nobody notices.

---

## A detail that is often told wrongly

How rare a word is (the *IDF* in [The TF-IDF Problems](/wiki/system-design/the-tf-idf-problems)) is calculated by **each shard for itself**, only from its own documents. With many documents that evens out. With **few** it does not: the same product may have different scores on two shards, and the order looks strange.

This confuses people especially in tests with ten documents and five shards. Solutions: one shard for small data, or `search_type=dfs_query_then_fetch`, which first collects the numbers from everyone (one more round).

---

## The mapping: which field is what?

- `text`: is split into words and searched. "Red running shoes"
- `keyword`: stays as it is, for filtering and grouping. `"in-stock"`, `"AB-12/7"`
- Numbers, dates, places

If you leave this to chance, Elasticsearch guesses from the first document. And if you accept **arbitrary** fields from users, you will have 50,000 fields at some point and no memory left (*mapping explosion*).

**Filter or question?** Only parts that should influence the **order** belong in `must`. Everything that is yes or no (price, in stock) belongs in `filter`: it is quicker and can be cached.

---

## What it is good for, and what not

**Good:** full-text search, filters with counts ("red (12), blue (7)"), logs, evaluations close to real time.

**Not:** as the only place for your data. There are no transactions over several documents, and a wrong step can cost you everything. **The truth lies in a normal database,** and Elasticsearch is filled from it, see [Multi-System Data Sync](/wiki/system-design/multi-system-data-sync). Then you can always rebuild it.

For a small shop with 20,000 products, the search in PostgreSQL is enough. A cluster wants to be looked after.

---

## Common mistakes

- Too many small shards
- No alias
- Two masters, or none that can form a majority
- Giving Java all of the memory. At most half, and under about 30 GB, because the rest is needed by the operating system for the files
- Accessible from the internet without a password. There have been many data leaks this way

---

## Deep dive (interview Q&A)

<toggle>
A machine fails. What happens?

The master notices it after some seconds. For each main shard that was on it, a copy is made the main one at once, and searching continues. Then new copies are made on the remaining machines. By default it waits a minute first, in case the machine was only restarted, because copying is expensive.
</toggle>

<toggle>
Search is slow. Where do you look?

First how many shards are asked. Then the question itself (`profile: true` shows where the time goes): wildcards at the beginning, scripts for each document, deep pages. Then memory: does the operating system still have enough for the files? And whether large loads are running at the same time.
</toggle>

<toggle>
How large does the cluster have to be? 500 GB of products, 2,000 questions a second.

500 GB / 40 GB: about 13 shards, plus one copy each: 26, so 1 TB. If a machine does 200 such questions a second (measure it!), I need 10 for the load. That gives 100 GB per machine, which fits well. Plus three small masters.
</toggle>

---

## Interview cheatsheet

- Many small search engines, one desk
- First only numbers, then fetch the ten
- Shard number by size: 10 to 50 GB, and always an alias
- Searchable after about a second
- Rarity is counted per shard
- Not the truth, but a copy that can be rebuilt
