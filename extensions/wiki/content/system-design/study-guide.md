---
title: "Study Guide"
slug: "study-guide"
section: "Fundamentals"
group: "Introduction"
order: 2004
icon: "📔"
cover: "https://images.unsplash.com/photo-1592564630984-7410f94db184"
coverPosition: "27.88%"
---

<callout icon="🧭" color="blue_bg">
**A path through this wiki, from zero to a calm interview.**

- Understand what goes wrong, learn the parts, use one method, then practise
- A small set of parts that you can use without thinking beats a long list you have only read
- Repeat every problem after a week. That is where the learning happens
</callout>

<table-of-contents />

---

## In plain words

Nobody learns to cook by reading a dictionary of food. You learn what heat does, you learn a few basic dishes, and then you cook, badly at first. After thirty dishes you can open any fridge and make dinner.

System design is learned the same way: **understand what goes wrong, learn the basic parts, use one method, then practise.** This page gives you the order, using the pages of this wiki.

---

## What are interviewers really looking for?

There is no common exam and no fixed marking scheme, which is why it feels vague. But nearly everybody checks the same three things:

1. Do you ask what matters? (how many users, how fast, what may never go wrong)
2. Can you choose, and give a reason?
3. Can you explain it so that another person can follow?

Knowing many product names is not on the list.

---

## Step 0: the basics

If words like *process*, *TCP*, *index* or *hash* are new, begin with computer science fundamentals: how a computer works, networks, operating systems, databases, and simple data structures. Everything here builds on them.

You do not need all of it at once. Take what belongs to the area you want to read next:

| Before you read about ... | Know these |
| --- | --- |
| Everything | [How a Computer Works: CPU, Memory and Instructions](/wiki/computer-science/how-a-computer-works-cpu-memory-and-instructions), [Powers of Two, Units and Logarithms](/wiki/computer-science/powers-of-two-units-and-logarithms), [What Happens When You Open a Web Page](/wiki/computer-science/what-happens-when-you-open-a-web-page) |
| APIs, scaling, load balancing | [HTTP](/wiki/computer-science/http), [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book), [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp), [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful) |
| Caching | [The Memory Hierarchy and Locality](/wiki/computer-science/the-memory-hierarchy-and-locality), [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions), [LRU Lists and Time to Live](/wiki/computer-science/lru-lists-and-time-to-live) |
| Databases | [Disks, SSDs and RAID](/wiki/computer-science/disks-ssds-and-raid), [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints), [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side), [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees) |
| Transactions and locks | [Race Conditions, Locks and Atomic Operations](/wiki/computer-science/race-conditions-locks-and-atomic-operations), [Deadlocks](/wiki/computer-science/deadlocks), [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs) |
| Queues and streams | [Producers, Consumers and Back Pressure](/wiki/computer-science/producers-consumers-and-back-pressure), [Serialisation: JSON, Protobuf and Avro](/wiki/computer-science/serialisation-json-protobuf-and-avro), [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers) |
| Search, maps, rough counting | [Sorting](/wiki/computer-science/sorting), [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs), [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem), [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes) |
| Security | [Cookies and Sessions](/wiki/computer-science/cookies-and-sessions), [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates), [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures) |
| Big data | [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression), [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce), [SQL Functions and GROUP BY](/wiki/computer-science/sql-functions-and-group-by) |
| AI systems | [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity), [Tokens and Context Windows](/wiki/computer-science/tokens-and-context-windows), [How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you), [GPUs: Why AI Runs on Them](/wiki/computer-science/gpus-why-ai-runs-on-them) |

---

## Step 1: what goes wrong

Read [Introduction & Interview Template](/wiki/system-design/introduction-interview-template) and [Core Challenges in Web-scale System Design](/wiki/system-design/core-challenges-in-web-scale-system-design). After that you should be able to say, in your own words, the four problems that nearly every large system has: too many people, too much data, too slow, and not everybody seeing the same.

---

## Step 2: the parts

![Learn the lower rows first. Most interviews are won with the first two](sd-study-ladder.svg)

**The core. Learn these well:**

| Problem | Part | Page |
| --- | --- | --- |
| Many requests | Copies behind a balancer | [Load balancer](/wiki/system-design/load-balancer) |
| Many reads | Read copies and caches | [Database Replication](/wiki/system-design/database-replication), [Caching Fundamentals](/wiki/system-design/caching-fundamentals) |
| Many writes, much data | Cutting the data | [Database Partitioning](/wiki/system-design/database-partitioning) |
| Bursts and slow work | Queues | [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based) |

**Next, because they come up often:**

- Doing something exactly once: [Idempotency](/wiki/system-design/idempotency)
- Several steps that must fit together: [Saga Pattern](/wiki/system-design/saga-pattern), [Distributed Transactions](/wiki/system-design/distributed-transactions), [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud)
- Finding text: [Inverted Index Fundamentals](/wiki/system-design/inverted-index-fundamentals)
- Large amounts of data for reports: [Batch & Stream Processing: Overview](/wiki/system-design/batch-stream-processing-overview), [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics)
- AI features: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag)

**Only when a problem needs it:**

- Places on a map (Uber, Yelp): [Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction)
- Several people writing in one document: [Design Collaborative Editing (Google Docs)](/wiki/system-design/design-collaborative-editing-google-docs)
- Counting huge numbers roughly: [Introduction to Probabilistic Data Structures](/wiki/system-design/introduction-to-probabilistic-data-structures)

You do not have to know every idea of distributed systems. You need a small set that you can **use without thinking**.

---

## Step 3: one method

Use the same six steps each time, so that nerves cannot take the order away from you. They are explained in [Introduction & Interview Template](/wiki/system-design/introduction-interview-template), and the drawing you can start from is in [Design Template](/wiki/system-design/design-template).

Keep this simple picture in your head, and change it for each problem:

![Flow diagram: Users, Load balancer, Services without memory, Queue, Workers](diagram:flow-35d1d701858e.svg)

---

## Step 4: practise, in this order

| Round | Problems | What you train |
| --- | --- | --- |
| 1. Warm up | [Design URL Shortener](/wiki/system-design/design-url-shortener), [Design Pastebin](/wiki/system-design/design-pastebin), [Design Rate Limiter](/wiki/system-design/design-rate-limiter) | The method, caching, simple numbers |
| 2. Classics | [Design Twitter](/wiki/system-design/design-twitter), [Design WhatsApp](/wiki/system-design/design-whatsapp), [Design Uber](/wiki/system-design/design-uber) | Feeds, live connections, maps |
| 3. Being correct | [System Design for Ticketmaster](/wiki/system-design/system-design-for-ticketmaster), [Design a Payment System](/wiki/system-design/design-a-payment-system), [Design an Online Auction (eBay)](/wiki/system-design/design-an-online-auction-ebay) | Two people wanting the same thing |
| 4. Infrastructure | [Design a Distributed Cache](/wiki/system-design/design-a-distributed-cache), [Design Distributed Message Queue](/wiki/system-design/design-distributed-message-queue), [Design Job Scheduler](/wiki/system-design/design-job-scheduler) | Building the parts themselves |
| 5. Data and AI | [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system), [Design ChatGPT](/wiki/system-design/design-chatgpt), [Design an Analytics Platform (End to End) - Data Engineering](/wiki/system-design/design-an-analytics-platform-end-to-end-data-engineering) | Pipelines and models |

**How to practise one problem:**

1. Set a clock to 40 minutes, take paper, and do **not** read the solution
2. Speak aloud, even if you are alone
3. Then read the page and mark what you missed
4. Do the same problem again a week later. This is the step most people skip, and it is where the learning happens

---

## A plan for six weeks

| Week | Do |
| --- | --- |
| 1 | Introduction pages, load balancing, caching |
| 2 | Databases: types, copies, cutting, transactions |
| 3 | Queues, failures, idempotency. Round 1 problems |
| 4 | Round 2 problems, two a day |
| 5 | Round 3 and 4 problems. Two practice interviews with a friend |
| 6 | Repeat the problems that went badly. Read the cheatsheets |

With less time, do weeks 1 to 3 and the first two rounds.

---

## You are ready when you can

- Start any problem without looking anything up
- Draw a complete simple design in 15 minutes
- Name for each box what happens when it dies
- Give two solutions for the hard part, and choose
- Say "I don't know this, here is how I would find out" and stay calm

---

## Interview cheatsheet

- Problems first, parts second, method third, practice always
- Default picture: balancer, services, cache, database, queue
- Start simple and change it because of a requirement
- Repeat a problem after a week
