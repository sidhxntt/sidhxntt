---
title: "Event Sourcing vs CRUD"
slug: "event-sourcing-vs-crud"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2075
icon: "🎞️"
cover: "https://images.unsplash.com/photo-1570385404967-fe4e1b48454b"
coverPosition: "50%"
---

<callout icon="🎞️" color="orange_bg">
**Event sourcing stores everything that happened. CRUD stores only how things look now.** The current state is worked out by replaying the story.

- You can answer "how did we get here?", not only "where are we?"
- Past events are never changed, mistakes are corrected with a new event
- It costs real effort, so use it where history has value
</callout>

<table-of-contents />

---

## In plain words

Look at your bank app. It shows a balance: ₹4,200. Under it is the list of everything that happened: salary in, rent out, a refund.

If the bank kept **only the balance**, and one day it looked wrong, nobody could explain it. With the list, anybody can add it up again and find the mistake.

- **CRUD** (create, read, update, delete) keeps the balance. Every change overwrites the old value.
- **Event sourcing** keeps the list. The balance is a result, calculated from it.

Other everyday examples: the moves of a chess game instead of only the final board, or the history of a Git project instead of only the latest files.

Where the comparison stops: a bank statement is short. A busy system can have billions of events, so it cannot read them all for each question. Snapshots and read models, below, solve that.

---

## The same shopping cart, stored both ways

Someone adds two books, adds a pen, removes one book, and pays.

![Both end with the same cart. Only one can tell the story](sd-es-crud-vs-events.svg)

With CRUD you know the cart has one book and one pen. With events you also know that one book was **removed**, which may be exactly what the marketing team wants to understand.

---

## The parts

| Part | What it is | In the example |
| --- | --- | --- |
| **Command** | A wish. It can be refused | "Remove one book" |
| **Event** | A fact. It already happened, so its name is in the past tense | `BookRemoved` |
| **Stream** | All events of one thing, in order | Everything about cart 42 |
| **Event store** | Where streams are kept. You can only add at the end | One table is enough to begin |
| **Projection** | Code that reads events and builds a view for reading | "Carts abandoned today" |
| **Snapshot** | The state at some point, saved to avoid replaying everything | Cart 42 after event 1,000 |

![Flow diagram: User, Load the stream, check the rules, Projection](diagram:flow-035b0998d729.svg)

---

## A small working version

This uses SQLite, which comes with Python, so you can run it as it is.

```python
import json, sqlite3

db = sqlite3.connect(":memory:")
db.execute("""
    CREATE TABLE events (
        stream  TEXT,
        version INTEGER,
        type    TEXT,
        data    TEXT,
        PRIMARY KEY (stream, version)      -- two writers cannot both be number 5
    )""")


def load(stream):
    rows = db.execute(
        "SELECT version, type, data FROM events WHERE stream = ? ORDER BY version", (stream,))
    return [(v, t, json.loads(d)) for v, t, d in rows]


def balance(events):                       # replay the story
    total = 0
    for _, kind, data in events:
        if kind == "MoneyDeposited":
            total += data["amount"]
        elif kind == "MoneyWithdrawn":
            total -= data["amount"]
    return total


def append(stream, expected_version, kind, data):
    db.execute("INSERT INTO events VALUES (?, ?, ?, ?)",
               (stream, expected_version + 1, kind, json.dumps(data)))


def withdraw(stream, amount):              # a command: check first, then record
    events = load(stream)
    if balance(events) < amount:
        return "refused: not enough money"
    append(stream, len(events), "MoneyWithdrawn", {"amount": amount})
    return "ok"


append("account-7", 0, "MoneyDeposited", {"amount": 100})
append("account-7", 1, "MoneyDeposited", {"amount": 50})
print(withdraw("account-7", 120))
print(withdraw("account-7", 120))
print("balance:", balance(load("account-7")))
print("balance after event 2:", balance(load("account-7")[:2]))

seen = 3                                   # two people both read version 3
append("account-7", seen, "MoneyDeposited", {"amount": 5})
try:
    append("account-7", seen, "MoneyDeposited", {"amount": 9})
except sqlite3.IntegrityError:
    print("second writer was too late, reload and try again")
```

```txt
ok
refused: not enough money
balance: 30
balance after event 2: 150
second writer was too late, reload and try again
```

Two things to notice:

- **Time travel is free.** "What was the balance after event 2?" is the same code with fewer events.
- **The version number protects the rules.** Without it, two withdrawals could both read 150 and both succeed. This is optimistic locking, see [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency).

---

## Making it fast

**Snapshots.** Replaying 20 events is nothing. Replaying 2 million is not. Save the state every so often, and replay only what came after. A snapshot is only a shortcut: you can delete all of them and rebuild.

**Read models.** "Show all accounts below zero" cannot be answered from streams without reading all of them. So a projection keeps an ordinary table for that question. Splitting the write side and the read side like this is called CQRS, see [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs).

<callout icon="⏱️" color="yellow_bg">
<b>Read models lag a little.</b> The event is saved now, the view is updated a moment later. After a user changes something, show the new value from the command's answer, or the user will think it was lost.
</callout>

A projection must remember the last event it handled, and must survive handling one twice. If it crashes and starts again from its last saved position, some events will come again.

---

## The hard parts nobody mentions first

**Old events never go away, but your code changes.** An event written in 2024 has the fields of 2024. Rules that keep you safe:

- Add fields, do not rename or remove them. Give missing ones a default
- If the meaning changes, create a new event type
- Convert old shapes to the new one while reading. This is called *upcasting*

**People have the right to be forgotten.** You promised never to change events, and a law may require deleting personal data. Two usual answers: keep personal data in a separate table and store only an id in the event, or encrypt it with one key per person and delete the key.

**Mistakes are permanent.** You cannot quietly fix a wrong event. You add a second event that reverses it, exactly like an accountant does.

**Replaying must not repeat actions.** Rebuilding a view must not send all the emails again. Keep "calculate state" and "do something in the world" in separate code.

---

## Event sourcing is not the same as...

| Idea | The difference |
| --- | --- |
| **Sending events between services** | Those events are messages. The sender may still store its data the CRUD way |
| **An audit log** | A log is written *next to* the real data and can disagree with it. Here the events *are* the data |
| **Change data capture** | That copies row changes out of a CRUD database. It says "column changed", not why. See [Change Data Capture](/wiki/system-design/change-data-capture) |
| **Kafka** | A log for moving events. It can feed projections, but it has no built-in "add only if this stream is still at version 5", which protects your rules |

---

## Should you use it?

| Use it when | Stay with CRUD when |
| --- | --- |
| The history itself has value: money, stock, bookings, medical records | You only ever need the current value |
| "Why is it like this?" is asked often | It is mostly forms and lists |
| Many teams need different views of the same facts | The team is small and has a deadline |
| You must rebuild the past exactly | A simple history table would answer the question |

You do not have to choose for the whole system. A good shape is event sourcing for the **ledger** and plain CRUD for user profiles and settings.

---

## Deep dive (interview Q&A)

<toggle>
How do you guarantee an event is saved **and** sent to other services?

Saving and sending are two systems, and a crash can happen between them. With an event store, the store itself is the list to send: a separate process reads new events in order and publishes them, remembering its position. Receivers must handle repeats, see [Idempotency](/wiki/system-design/idempotency).
</toggle>

<toggle>
How big should a stream be?

One stream per thing whose rules must hold together, such as one account or one order. If the rule is "an account cannot go below zero", all its events belong in one stream, because the version check only works inside a stream.
</toggle>

<toggle>
What if a rule crosses two streams, such as a transfer?

Do not try to write both at once. Record `TransferStarted`, take the money from one side, add it to the other, and record a reversal if the second step fails. That is the [Saga Pattern](/wiki/system-design/saga-pattern).
</toggle>

<toggle>
A projection had a bug for a month. What now?

Fix the code, build a **new** view from the first event next to the old one, compare, and switch over. This is one of the best reasons to keep events.
</toggle>

<toggle>
Does it use a lot of storage?

More than CRUD, but events are small. One million events of 300 bytes is about 300 MB. Old streams that are closed can move to cheap storage.
</toggle>

---

## Interview cheatsheet

- "CRUD stores the answer, event sourcing stores the working"
- Command = wish, event = fact, projection = view
- Version number per stream stops two writers breaking a rule
- Snapshots make loading fast, projections make questions fast
- Name the costs yourself: old event shapes, deleting personal data, views that lag
- "I would use it for the ledger, not for the whole product"

Sources: [Microsoft: Event Sourcing pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing)
