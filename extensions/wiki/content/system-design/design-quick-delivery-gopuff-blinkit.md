---
title: "Design Quick Delivery (Gopuff, Blinkit)"
slug: "design-quick-delivery-gopuff-blinkit"
section: "Real Use Cases"
group: ""
order: 4038
icon: "🛵"
cover: "https://images.unsplash.com/photo-1447931958677-954446df5f70"
coverPosition: "50%"
---

<callout icon="🛵" color="blue_bg">
**Goal:** Deliver groceries from a small store nearby within minutes, and never sell what is not on the shelf.

- First question: where are you? Your nearest store decides everything
- An order takes all items or none
- The arrival time is a promise made before the order
</callout>

<table-of-contents />

---

## In plain words

You order milk, bread and batteries, and twenty minutes later someone rings the bell. (Blinkit, Zepto and Gopuff work like this.)

This is **not** a shop that sends parcels, and **not** a food app where a restaurant cooks. The company runs hundreds of small stores of its own, called *dark stores*, because no customer ever goes in. So the first question of the app is not "what do you want?" but "**where are you?**", because your nearest store decides what you can buy at all.

The three hard parts:

1. The shelf is small. Ten people want the last milk at the same moment
2. A promise is a promise: "in 12 minutes" is shown **before** you order
3. A rider has to be found, sent and followed on a map

---

## What we are building

<columns>
<column>
### It must

1. Show what is available **near me**, now
2. Order several items, all or nothing
3. Show an honest arrival time
4. Give the order to a rider and show the way live
</column>
<column>
### And it should be

- **Correct with stock:** never sell what is not on the shelf
- **Fast:** availability in under 100 ms
- **Local:** trouble in one city does not touch another
</column>
</columns>

---

## Rough numbers

- 1,000 stores with 5,000 different items each = **5 million stock numbers**. That fits into the memory of one machine
- 2 million orders a day = 23 a second on average, about **250 a second** on Friday evening
- 10 million visits a day, 10 stock questions each = about 1,150 a second, and ten times more at peak

The whole country is not big. **One popular store on Friday evening** is the thing to design for.

---

## The data

| Table | Main fields | Note |
| --- | --- | --- |
| stores | id, place, area served, opening hours | Small, always in memory |
| items | id, name, picture, price | The same everywhere, cached |
| stock | store, item, on shelf, reserved | The important one, split by store |
| orders | id, user, store, state | Split by store as well |
| riders | id, place now, state | Place in memory only |

Stock and orders are split by **store**, so that everything one order touches is on one machine. Then a normal database transaction is enough.

---

## Step 1: which store?

The simple idea is a circle of 3 km around the store. But a river, a motorway or a railway line can make 1 km last twenty minutes. What counts is **riding time**, not distance.

So each store gets a drawn area, calculated from real riding times. We cut the map into small cells and note for each cell which stores serve it, and how long it takes.

![The map is cut into cells once. A lookup is then a single read](sd-delivery-cells.svg)

At night a job calculates the table. When you open the app, your position becomes a cell id, and one read gives the store. Cells are explained in [Geohash](/wiki/system-design/geohash) and [H3 Hexagonal Hierarchical Spatial Index](/wiki/system-design/h3-hexagonal-hierarchical-spatial-index).

If several stores serve you, take the nearest that is open and not overloaded. Mixing goods from two stores in one order would need two riders, so we do not do it.

---

## Step 2: what is on the shelf?

The list page asks for a hundred items at once. We answer from memory, a copy that is a few seconds old. It shows "available", "only 2 left" or "sold out".

**The list may be slightly wrong. The order may not.** So the final check happens at the time of ordering, in the database.

---

## Step 3: ordering, all or nothing

Two people want the last milk, and both have a full basket. Each item is taken with a condition, and if one is missing, everything is undone:

```python
import sqlite3

db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("""
    CREATE TABLE stock (store INT, item TEXT, on_shelf INT CHECK (on_shelf >= 0),
                        PRIMARY KEY (store, item));
    INSERT INTO stock VALUES (7, 'milk', 1), (7, 'bread', 5), (7, 'batteries', 3);
""")


def order(who, basket, store=7):
    db.execute("BEGIN IMMEDIATE")
    for item in sorted(basket):                  # always the same order, see below
        ok = db.execute(
            "UPDATE stock SET on_shelf = on_shelf - ? WHERE store = ? AND item = ? AND on_shelf >= ?",
            (basket[item], store, item, basket[item])).rowcount
        if not ok:
            db.execute("ROLLBACK")
            return f"{who}: sorry, not enough {item}. Nothing was taken"
    db.execute("COMMIT")
    return f"{who}: ordered"


print(order("Asha", {"bread": 2, "milk": 1}))
print(order("Ravi", {"batteries": 1, "bread": 1, "milk": 1}))
print(dict(db.execute("SELECT item, on_shelf FROM stock")))
```

```txt
Asha: ordered
Ravi: sorry, not enough milk. Nothing was taken
{'milk': 0, 'bread': 3, 'batteries': 3}
```

Ravi's batteries and bread are back on the shelf. Then we offer him: "Order without milk?"

<callout icon="🔀" color="yellow_bg">
<b>Why sort the items?</b> If Asha takes milk then bread, and Ravi takes bread then milk, each can hold what the other needs, and both wait forever. This is a <i>deadlock</i>. If everyone takes things in the same order, it cannot happen.
</callout>

### Paying takes time

Taking the goods and paying cannot be one transaction, because the bank needs seconds. So the goods are **reserved** for a few minutes. If the payment fails or time runs out, they go back:

![Flow diagram: *](diagram:flow-7fd69386f796.svg)

---

## Step 4: the promise of 12 minutes

```txt
time = waiting for a packer + packing + waiting for a rider + riding + finding the door
```

Each part comes from recent facts of **this store**: how many orders wait, how many packers and riders work now, how traffic is at this hour. Ask for it before the order, and save the promise with the order. Then you can compare promise and reality, and improve.

**Promise a time that you keep 9 times out of 10**, not the average. With the average you would be late for half of your customers.

When a store is flooded, the honest answers are a longer time, a smaller area, or a short pause. This is overload control with bicycles, see [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms).

---

## Step 5: rider and map

Riders send their position every 4 seconds or so. We need only the newest one, so it lives in memory and disappears when no news comes. The path is written to cheap storage for later.

**Who gets the order?** The nearest free rider is a good start. Better: collect orders for a few seconds and match them together. Two orders to the same street go with one rider, as long as both promises are kept. Finding who is near is the same as in [Design Uber](/wiki/system-design/design-uber).

**Offering, not assuming.** The rider gets 20 seconds to accept. If not, the next one is asked. The change is made with a condition (`WHERE rider IS NULL`), so two riders can never get the same order.

The customer's map does not need to be exact. An update every few seconds is enough, and the app moves the little bike smoothly in between.

---

## The shelf and the computer disagree

A bottle breaks, something is stolen, a packer takes the wrong one. The number in the database is slowly becoming a guess. This is the difference between theory and a real store.

- The packer scans every item. If it is missing, the number is corrected at once
- Keep a small safety distance for fast sellers: show "sold out" at 1, not at 0
- Count a few shelves every day, the busiest ones first
- If something is missing after paying, offer a similar product or give the money back at once

---

## When things go wrong

| Problem | What to do |
| --- | --- |
| The fast stock copy is lost | Rebuild it from the database. The order check does not use it |
| One store's database part fails | That store pauses, a neighbour takes over the cells it can reach |
| The rider's phone goes silent | After some minutes, call. Then give the order to someone else |
| The app sends an order twice | The order id is made by the app, the second one returns the first result, see [Idempotency](/wiki/system-design/idempotency) |

---

## Deep dive (interview Q&A)

<toggle>
Why not a distributed lock for each item?

Not needed. All stock of one store is in one database, and the conditional update already allows only one at a time. A lock service would add a second thing that can fail. See [Distributed Locks](/wiki/system-design/distributed-locks).
</toggle>

<toggle>
How is this different from a flash sale?

A flash sale has **one** item and a million buyers. Here there are thousands of items with a few buyers each, but every order needs several of them **together**. So the problem is all-or-nothing, not one hot number. Compare [Design a Flash Sale (Inventory System)](/wiki/system-design/design-a-flash-sale-inventory-system).
</toggle>

<toggle>
How do you search for "milk" only in my store?

Search the common list of items, then filter by the stock of my store, which is already in memory as "store 7 has these items". Do not build 1,000 separate search indexes.
</toggle>

<toggle>
How do you decide what to put into which store?

Forecast tomorrow's sales per store and item from history, weekday, weather and holidays, then refill at night. It is a batch job for the data team and does not need to be part of the ordering path.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Nearest store, stock per store, order with a transaction |
| Senior | Riding time instead of distance, reservation with expiry, no deadlock, rider offer |
| Staff | Honest promise, wrong stock in the real world, pausing stores, cities kept separate |

---

## Interview cheatsheet

- "Where are you?" comes before "what do you want?"
- Split by store, so one transaction is enough
- The list may be a little old, the order check may not
- All or nothing, always in the same item order
- Reserve while paying, return when time is over
- Promise the time you keep 9 times out of 10
