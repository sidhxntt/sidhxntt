---
title: "Design a Payment System"
slug: "design-a-payment-system"
section: "Real Use Cases"
group: ""
order: 4024
icon: "💳"
cover: "#2f6bff"
coverPosition: "50%"
---

<callout icon="💳" color="blue_bg">
**"Connection interrupted." Did it debit or not? This one moment is the whole task.**

- No answer does not mean failed, it means: we do not know
- Every step may be repeated without debiting twice
- A book in which every movement adds up to zero, and a comparison with the bank every evening
</callout>

<table-of-contents />

---

## In plain words

You pay in a shop by card. The device shows a rotating circle. Then: "Connection interrupted."

Did it debit or not? The shopkeeper does not know. You don't either. If he tries again, you may pay twice. If he lets you go, he may get nothing.

**This is the entire task.** Not the quantity, a payment system has surprisingly little to do. But every single step can break off in the middle, and then you have to be able to find out what is true. Three sentences carry the whole page:

- No answer does **not** mean "failed". It means: **we don't know**
- Every step may be repeated without anything happening twice
- In the evening you compare with the bank

---

## What we are building

<columns>
<column>
### It must

1. Collect money for an order
2. Pay back, all or part of it
3. Show the state
4. Write every movement of money into a book
5. Compare with the payment provider every day
</column>
<column>
### And it should be

- **Never debit twice**
- **Never lose** an accepted payment
- The **book always balances**
- Nothing is ever changed or deleted in it
- Available 99.99%
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> talking directly to the card networks (a provider such as Razorpay or Stripe does that), detecting fraud, exchange rates, taxes.
</callout>

---

## Rough numbers

- 10 million payments a day = 116 a second, at peak perhaps 1,000
- 4 rows in the book each, 200 bytes: 8 GB a day, 3 TB a year

**That is little.** An ordinary relational database, divided at some point, manages it easily. So here you choose the strictest database and not the fastest.

---

## Who does what

![The card number never touches our servers](sd-pay-parts.svg)

The first clever decision: **the card number does not come to us at all.** The input field in the browser belongs to the provider. We receive a token: "this card, but only you can use it". What you do not have, nobody can steal from you, and the strict rules for card data (PCI DSS) concern you far less.

---

## The states

![The most important box is the one in the middle: we do not know](sd-pay-states.svg)

*Authorised* means: the bank has set the money aside, but it is still in the customer's account. *Collected* means: it is really on its way. In between there are often days, for example until the parcel is sent. A hotel does the same with your card on arrival.

Only the drawn arrows are allowed. If a message "authorised" arrives late, although it has already been collected, it is simply ignored.

---

## Step by step

### 1. Accept

```txt
POST /payments          Idempotency-Key: (number made up by the app)
{"order": 812, "amount": 100000, "currency": "INR", "card": (token from the provider)}
202 {"payment": "pay_91", "state": "in progress"}
```

- The **number** comes from the app and is the same for every attempt. So pressing twice does no harm ([Idempotency](/wiki/system-design/idempotency))
- The amount in **paise as a whole number**. Never with a decimal point
- And: don't believe the amount! Look up what order 812 costs

### 2. First write, then call

**Before** we call the provider, "in progress" stands in our database. If we crash during the call, we know after restarting: there was something, ask. The other way round, nobody would know.

We pass on **our own payment number** to the provider as protection against doubles.

### 3. Three ways in which the result can come

| | What happens |
| --- | --- |
| Answer straight away | Good, note it |
| Later, as a message to us (webhook) | Check the signature, note it |
| **Not at all** | State "unclear". **Ask**: "Do you know pay_91?" With growing pauses. After an hour a person |

What you must **never** do: set it to "failed" after a time limit and try again with a new number. That is how double debits arise.

Let's play through how much of a difference this makes. The provider is bad: 5% of the answers get lost, although it did debit.

```python
import random


class Provider:
    def __init__(self, rnd):
        self.rnd, self.debits, self.known = rnd, {}, {}

    def charge(self, order, key):
        if key not in self.known:                            # same number: not a second time
            self.known[key] = "ok"
            self.debits[order] = self.debits.get(order, 0) + 1
        if self.rnd.random() < 0.05:
            raise TimeoutError                               # debited, but the answer is lost
        return "ok"

    def status(self, key):
        return self.known.get(key)


def careless(p, order):
    for attempt in range(3):
        try:
            return p.charge(order, key=f"{order}-{attempt}") # a new number each time
        except TimeoutError:
            pass
    return "failed"


def careful(p, order):
    key = f"pay-{order}"
    try:
        return p.charge(order, key)
    except TimeoutError:                                     # we do not know: ask
        return p.status(key) or p.charge(order, key)


for way in (careless, careful):
    p = Provider(random.Random(6))
    said = [way(p, o) for o in range(100_000)]
    twice = sum(n > 1 for n in p.debits.values())
    print(f"{way.__name__:<9} debited more than once: {twice:>5} of 100,000 | reported as ok: {said.count('ok'):,}")
```

```txt
careless  debited more than once:  4945 of 100,000 | reported as ok: 99,976
careful   debited more than once:     0 of 100,000 | reported as ok: 100,000
```

### 4. Write it into the book

The state changes, and **in the same transaction** a note is written: "pay_91 was collected". A separate worker takes the notes and passes them on: to the ledger, to dispatch, to the e-mail. If he crashes, the note is still there. This is called *outbox* ([Distributed Transactions](/wiki/system-design/distributed-transactions)).

### 5. In the evening: compare

The provider sends a list of everything that really flowed. Compare it line by line with our book.

| | In our book | On their list | Then |
| --- | --- | --- | --- |
| ✅ | Yes | Yes, same amount | Good |
| ❓ | Yes | No | Still on the way? Otherwise investigate |
| ❓ | No | Yes | **We have missed something.** Add it |
| ❌ | 1,000 | 100 | Mistake, a person |

This is the net under the trapeze. It finds the errors in all the other steps. Without it you only hear about them from customers.

---

## The ledger: nobody writes "balance = 980"

A balance tells you *how much*, but not *why*. Therefore accountants have been doing something else for 500 years: **for each movement at least two entries, and together they make zero.**

Asha buys for 1,000 rupees, our fee is 2%:

| Account | Entry |
| --- | --- |
| The provider owes us | +1,000 |
| We owe the seller | −980 |
| Our fee | −20 |
| **Together** | **0** |

Money does not appear and does not disappear. If the sum is ever not zero, there is a mistake, and you see it immediately.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE ledger (id INTEGER PRIMARY KEY, movement TEXT, account TEXT, amount INT)")


def book(movement, **entries):
    if sum(entries.values()) != 0:
        raise ValueError(f"{movement} does not balance: {sum(entries.values()):+d}")
    with db:
        db.executemany("INSERT INTO ledger (movement, account, amount) VALUES (?, ?, ?)",
                       [(movement, a, v) for a, v in entries.items()])


book("sale 91", provider=100_000, seller=-98_000, fee=-2_000)
book("refund 91, part", provider=-30_000, seller=30_000)         # new entries, the old ones stay
try:
    book("typing mistake", provider=50_000, seller=-5_000)
except ValueError as e:
    print("refused:", e)
print(db.execute("SELECT account, sum(amount) FROM ledger GROUP BY account ORDER BY 1").fetchall())
print("everything together:", db.execute("SELECT sum(amount) FROM ledger").fetchone()[0])
```

```txt
refused: typing mistake does not balance: +45000
[('fee', -2000), ('provider', 70000), ('seller', -68000)]
everything together: 0
```

Nothing is ever corrected or deleted. Made a mistake? Then write the opposite entry. So you can still see years later what happened.

---

## Giving money back

A refund is a **new record** with new entries, not a change to the old one. Lock the payment row and check: all refunds together may never be more than what was collected. Otherwise two employees who click at the same time pay back twice.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Provider does not answer | "Unclear", ask. Never blindly again |
| Our service crashes in the middle | "In progress" stands in the database, a tidying job asks |
| Webhook comes twice | Number of the message is unique, the second is ignored |
| Webhook comes from a forger | Signature is wrong, throw away |
| Provider down for an hour | **New** payments via the second provider. **Unclear ones never!** |

The last line is worth a sentence in the interview. An unclear payment at the second provider is exactly the double debit that we want to prevent.

---

## Deep dive (interview Q&A)

<toggle>
Messages arrive in the wrong order.

Only allow the arrows from the state diagram. In doubt, don't believe the message, but ask the provider: "What is the state now?" The message is then only a doorbell. See [Design Webhook](/wiki/system-design/design-webhook).
</toggle>

<toggle>
Why do you need the separate note (outbox)? You could send it directly.

Database and queue are two systems. If you crash between the two, the payment is stored, but nobody finds out: no parcel. With the note in the same transaction there is only "both" or "neither".
</toggle>

<toggle>
How do you keep the balance quick, if you have to add up millions of rows?

Keep a finished balance beside it, updated in the same transaction. But the entries are the truth. At night, add up and compare.
</toggle>

<toggle>
One huge seller, 500 bookings a second on one account.

Then everybody waits for the same row. Either only write entries and update the balance every few seconds, or divide the account into ten sub-accounts ([Distributed Counters](/wiki/system-design/distributed-counters)).
</toggle>

<toggle>
Payment and warehouse are different services. How do you keep them together?

With steps and ways back: reserve → set the money aside → confirm → collect. If something goes wrong, release and undo. That is the [Saga Pattern](/wiki/system-design/saga-pattern). And that is why "set aside" and "collect" are so practical: undoing the first costs nothing and the customer sees nothing.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | The flow, number against doubles, relational database |
| Senior | "Unclear" as a state, webhooks, note in the same transaction, ledger, daily comparison |
| Staff | Rules for the second provider, card data outside, checks by auditors, several regions |

---

## Interview cheatsheet

- No answer = unclear, not failed
- First write, then call
- The same number for every attempt, passed on to the provider
- Two entries, together zero, never change anything
- The comparison in the evening finds what everything else missed
- Never send an unclear payment to the second provider
- Paise as whole numbers
