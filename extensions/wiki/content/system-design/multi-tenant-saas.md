---
title: "Multi-Tenant SaaS"
slug: "multi-tenant-saas"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2071
icon: "🏢"
cover: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04"
coverPosition: "50%"
---

<callout icon="🏢" color="purple_bg">
**One tower block, a hundred families: cheap, but nobody may get into another flat, and nobody may use up all the hot water.**

- House, row house or tower block: how much is shared?
- Two locks, one in the program and one in the database
- Taking turns, so that a large customer does not block the small ones
</callout>

<table-of-contents />

---

## In plain words

You want to house a hundred families. You can build a hundred houses: quiet, safe, expensive. Or one tower block with a hundred flats: cheap, one roof, one lift. But then you have to make sure of two things:

- **Nobody gets into somebody else's flat.** The worst accident of all
- **Nobody uses up all the hot water.** The most frequent annoyance

Software that many companies use at the same time (Slack, Shopify, an accounting program) is such a tower block. The companies are called **tenants**, and the technique is called *multi-tenancy*.

So on this page everything revolves around: how much do they share, how do you keep them apart, and what do you do with the family that showers all day?

---

## House, row house or tower block

![The more is shared, the cheaper, and the more the walls depend on you](sd-mt-models.svg)

| | Own database (**silo**) | Own area in one database (**bridge**) | Everything in the same tables (**pool**) |
| --- | --- | --- | --- |
| Separation | Very strong | Medium | Only as good as your code |
| Cost per customer | High | Medium | Almost nothing |
| How many customers | Up to hundreds | Up to a few thousand | Millions |
| Changing a table | Once per customer! | Once per customer! | Once |
| Restoring *one* customer | Easy | Works | Laborious |
| Suitable for | Banks, hospitals, very large ones | In between | Free and small ones |

**The good standard answer:** the many small ones together, the few large ones who pay for it separately. And **the same code** for both. The only difference is an entry in a directory: customer 7 → shared database, customer 12 → own one.

---

## The structure

![Flow diagram: acme.example.com, Entrance: which customer?, globex.example.com, Program knows the customer, watches limits, Administration: set up, plans, bills](diagram:flow-92724fa1037e.svg)

Two halves that you should separate:

- The **administration** creates customers, knows plans, writes bills
- The **operation** answers the requests. It must continue even if the administration is down at the moment

---

## Never into the wrong flat

### Where does the program know the customer from?

From the **signed pass** that was issued at login. Never from something the browser can change. `GET /invoices?customer=7`: then I'll just try 8.

### Two locks

**Lock 1:** the program adds `AND tenant_id = 7` to each query, in **one** common place. But what if somebody writes a query late in the evening and forgets it?

**Lock 2:** the database itself pays attention. In PostgreSQL this is called *row-level security*:

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE  ROW LEVEL SECURITY;        -- also for the owner of the table

CREATE POLICY own_rows ON invoices
  USING (tenant_id = nullif(current_setting('app.tenant', true), '')::int);

BEGIN;
SELECT set_config('app.tenant', '7', true);            -- true: only for this transaction
SELECT * FROM invoices;                                -- somebody forgot the WHERE
COMMIT;
```

I tried it with three invoices, two from customer 7 and one from customer 8:

| Attempt | Result |
| --- | --- |
| Customer never set | 0 rows. In case of doubt closed |
| Set to 7, query **without** `WHERE` | 2 rows, only his own |
| After the end of the transaction | 0 rows again |
| As customer 7, write an invoice for customer 8 | Error: *violates row-level security policy* |
| Logged in as the superuser | 3 rows. **The lock does not apply to him!** |

Two traps are hidden here:

- The program must **not** log in as superuser
- Database connections are reused. If you set the customer for the **whole connection** instead of for the transaction, the next request, from another customer, inherits it. This is a real, nasty bug

### The places everybody forgets

- **Cache:** `user:42` exists for each customer. Always `tenant:7:user:42`
- **Search index**, file names, exports, statistics
- **Jobs in the background:** the customer must be in the message
- **Logs and error messages**

And a **test for each endpoint**: log in as customer A, ask for something belonging to B, expect "not found". Automatically, with every change.

---

## The family that showers all day

Customer A uploads a million rows. All go into one queue. Customer B wants to create a single invoice and gets in line, behind the million.

![First come, first served is unfair. Taking turns helps](sd-mt-fair.svg)

```python
from collections import OrderedDict, deque

work = [("A", i) for i in range(1_000)] + [("B", 0), ("C", 0), ("C", 1)]        # A was first, with a lot


def first_come(jobs):
    return list(jobs)


def in_turn(jobs):
    rows = OrderedDict()
    for who, job in jobs:
        rows.setdefault(who, deque()).append((who, job))
    done = []
    while rows:
        who, row = rows.popitem(last=False)                  # next customer in the circle
        done.append(row.popleft())                           # one job, then it is the next one's turn
        if row:
            rows[who] = row
    return done


for name, order in (("first come, first served", first_come(work)), ("everybody in turn", in_turn(work))):
    ready = {who: max(i for i, (w, _) in enumerate(order, 1) if w == who) for who in "ABC"}
    print(f"{name:<26} finished after: A {ready['A']:>5}, B {ready['B']:>5}, C {ready['C']:>5}")
```

```txt
first come, first served   finished after: A  1000, B  1001, C  1003
everybody in turn          finished after: A  1003, B     2, C     5
```

B is finished after 2 jobs instead of 1,001, and A hardly notices: 1,003 instead of 1,000.

What else helps:

| What can run out | What to do |
| --- | --- |
| Requests | Limit per customer and plan ([Design Rate Limiter](/wiki/system-design/design-rate-limiter)) |
| Database | Time limit per query, only so many connections per customer |
| Storage | Quota |
| Nothing helps | Move this customer to his own database |

---

## Moving a customer, while he is working

At some point customer 12 becomes too large for the tower block. The move:

1. Copy his rows to the new database
2. Let all changes since then follow ([Change Data Capture](/wiki/system-design/change-data-capture))
3. Stop his writing for a few seconds
4. Compare the number and the sums
5. Change the entry in the directory: 12 → new
6. Continue. Delete the old rows after a few weeks

This only works because **all** ask the directory. If somewhere an address is fixed in the code, you will notice it at step 5.

---

## Common mistakes

- **The customer comes from the address or the form** instead of from the pass
- **An own version of the code for one important customer.** After three years there are 30 versions
- **Nobody knows what a customer costs.** Often a few use most of it, sometimes on the smallest plan. Stick the customer number on requests, queries and storage
- **Extra wishes as extra columns** for all. Better a JSON field or a table for own fields

---

## Deep dive (interview Q&A)

<toggle>
How do you divide a shared database that has become too large?

By customer. Then everything of one customer lies together, and hardly any query needs two machines. But do not calculate the place rigidly from the number, keep a directory, so that individual ones can move. And begin each combined index with `tenant_id`. See [Database Partitioning](/wiki/system-design/database-partitioning).
</toggle>

<toggle>
Customer 7 deleted his data by mistake and wants yesterday's state back.

In a shared database you must not simply load the backup, that would set everybody back. So: restore the backup beside it, take out customer 7's rows, and put them back in. That takes hours. That is why it is better to only **mark** as deleted at first, for 30 days.
</toggle>

<toggle>
A bad new version affects all customers at once. How do you limit that?

With **cells**: not one large tower block, but ten small ones, each complete with program, database and queue. Each customer lives in one. If something breaks, it affects a tenth. And new versions move in cell by cell. See [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).
</toggle>

<toggle>
A customer demands that his data stays in India.

An own cell in the Indian region, and an entry in the directory. Do not forget backups, logs, search and e-mail providers. They are also places where data lies.
</toggle>

---

## Interview cheatsheet

- Many small ones together, the few large ones separately, the same code
- Customer from the signed pass, never from the address
- Two locks: program and database
- `set_config(..., true)`, only for the transaction
- Customer into every cache key
- Everybody in turn instead of first come, first served
- A directory instead of a fixed calculation, then moving is possible
