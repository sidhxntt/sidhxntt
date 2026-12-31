---
title: "Distributed Transactions"
slug: "distributed-transactions"
section: "Domain Knowledge"
group: "Distributed Systems"
order: 3007
icon: "🚡"
cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745"
coverPosition: "50%"
---

<callout icon="🏡" color="blue_bg">
**All or nothing across several databases: agree beforehand, or do it and make good afterwards.**

- Two-phase commit is correct, but it can block everybody
- Between services: saga, or reserve with an expiry date
- The best distributed transaction is the one you do not need
</callout>

<table-of-contents />

---

## In plain words

Five friends want to rent a holiday home. It only works if **all** come along. How do you agree?

**Way 1:** one of you phones round: "Would you come? If yes, keep the week free and **do not promise it to anybody else** until I ring again." When all have said yes, a second round: "It is settled!" If only one says no: "It is off, you can make other plans."

That works. But if the organiser loses his phone after the first round, five people sit there with a blocked week and dare not do anything.

**Way 2:** everybody books at once. If one drops out, the others cancel.

These are the two great families of **distributed transactions**: agree first (*two-phase commit*), or do it and make good if needed (*saga*).

---

## The problem

In one database, "all or nothing" is easy: [Database Transactions](/wiki/system-design/database-transactions). As soon as order, payment and stock lie in **different** databases, there is no common "now!" any more. Each can only decide for itself, and in between somebody can fail.

(This is **not** about several copies of the same data. That is the subject of [Consistency Models](/wiki/system-design/consistency-models). Here different things must happen together.)

---

## Way 1: two-phase commit (2PC)

![First ask everyone, then tell everyone](sd-disttx-2pc.svg)

**Phase 1, prepare.** The coordinator asks all: "Could you?" Each does the work, writes it safely to its disk, keeps the locks, and answers yes or no. **Whoever says yes can no longer go back on its own.**

**Phase 2, decide.** All yes: the coordinator writes down "commit" and tells everyone. One no, or no answer: "undo".

### The weak point, seen for real

PostgreSQL can do this. I prepared a transaction and then ended the program, as if the coordinator had crashed:

```sql
BEGIN;
UPDATE acc SET bal = bal - 30 WHERE id = 1;
PREPARE TRANSACTION 'order-102';     -- "yes, I could"
-- the coordinator disappears here
```

What another program then experiences:

```txt
SELECT gid FROM pg_prepared_xacts;         ->  order-102
UPDATE acc SET bal = bal - 5 WHERE id = 1; ->  ERROR: canceling statement due to lock timeout
SELECT bal FROM acc;                       ->  100
```

**The account is blocked,** although nobody is connected any more. I even restarted the database: `order-102` was still there and still held the lock. Only an explicit `COMMIT PREPARED 'order-102'` released it, and then the balance was 70.

That is not an error, it is the promise: "yes" means yes. But it shows why people fear 2PC:

- **Blocked** if the coordinator fails at the wrong moment
- **Slow:** two rounds, and all wait for the slowest, with locks
- **Everyone must be able to do it.** A payment company cannot

**Where it is used all the same:** *inside* databases that distribute their data over many machines (Spanner, CockroachDB). There the coordinator itself has several copies that agree by majority ([Consensus](/wiki/system-design/consensus)), so it does not simply disappear. That solves the worst part.

(*Three-phase commit* wanted to remove the blocking with an additional round. But it can go wrong when the network is cut, and it is hardly used.)

---

## Way 2: saga

Each step is completed at once in its own database. If a later one fails, the earlier ones are made good again: hotel cancelled, money refunded. All about it, with code: [Saga Pattern](/wiki/system-design/saga-pattern).

| | 2PC | Saga |
| --- | --- | --- |
| Others see something half-finished | No | **Yes, for a moment** |
| Holds locks over several services | **Yes** | No |
| One participant is away | All wait | Continue later, or make good |
| Undoing | Done by the database | You write it yourself |
| Outside partners | Hardly possible | Possible |
| Fits | Within one database system | Between services |

---

## Way 3: try, confirm, cancel (TCC)

Something in between, on the level of your own program. Every service offers three calls:

1. **Try:** reserve. "Hold 30 on the card", "keep the seat for 10 minutes"
2. **Confirm:** make it final
3. **Cancel:** let it go

Nothing is locked in the database, only **reserved**, and the reservation expires by itself. That is the difference: if the organiser loses his phone, the week is free again after ten minutes. You know it from cinemas and flights. The price: each service must build it in.

---

## Way 4: do not need it

The best one. Three questions beforehand:

1. **Do these things really belong in different databases?** If order and stock always change together, put them together. One local transaction, finished
2. **Does it have to happen at the same moment?** The confirmation email can come ten seconds later. A message is enough
3. **Can it be repaired?** Compare the payment list with the orders every night, and clear up the few cases

Most "distributed transactions" disappear with these questions.

---

## The most important building block: the outbox

A service wants to change something in its database **and** send a message about it. Those are already two systems! If it crashes in between, one of them is missing.

The solution: write the message **into the same database**, in the same transaction:

```python
import sqlite3

db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("""
    CREATE TABLE orders (id INTEGER PRIMARY KEY, amount INTEGER);
    CREATE TABLE outbox (n INTEGER PRIMARY KEY, message TEXT, sent INTEGER DEFAULT 0);
""")


def create_order(id_, amount, crash=False):
    db.execute("BEGIN")
    db.execute("INSERT INTO orders VALUES (?, ?)", (id_, amount))
    db.execute("INSERT INTO outbox (message) VALUES (?)", (f"order {id_} created",))
    db.execute("ROLLBACK" if crash else "COMMIT")            # both or neither


def postman(send, dies_before_noting=False):                 # runs separately, all the time
    for n, message in db.execute("SELECT n, message FROM outbox WHERE sent = 0 ORDER BY n").fetchall():
        send(message)
        if dies_before_noting:
            return
        db.execute("UPDATE outbox SET sent = 1 WHERE n = ?", (n,))


received = []
create_order(1, 300)
create_order(2, 500, crash=True)
postman(received.append, dies_before_noting=True)            # sent, but not noted
create_order(3, 80)
postman(received.append)                                     # starts again

print("orders:  ", db.execute("SELECT id FROM orders").fetchall())
print("received:", received)
```

```txt
orders:   [(1,), (3,)]
received: ['order 1 created', 'order 1 created', 'order 3 created']
```

Order 2 exists nowhere, neither as an order nor as a message. Order 1 was sent **twice**, because the postman died before he could tick it off. That is typical: nothing is lost, but something can come twice. So the receiver must recognise doubles by the number.

Instead of the postman, the database's log can also be read: [Change Data Capture](/wiki/system-design/change-data-capture).

---

## How to choose

![Flow diagram: Can it all live in one database?, Normal transaction, Is a moment later good enough?, Outbox + message, Can steps be made good again?, Saga, or reserve first (TCC, Database that does 2PC with majority inside](diagram:flow-e6432249cf61.svg)

---

## Common mistakes

- Changing the database and then sending a message, without an outbox
- 2PC between twenty services
- A prepared transaction that nobody watches. It blocks for ever
- Thinking about the technique before asking whether it has to be separate

---

## Deep dive (interview Q&A)

<toggle>
Your checkout: order, payment, stock. What do you suggest?

Order and stock in **one** database, if the team allows it: one transaction reserves and creates the order. Payment is outside anyway: reserve the amount, then confirm. If payment fails, release the stock. A leading service keeps the state of every order. Everything carries the order number, so that repeats do no harm.
</toggle>

<toggle>
What does a participant do that has said yes and hears nothing more?

Wait and ask, the coordinator or the other participants. It must not decide alone. If nobody knows, an administrator has to. This is exactly why you replicate the coordinator.
</toggle>

---

## Interview cheatsheet

- First: can we avoid it?
- 2PC: ask all, then tell all. Correct, but it blocks. Fine inside a database
- Saga: do and make good. TCC: reserve with an expiry
- Outbox: change and message in one transaction, doubles possible
- Say what the user sees in between

The blocked account: own run on PostgreSQL 16
