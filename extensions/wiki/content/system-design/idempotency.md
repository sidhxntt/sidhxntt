---
title: "Idempotency"
slug: "idempotency"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2069
icon: "🔁"
cover: "https://images.unsplash.com/photo-1618519764620-7403abdbdfe9"
coverPosition: "50%"
---

<callout icon="🛗" color="brown_bg">
**Pressing the lift button three times brings one lift. Computers need this property too, because they often have to press again.**

- Answers get lost, so everybody repeats at some point
- One number per intention lets the receiver recognise a repeat
- Delivered at least once + harmless to repeat = works exactly once
</callout>

<table-of-contents />

---

## In plain words

You stand at the lift and press the button. Nothing happens, so you press again. And again. Does the lift come three times? Of course not. Pressing three times has the same effect as pressing once.

Now a coffee machine: you press, nothing happens, you press twice more. Now there are three coffees on your bill.

The lift is **idempotent**, the coffee machine is not. This difficult word simply means: **doing it several times has the same effect as doing it once.**

Why does this matter so much? Because computers **have to** press again. In a network, answers get lost. And then a program stands there like you at the coffee machine: did it not work, or did I just not notice?

---

## The unsolvable doubt

![Three different accidents, and for the sender they look exactly the same](sd-idem-lost.svg)

You send "pay 500 rupees". Silence. There are three possibilities:

1. The request never arrived
2. The other side crashed in the middle of it
3. Everything worked, only the **answer** was lost

The sender **cannot tell the difference**. If he does nothing, the payment may be missing. If he sends again, it may happen twice.

There is only one way out: **sending again must be harmless.** For this the receiver has to recognise: "I already know this one."

---

## What is harmless by itself?

| Action | Harmless twice? | Why |
| --- | --- | --- |
| Looking at something (GET) | Yes | Changes nothing |
| "The address **is** Station Road 5" (PUT) | Yes | Afterwards it is, whether once or twice |
| "Delete number 7" (DELETE) | Yes | Gone is gone |
| "Create an order" (POST) | **No** | Creates one each time |
| `balance = 100` | Yes | A target |
| `balance = balance - 10` | **No** | A step |

You can see the pattern: **say where it should end, not by how much it should change.** Then half of the problem is already gone.

---

## Five ways to get there

### 1. A number per intention

The browser thinks up a random number as soon as you **open** the payment page. It is sent along with every attempt. The server remembers: number → result. If the number comes a second time, it does not work again, but plays back the first answer.

![Flow diagram: App, Service, Database](diagram:flow-bb19cc58de93.svg)

Let's try it out. Twenty impatient requests at the same moment, all with the same number:

```python
import sqlite3
import threading

db = sqlite3.connect("file:pay?mode=memory&cache=shared", uri=True, check_same_thread=False, isolation_level=None)
db.executescript("""CREATE TABLE seen (person INT, key TEXT, asked TEXT, answer TEXT, PRIMARY KEY (person, key));
                    CREATE TABLE payments (person INT, amount INT);""")
lock = threading.Lock()                                    # SQLite allows one writer at a time


def pay(person, key, amount):
    with lock:
        db.execute("BEGIN IMMEDIATE")
        try:
            db.execute("INSERT INTO seen VALUES (?, ?, ?, NULL)", (person, key, str(amount)))
        except sqlite3.IntegrityError:                     # the table says no: we know this one
            asked, answer = db.execute("SELECT asked, answer FROM seen WHERE person = ? AND key = ?", (person, key)).fetchone()
            db.execute("ROLLBACK")
            return answer if asked == str(amount) else "422 same number, different request"
        db.execute("INSERT INTO payments VALUES (?, ?)", (person, amount))
        db.execute("UPDATE seen SET answer = ? WHERE person = ? AND key = ?", (f"201 paid {amount}", person, key))
        db.execute("COMMIT")                               # number, payment and answer: all or nothing
        return f"201 paid {amount}"


answers = []
threads = [threading.Thread(target=lambda: answers.append(pay(7, "k-81", 500))) for _ in range(20)]
[t.start() for t in threads]
[t.join() for t in threads]
print("20 requests, answers:", set(answers))
print("payments in the database:", db.execute("SELECT count(*), sum(amount) FROM payments").fetchone())
print("same number, other amount:", pay(7, "k-81", 900))
print("new number:", pay(7, "k-82", 500), "| payments:", db.execute("SELECT count(*) FROM payments").fetchone()[0])
```

```txt
20 requests, answers: {'201 paid 500'}
payments in the database: (1, 500)
same number, other amount: 422 same number, different request
new number: 201 paid 500 | payments: 2
```

Two details make it safe:

- **The table itself refuses doubles** (`PRIMARY KEY`). Whoever first looks and then writes has a gap in between into which a second request slips
- **Number, payment and answer are one transaction.** If the machine crashes in the middle, everything is undone together

The number is stored **per person**. Otherwise somebody could guess the number of another and read his answer.

### 2. A number that already exists

There is only one refund per order? Then let the database forbid a second one: `UNIQUE (order_id, kind)`. No additional table. Often the simplest and best way.

### 3. Only if it is still in the old state

```sql
UPDATE orders SET state = 'shipped'
WHERE id = 812 AND state = 'paid';
-- first time: 1 row. Second time: 0 rows, nothing happens
```

### 4. Targets instead of steps

Send "57 clicks up to 10:05" instead of "+1". If it arrives twice, it is still 57.

### 5. An inbox for messages

Queues may deliver a message twice. So remember the number of each processed message, **in the same transaction** as its effect. Known already? Confirm and throw away.

---

## The difficult case: somebody else has to help

If all of it happens in your own database, a transaction is enough. But what if you have to call the bank in between? You cannot undo a call to the bank with a `ROLLBACK`.

![Before starting again: ask](sd-idem-crash.svg)

Then you need three states: **begun, finished, failed**. And what if the program crashes after "begun"?

1. "Begun" has a time limit, for example one minute. Until then a second attempt gets "still working, ask again shortly" (409)
2. After that a new attempt may take over
3. But it does **not simply start again**. First it asks the bank: "Do you know a payment with number K?" Only if not does it pay

So the number is **passed on** to the bank as well. Large payment providers all support this.

---

## How a large provider does it

Stripe is the example that many copy:

- The number is in the header `Idempotency-Key`, up to 255 characters, a random UUID is suggested
- The first answer is stored, **even an error 500**, and played back to everybody who comes with the same number
- Same number, different content: error. This protects against programming mistakes
- Numbers may be cleared away after 24 hours at the earliest
- If the request was already refused as invalid or another one was still running, nothing is stored. Then you may try again with the same number

These rules are for version 1 of their API. In the newer version 2, a failed request is completed on the next attempt instead of repeating the old error.

---

## Common mistakes

- **A new number with each click.** Then it protects against nothing. One number per *intention*
- **First ask, then write**, without the table forbidding it
- **Numbers kept only in the cache.** For "don't send an e-mail twice" that is fine. For money it is not: if the cache fails, the number is gone but the payment exists
- **Storing "please try later".** Then the customer gets this answer forever. Store only final results
- **Same number, different content, and nobody notices**

---

## Deep dive (interview Q&A)

<toggle>
Two retries arrive in the same thousandth of a second.

Both try to enter the number. The database lets exactly one through, because the key must be unique. The other one waits a moment and then sees the finished answer, or it gets 409 "is being worked on". As in the program above.
</toggle>

<toggle>
Kafka promises "exactly once". Do I still need this?

Within Kafka it is right: read, calculate, write back to Kafka. As soon as you send an e-mail, call a bank or write to another database, the promise ends. There you need your own protection.

The honest formula is: **delivered at least once + processed idempotently = effect exactly once.**
</toggle>

<toggle>
How long do you keep the numbers?

Longer than anybody could retry. For a click, a day is enough. If a queue may hold messages for 7 days, then more than 7. For payments, better let the unique number stand **in the payment itself**, then it is there forever and costs nothing.
</toggle>

<toggle>
Is DELETE really harmless? The second time there is a 404.

Yes. It is about the **effect**, not the answer. After both calls the thing is gone. But the caller should treat 404 on repeating as success.
</toggle>

---

## Interview cheatsheet

- Whenever you say "retry", say "and that is harmless, because ..."
- One number per intention, not per click
- The unique key makes it safe, not the looking
- Number and effect in one transaction. With a third party: first ask, then repeat
- Say where it should end, not by how much
- Used in: [Design a Payment System](/wiki/system-design/design-a-payment-system), [Design Webhook](/wiki/system-design/design-webhook), [Failure Handling Patterns](/wiki/system-design/failure-handling-patterns)

Source: [Stripe API, idempotent requests](https://docs.stripe.com/api/idempotent_requests)
