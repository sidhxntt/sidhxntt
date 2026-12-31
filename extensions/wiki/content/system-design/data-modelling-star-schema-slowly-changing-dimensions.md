---
title: "Data Modelling: Star Schema & Slowly Changing Dimensions"
slug: "data-modelling-star-schema-slowly-changing-dimensions"
section: "Fundamentals"
group: "Big Data"
order: 2064
icon: "⭐"
cover: "https://images.unsplash.com/photo-1536195892759-c8a3c8e1945e"
coverPosition: "50%"
---

<callout icon="⭐" color="yellow_bg">
**Numbers in the middle, descriptions around them. Then every question has the same form.**

- First decide: what is one row?
- When a customer moves, last year's purchases must stay in the old city
- Stock cannot be added up over days, percentages not at all
</callout>

<table-of-contents />

---

## In plain words

You have a shoebox with ten thousand receipts from your shop. At the end of the year you want to know: how much coffee did I sell in Pune in December?

On each receipt there are two kinds of things:

- **Numbers:** 2 pieces, 180 rupees. You can add them up
- **Descriptions:** which day, which shop, which customer, which product. By them you sort and ask

If you separate the two and put the **numbers in the middle and the descriptions around them**, it looks like a star. And every question suddenly has the same form: *"add up this number, sorted by these descriptions."*

This is what data modelling for reports is about. The numbers are called **facts**, the descriptions **dimensions**.

---

## Why not simply use the shop's tables?

The shop's database is built so that **changing** is safe: every piece of information is in exactly one place (more on [Normalisation](/wiki/computer-science/normalisation)). Therefore even a simple question needs eight tables. In addition, a large question would slow down the customers who are ordering at the moment. And the shop only knows **today**: where the customer lived last year has long been overwritten.

So you copy the data into a second database, built for **asking**. Why the two are so different is explained on [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics).

---

## The star

![Numbers in the middle, descriptions around them](sd-dm-star.svg)

```sql
SELECT c.city, p.category, sum(f.amount) AS revenue
FROM   fact_sales   f
JOIN   dim_customer c ON c.customer_key = f.customer_key
JOIN   dim_product  p ON p.product_key  = f.product_key
JOIN   dim_date     d ON d.date_key     = f.date_key
WHERE  d.year = 2026 AND d.quarter = 4
GROUP  BY c.city, p.category;
```

Read it aloud: "Revenue by city and category in the fourth quarter." Every query looks like this. That is the charm: whoever has understood one, understands them all.

**Why an own table for the date?** Because of questions such as "only weekends", "without public holidays", "in the financial year from April". All this is a column there, and nobody has to calculate.

**The dimensions are wide and repeat themselves.** "Drinks" is written there two hundred times. In a shop database that would be a sin, here it is intended: one table less to join.

If you divide the dimensions further (product → category → department), it is called a **snowflake**. It saves a little space, but the queries become longer and usually slower. The star is the better default.

If several number tables share the same descriptions, for instance sales and deliveries both use date and product, it is called a **constellation** or galaxy.

---

## Building it in four steps

1. **Which event?** Sales
2. **What is one row?** One line on the receipt. This is the most important sentence of all. It is called the **grain**
3. **Which descriptions belong to it?** Customer, product, shop, day
4. **Which numbers?** Quantity, amount

### Why step 2 decides everything

A receipt has three lines, and shipping of 50 rupees for the whole receipt. Somebody puts the shipping into every line, because there was still room for it. Then somebody else adds up:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE lines (receipt INT, product TEXT, amount INT, shipping INT);
INSERT INTO lines VALUES (1, 'tea', 200, 50), (1, 'cup', 300, 50), (1, 'spoon', 100, 50), (2, 'tea', 200, 50);
""")
print("shipping added up:   ", db.execute("SELECT sum(shipping) FROM lines").fetchone()[0])
print("really paid:         ", db.execute("SELECT sum(s) FROM (SELECT max(shipping) s FROM lines GROUP BY receipt)").fetchone()[0])
```

```txt
shipping added up:    200
really paid:          100
```

Double the truth, and no error message. So: **never mix two grains in one table.** Either divide the shipping among the lines, or give it its own table.

---

## Four kinds of number tables

| Kind | One row is | Example |
| --- | --- | --- |
| **Event** | Something happened | A sale |
| **Photograph** | State at a moment, taken regularly | Stock per product, every evening |
| **Journey** | A process that gets new dates along the way | Order: placed, packed, sent, arrived |
| **Without a number** | Only that it happened | Asha was in class |

**Not everything may be added up:**

- Revenue: always. Over days, shops, products
- Stock: over shops yes, over days **no**. 10 pieces on Monday and 10 on Tuesday are not 20
- Percentages: **never.** Store the two numbers from which they come, and divide at the end

---

## When a description changes

Asha lives in Pune and buys a lot. On 1 July she moves to Delhi. If you now ask "revenue in Pune last year", should her purchases count there?

Of course. She **was** in Pune. But if you simply overwrite the city, her whole past moves with her, and Pune loses revenue that was real.

The technical term is terrible: *slowly changing dimensions*, SCD. The solutions are simple:

| Type | What you do | Asha's old purchases count for |
| --- | --- | --- |
| **0** | Never change anything | Pune, but new ones as well |
| **1** | Overwrite | Delhi. The past is falsified |
| **2** | **Add a new row**, with "valid from" and "valid to" | Pune. Correct! |
| **3** | A second column "previous city" | Either, but only one step back |

![Two rows for one person, and each purchase points to the right one](sd-dm-scd.svg)

The trick of type 2: the purchase does not point to "Asha", but to **"Asha in the version of that time"**. That is why each row has its own artificial number (*surrogate key*) besides the customer number.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE dim_customer (customer_key INTEGER PRIMARY KEY, customer_id TEXT, city TEXT, valid_from TEXT, valid_to TEXT);
CREATE TABLE fact_sales   (day TEXT, customer_key INT, amount INT);
""")
FOREVER = "9999-12-31"


def customer_arrives(customer_id, city, day):
    now = db.execute("SELECT customer_key, city FROM dim_customer WHERE customer_id = ? AND valid_to = ?", (customer_id, FOREVER)).fetchone()
    if now and now[1] == city:
        return                                                   # nothing new
    with db:                                                     # close and open belong together
        if now:
            db.execute("UPDATE dim_customer SET valid_to = ? WHERE customer_key = ?", (day, now[0]))
        db.execute("INSERT INTO dim_customer (customer_id, city, valid_from, valid_to) VALUES (?, ?, ?, ?)", (customer_id, city, day, FOREVER))


def sale(day, customer_id, amount):
    key = db.execute("SELECT customer_key FROM dim_customer WHERE customer_id = ? AND valid_from <= ? AND ? < valid_to",
                     (customer_id, day, day)).fetchone()[0]      # the version that was valid THEN
    db.execute("INSERT INTO fact_sales VALUES (?, ?, ?)", (day, key, amount))


customer_arrives("C-7", "Pune", "2026-01-01")
sale("2026-03-10", "C-7", 500)
customer_arrives("C-7", "Delhi", "2026-07-01")
sale("2026-08-02", "C-7", 300)
sale("2026-06-30", "C-7", 90)                                    # arrives five weeks late
for row in db.execute("SELECT * FROM dim_customer"):
    print(row)
print(db.execute("SELECT city, sum(amount) FROM fact_sales JOIN dim_customer USING (customer_key) GROUP BY city").fetchall())
```

```txt
(1, 'C-7', 'Pune', '2026-01-01', '2026-07-01')
(2, 'C-7', 'Delhi', '2026-07-01', '9999-12-31')
[('Delhi', 300), ('Pune', 590)]
```

The late purchase from 30 June was assigned correctly to Pune as well, because the search is for the **day of the purchase** and not for "current".

**A small detail with large effect:** "valid from" counts, "valid to" no longer counts. Then no day belongs to two rows and no day to none.

**When which?** Correct a typing mistake: type 1. History matters: type 2. In doubt, type 2, because you can forget later, but not remember later.

---

## Playing with the cube

In reporting tools you hear of a **data cube**. Imagine a dice with three edges: time, place, product. In each little cell there is a number. Then there are five movements:

| Movement | In plain words |
| --- | --- |
| **Roll up** | From days to months. Zoom out |
| **Drill down** | From months to days. Zoom in |
| **Slice** | Cut off one slice: only December |
| **Dice** | Cut out a small cube: December, Pune and Delhi, only drinks |
| **Pivot** | Turn it: rows become columns |

In SQL that is simply another `GROUP BY` or another `WHERE`.

---

## Common mistakes

- **Grain not written down.** Then two people understand two different things
- **A join that multiplies rows.** Before and after each join: is the sum still the same?
- **Joining with "current"** although old purchases are concerned
- **Each department has its own customer table.** Then "revenue per complaint" can never be calculated
- **Type 2 for something that changes daily** (account balance). The table explodes

---

## Deep dive (interview Q&A)

<toggle>
A purchase arrives before the customer is known. What do you do?

Never throw the purchase away. Create a placeholder: customer C-99, everything else "unknown". When the customer arrives, fill it in. The sum is correct from the first moment.
</toggle>

<toggle>
Something changes every day, for example the bonus level. Is type 2 still right?

No. Take it out of the customer and make it a small table of its own with ten rows (bronze, silver, gold ...). The purchase then points to both.
</toggle>

<toggle>
Star or one large wide table?

One wide table with everything in it is convenient and quick in databases by columns. But if the category name changes, you have to rewrite a billion rows. Common practice: star as the core, and wide tables for individual dashboards built from it.
</toggle>

<toggle>
What does it mean that dimensions are "conformed"?

That sales, support and marketing use **the same** customer table and the same calendar. Only then can their numbers be put next to each other.
</toggle>

<toggle>
Where does Data Vault fit in?

It records every source and every change separately: things, connections, and details with dates. Good with many sources and strict auditors, but too laborious for asking directly. So you build stars on top of it.
</toggle>

---

## Interview cheatsheet

- First sentence: "One row is one ..."
- Numbers in the middle, descriptions around them
- Type 1 for typing mistakes, type 2 for history
- The purchase points to the version of that time
- Stock not over days, percentages never
- Check the sum before and after each join
