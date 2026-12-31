---
title: "Introduction & Interview Template"
slug: "introduction-interview-template"
section: "Fundamentals"
group: "Introduction"
order: 2001
icon: "⭐"
cover: "https://images.unsplash.com/photo-1616098063625-65f32186e609"
coverPosition: "29.02%"
---

<callout icon="💻" color="blue_bg">
**System design is planning how many programs, databases and pipes work together, so that the whole still works on a bad day.**

- Three building blocks: services, data flow and storage
- First ask what it must do and how well, then draw
- There is no perfect design, only one that fits the limits
</callout>

<table-of-contents />

---

## In plain words

Building a tree house is easy. You need wood, nails and one good afternoon. Building a **hospital** is a different job. Nobody lays the bricks first. Someone asks: how many patients a day? What if the power fails? Where do ambulances stop, and what happens if two arrive together? Only then come walls, wards, generators and corridors.

Writing a small program is the tree house. **System design is planning the hospital:** choosing the parts, deciding how they are connected, and thinking about the bad day before it comes.

The parts are nearly always the same: programs that do work, places that keep data, and pipes between them. The skill is choosing which ones **this** problem needs, and being able to say why.

---

## How is it different from object-oriented design?

| | Object-oriented design | System design |
| --- | --- | --- |
| Looks at | The inside of one program | Many programs working together |
| Talks about | Classes, inheritance, clean code | Services, data flow, storage, failures |
| Typical question | "How would you model a parking lot?" | "How would you build Uber?" |
| Main enemy | Messy code that is hard to change | Too much traffic, too much data, broken machines |

The first kind has its own pages here, starting with [Low-Level Design: How to Approach the Round](/wiki/system-design/low-level-design-how-to-approach-the-round).

---

## The three building blocks

![Every large system is a mix of these three](sd-intro-blocks.svg)

- **Services** do the work. An API that answers the app, a worker that resizes pictures
- **Data flow** is how information moves. Asked for directly, or put into a queue for later
- **Storage** keeps things. A database for the truth, a cache for speed, file storage for pictures

A user sees none of this. The pieces hide behind an **API**, which is a fixed list of requests a program accepts, like the counter of an office: you hand in a form and do not see the rooms behind.

---

## Two kinds of requirements

**Functional requirements** say *what* the system does: sign up, send a message, upload a photo.

**Non-functional requirements** say *how well* it does it. They change the design far more:

| Word | The question behind it | Example |
| --- | --- | --- |
| **Scalability** | What if ten times more people come? | From 1 million to 10 million users |
| **Availability** | Does it work when a machine dies? | At most 1 hour down per year |
| **Latency** | How long does one person wait? | Feed opens in under 300 ms |
| **Reliability** | Is the result right, even after errors? | Nobody pays twice |
| **Consistency** | Does everybody see the same? | The seat is gone for all, at once |
| **Efficiency** | What does it cost? | Do not recalculate what has not changed |
| **Privacy and security** | Who may see it, and for how long? | Delete personal data when asked (GDPR) |

You cannot have the maximum of all of them. Being fast often means showing slightly old data. Being always correct often means waiting. Choosing is the real work, see [Non-functional Requirements](/wiki/system-design/non-functional-requirements).

---

## Why it feels hard at first

- Universities rarely teach it as a subject
- Few people get to run a system with millions of users early in their career
- There is no single right answer, so you cannot check yourself against a solution

The way through is simple, if not quick: understand the parts one by one, then practise putting them together. You need some basics first: networks, databases, operating systems. After that, caching, messaging, APIs, cloud services and distributed systems. And one skill that is not technical: explaining a choice clearly.

---

## A plan for the interview

You get 45 minutes and one sentence: "Design a chat app." The worst reaction is to start drawing. Use the same six steps every time:

![Flow diagram: 1. What must it do? 5 min, 2. How well? 5 min, 3. Rough numbers optional, 3 min, 4. Data and API 5 min, 5. The big picture 10 min, 6. The hard parts 15 min](diagram:flow-5d5b0ca81640.svg)

### Step 1: what must it do?

Ask before you build. What exists already, and what do we have to make? Agree on **three features**, and name what you leave out. "I will do one-to-one messages and groups. I leave out calls. Is that fine?"

### Step 2: how well?

From the table above choose the **two or three that matter most here**, and connect each to a decision later. For chat: messages must never get lost, and must arrive quickly. For a photo feed: it must open fast and may be a bit old.

### Step 3: rough numbers (only if they help)

Useful when the numbers decide the design, as in a rate limiter, a cache or a video service. Often skipped for ordinary product questions. If you do it, look for: users per day, requests per second for reading and writing, connections open at the same time, storage per year, and which part will be full first. How to calculate in your head is in [Resource Estimation](/wiki/system-design/resource-estimation).

### Step 4: data and API

A trick that always works: read the requirements again. **Nouns are your data** (user, message, group). **Verbs are your API** (send, read, join).

Write only the calls you need for the agreed features. If the server must speak first, as in a chat, say how: WebSockets for both directions, Server-Sent Events for one. See [Push vs Pull](/wiki/system-design/push-vs-pull).

### Step 5: the big picture

Draw the parts and the path of **one request** from the user to the storage and back. Do it for reading and for writing. Show which data goes where, and which index is needed.

<callout icon="⚠️" color="yellow_bg">
<b>Say what the part does before you name a product.</b> "A queue, so that sending is quick and nothing is lost" is an answer. "Kafka" alone is a brand name.
</callout>

### Step 6: the hard parts

Look at your own drawing and ask: what breaks first with ten times more users? What if this box dies? Take the one or two most interesting problems. Offer **two solutions**, compare them, and choose one with a reason.

---

## What changes with the level and the company

| | What they look for |
| --- | --- |
| **Middle level** | A complete design that works, following the steps |
| **Senior** | Finds the weak points alone, compares solutions with numbers |
| **Staff** | Finds the *right* problem, keeps the design as simple as possible, talks about cost, teams and running it. Less of a fixed order |
| **Start-up** | Can it be shipped in two weeks? Knowing their tools helps. Simple and quick beats perfect |

---

## Common mistakes

- Drawing before asking
- Building for a billion users when the question says ten thousand
- Adding queue, cache and sharding because they sound good, with no reason
- Speaking for ten minutes without checking whether the interviewer follows
- Never mentioning failure

---

## Deep dive (interview Q&A)

<toggle>
What if I do not know a technology they mention?

Say so, and describe what you would need from it. "I have not used it. I need a store that keeps events in order and lets several readers go at their own speed." That shows more understanding than a guess.
</toggle>

<toggle>
How detailed should the drawing be?

About five to ten boxes. Each box should do something you can say in one sentence. Go deeper only in step 6.
</toggle>

<toggle>
What if they disagree with my choice?

It is often a hint, or a test whether you can weigh things. Ask what they see, compare both ways openly, and change your mind if theirs is better. Clinging to a choice is worse than a wrong first choice.
</toggle>

---

## Interview cheatsheet

- "Before I draw, let me make sure I solve the right problem"
- Three features, two or three quality goals, and everything else left out aloud
- Nouns are data, verbs are API
- One request from start to end, for reading and for writing
- Two solutions, one choice, one reason
- There is no perfect design, only one that fits the limits
