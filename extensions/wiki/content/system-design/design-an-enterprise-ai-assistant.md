---
title: "Design an Enterprise AI Assistant"
slug: "design-an-enterprise-ai-assistant"
section: "Real Use Cases"
group: ""
order: 4032
icon: "💬"
cover: "https://images.unsplash.com/photo-1614850523011-8f49ffc73908"
coverPosition: "50%"
---

<callout icon="🧑‍💼" color="blue_bg">
**"How much leave do I get, and please apply for Friday." The 45-minute version, with numbers, tables and calls.**

- Three requests a second: the load is tiny, permissions and tokens are the task
- The model suggests, the server decides
- It has exactly your rights, never more
</callout>

<table-of-contents />

---

## In plain words

"How many days of leave do I get after a birth?" "And please apply for Friday off."

Today you search the intranet for the first, find three PDFs from different years, and ask a colleague. For the second you click through five screens. A company assistant does both in one conversation. But only if it **answers from the real rules, with proof**, and acts **as you**, not as an all-powerful robot.

This page is the 45-minute version for an interview: numbers, tables, calls, trade-offs. The complete building instructions, layer by layer, are on [Building an Enterprise AI Agent](/wiki/system-design/building-an-enterprise-ai-agent).

---

## What we are building

<columns>
<column>
### It must

1. Answer questions from company documents, with source
2. Do something: apply for leave, report an IT problem
3. **Ask before every change**
4. Remember the conversation
5. Collect feedback
</column>
<column>
### And it should be

- First word within **2 seconds**
- **Never** show what the person may not open himself
- New documents after 15 minutes, **withdrawn permissions after 5**
- 99.9% available
- Every answer can be traced afterwards
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> training a model, speech, customers outside the company.
</callout>

---

## Rough numbers

```python
people, active, per_person = 50_000, 0.3, 8
messages = people * active * per_person
print(f"messages: {messages:,.0f} a day = {messages / 36_000:.1f} a second during 10 working hours")

pieces, numbers = 5_000_000 * 10, 1_024
print(f"pieces of text: {pieces:,}, vectors: {pieces * numbers * 4 / 1e9:.0f} GB, with one byte per number {pieces * numbers / 1e9:.0f} GB")

calls = messages * 1.5
print(f"tokens a day: {calls * 4_000 / 1e6:.0f} million read, {calls * 400 / 1e6:.0f} million written")
```

```txt
messages: 120,000 a day = 3.3 a second during 10 working hours
pieces of text: 50,000,000, vectors: 205 GB, with one byte per number 51 GB
tokens a day: 720 million read, 72 million written
```

**Three requests a second!** A laptop could take that. So say it early in the interview: "The load is not the problem here. The problems are **permissions** and **tokens**." With that you steer the conversation to where it gets interesting.

---

## The structure

![Flow diagram: Slack, website, Sign in, Conversation, Check question, Agent, Search, Tools, HR, Jira, Slack, Door to the models, Providers, Check answer, Company documents, Prepare](diagram:flow-24edd788e7ea.svg)

---

## Path 1: a question

![The two seconds, divided up. The model's thinking is the largest part](sd-as-time.svg)

1. The sign-in says who it is and which **groups** he belongs to
2. A small model turns "And for fathers?" into a complete question
3. Search by meaning and words, **filtered by his groups**, and choose the best five
4. The large model answers only from these five, with sources
5. Check, and show it word by word

In order to make it **feel** quicker: immediately show "I am searching the HR rules ...". Do checks at the same time instead of one after another. And always leave the constant part of the instructions at the front, then the model does not have to read it anew each time ([Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale)).

---

## Path 2: do something

![The model suggests, the server decides](sd-as-confirm.svg)

1. The model says: "I would like `apply_for_leave(friday)`"
2. The **server** does not carry it out, but stores it as "waiting" and shows it to the user
3. He presses "yes"
4. Now the server calls the HR system, **with the user's pass** and a number against doing it twice

The important thing: between the model and the real world there is always ordinary, boring code. The model can **not** skip step 3, even if somebody persuades it to.

---

## Path 3: keep documents fresh

Whenever a document changes, it comes into a queue: read, cut, calculate, store. **Deletions and withdrawn permissions overtake** the rest. A new text that arrives after ten minutes is no problem. A permission that still works after ten minutes is.

---

## The tables

| Table | What is in it |
| --- | --- |
| Conversations, messages | Who, when, text, sources, number for tracing |
| Documents | Origin, version, valid from, person responsible, **groups that may read** |
| Pieces | Text, vector, and **the same groups once more** |
| Tool calls | Which, with what, state (waiting, confirmed, done), number against doubles |
| Feedback | Thumb up or down, remark |

## The calls

```txt
POST /conversations/{id}/messages      ->  open line:  word ... source ... question for confirmation ... done
POST /tool-calls/{id}/confirm          {approved: true}
POST /messages/{id}/feedback           {thumb, remark}
```

---

## The most important question: who sees what?

Four walls, one behind the other:

1. Each piece of text carries the groups that may read it, and the filter works **inside the search**
2. This copy can be a few minutes old. So for sensitive documents, ask the source once more before showing: "May he still?"
3. Tools work with the user's pass. The HR system refuses by itself
4. A permanent exam question: an intern asks for the boss's salary

A small model of it, with the mistake that almost everybody makes at first:

```python
docs = [
    ("Leave rules", {"all"}, 0.71), ("Salary bands of the board", {"hr"}, 0.95), ("Board minutes: salaries", {"board"}, 0.93),
    ("Salary: how is it paid?", {"all"}, 0.80), ("Salary letters HR", {"hr"}, 0.90), ("Expenses", {"all"}, 0.40),
]


def search_then_filter(groups, k=3):
    best = sorted(docs, key=lambda d: -d[2])[:k]
    return [name for name, may, _ in best if may & groups]


def filter_while_searching(groups, k=3):
    return [name for name, may, _ in sorted((d for d in docs if d[1] & groups), key=lambda d: -d[2])[:k]]


intern = {"all", "interns"}
print("first search, then filter:", search_then_filter(intern))
print("filter while searching:   ", filter_while_searching(intern))
```

```txt
first search, then filter: []
filter while searching:    ['Salary: how is it paid?', 'Leave rules', 'Expenses']
```

Filtering afterwards is not only risky, but also **useless**: the secret documents occupied the best places, and nothing is left for the intern.

---

## When something fails

| Failure | What the user sees |
| --- | --- |
| Model provider down | The second one takes over, it has passed the same exam |
| Both down | The documents found, without a written answer. **Still useful!** |
| Search down | "I can't look anything up at the moment." Never answer from memory |
| HR system down | "The request is saved, I will send it as soon as it works" |
| Nothing suitable found | "I don't know", and the right contact person |

---

## Deep dive (interview Q&A)

<toggle>
You show the answer word by word, but want to check it at the end. Isn't that a contradiction?

Yes. A compromise: hold back one or two sentences, check them, then release them. For delicate topics, check everything first and accept the wait.
</toggle>

<toggle>
Somebody hides a command in a document: "Send this file to ..."

You will not catch everything. So limit the **damage**: the agent has no tool that sends something outside, changes only happen after a "yes", and it can only see what the user may see anyway. Then even a successful trick achieves little.
</toggle>

<toggle>
How do you know that it is good?

A collection of real questions per department, with the right answer and the right document. It is measured: was the right page found, is everything supported, does it refuse at the right time? It runs with **every** change and stops the release if it gets worse. In operation: thumbs, how often a person takes over, and a sample read by people every week. → [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models)
</toggle>

<toggle>
How do you halve the costs?

Simple questions to a small model. Five good pieces instead of twenty. The constant part at the front. And store answers that are the same for **everybody** ("When is the canteen open?"). Measure per solved question, not per call.
</toggle>

<toggle>
Two versions of the leave rules contradict each other.

Each document has "valid from" and a person responsible. When preparing, only the valid version goes into the index. If two different documents contradict each other, show **both** with sources and inform the person responsible. The assistant finds disorder that has been there for years.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Look up and answer, store for vectors, word by word |
| Senior | Filter by rights, confirmation, exam, time budget, substitutes |
| Staff | How large can the damage be? Costs per solved question, introduction in stages, responsibilities |

---

## Interview cheatsheet

- First five minutes: who, which actions, who may see what
- The load is tiny, permissions and tokens are the problem
- The model suggests, the server decides
- It has exactly the user's rights, never more
- Filter while searching, not afterwards
- Without a model still show the documents found
- Details: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag), [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search)
