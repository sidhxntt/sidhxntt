---
title: "Design Uber"
slug: "design-uber"
section: "Real Use Cases"
group: ""
order: 4010
icon: "🚕"
cover: "https://images.unsplash.com/photo-1635776062764-e025521e3df3"
coverPosition: "50%"
---

<callout icon="🚕" color="blue_bg">
**A dispatcher with a radio, for two million cars at the same time.**

- Positions: half a million a second, may be lost
- Assigning: rare, but never one driver twice
- The trip: a chain of states that survives every crash
</callout>

<table-of-contents />

---

## In plain words

In a small town there used to be a dispatcher with a radio. She knew where all twelve taxis were. "Car 7, Station Road, please." "Car 7, understood."

Uber is this woman, for two million cars at the same time. And her work consists of three things that each need a completely different treatment:

- **Knowing where everyone is:** half a million messages a second, but if one gets lost, it does not matter
- **Giving each trip to exactly one car:** rare, but must never go wrong
- **Accompanying the trip until it is paid:** slow, and must survive every crash

Whoever builds all three in the same way fails. That is the most important thought in this task.

---

## What we are building

<columns>
<column>
### It must

1. Name a price and waiting time beforehand
2. Find a driver nearby and offer the trip
3. Show the car moving on the map
4. Take the trip from request to payment
</column>
<column>
### And it should be

- **Quick:** a driver within a few seconds
- **Never** one driver for two trips
- **500,000** position messages a second
- **Trips and money** survive everything
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> how prices by demand are set, fraud, sharing a car.
</callout>

---

## Rough numbers

- 2 million drivers online, one message every 4 seconds: **500,000 a second**
- 20 million trips a day: 230 a second
- Each trip is looked at by one person: nobody wants to see all cars, only a few nearby

There is a factor of 2,000 between the first and the second number. So **two separate paths**.

---

## Path 1: where is everybody?

![Positions are quick and may be lost, trips are slow and must not](sd-uber-paths.svg)

The driver's phone has a permanent line (WebSocket) and sends its position. It goes into **memory**, not into the main database:

- 2 million drivers x 100 bytes = 200 MB. That fits on one machine easily. But 500,000 changes a second do not, so divide **by region**
- Each entry has an **expiry** of 15 seconds. Whoever no longer reports disappears by himself
- If a machine fails: start empty. After four seconds everybody has reported again! **The best backup is waiting**

Beside it, everything also goes through a log into cheap storage: for bills, disputes and better forecasts.

**Send less:** a car standing at a red light does not need to report every 4 seconds.

### Who is near?

The map is divided into boxes (hexagons, [H3 Hexagonal Hierarchical Spatial Index](/wiki/system-design/h3-hexagonal-hierarchical-spatial-index)). Look in your own and the ones around it. Fewer than five drivers? One ring further.

```python
import math
import random
from collections import defaultdict

random.seed(12)
SIZE = 0.5                                                   # km per box


class Drivers:
    def __init__(self):
        self.boxes, self.where = defaultdict(set), {}

    def report(self, driver, x, y):
        new, old = (int(x // SIZE), int(y // SIZE)), self.where.get(driver)
        if old and old[0] != new:
            self.boxes[old[0]].discard(driver)               # only when a border was crossed
        if not old or old[0] != new:
            self.boxes[new].add(driver)
        self.where[driver] = (new, x, y)

    def nearest(self, x, y, want=3, max_rings=10):
        cx, cy, found, self.looked = int(x // SIZE), int(y // SIZE), [], 0
        for ring in range(max_rings + 1):
            for i in range(cx - ring, cx + ring + 1):
                for j in range(cy - ring, cy + ring + 1):
                    if max(abs(i - cx), abs(j - cy)) == ring:
                        for d in self.boxes.get((i, j), ()):
                            self.looked += 1
                            _, dx, dy = self.where[d]
                            found.append((math.hypot(dx - x, dy - y), d))
            found.sort()
            if len(found) >= want and found[want - 1][0] <= ring * SIZE:     # nobody nearer can be further out
                break
        return found[:want]


city = Drivers()
for d in range(20_000):
    city.report(d, random.uniform(0, 40), random.uniform(0, 40))
best = city.nearest(20.1, 20.1)
check = sorted((math.hypot(x - 20.1, y - 20.1), d) for d, (_, x, y) in city.where.items())[:3]
print([f"driver {d}: {km * 1000:.0f} m" for km, d in best], "correct:", best == check)
print("looked at", city.looked, "of 20,000 drivers")
```

```txt
['driver 16454: 321 m', 'driver 2322: 351 m', 'driver 9576: 398 m'] correct: True
looked at 24 of 20,000 drivers
```

**The nearest is not the best.** What counts is the time by road: on the other side of the river is far away. So take the 20 nearest and ask the route service for the real minutes ([Google Maps System Design](/wiki/system-design/google-maps-system-design)).

---

## Path 2: exactly one

The trip is offered to driver 7. At the same moment, another request finds him too. Two offers for the same driver!

Everything is decided in **one step** in the database:

```sql
UPDATE drivers SET state = 'offered', trip = 812, until = now() + interval '12 seconds'
WHERE id = 7 AND (state = 'free' OR state = 'offered' AND until < now());
-- 1 row: he is mine. 0 rows: somebody was faster, take the next
```

And the same when he accepts: only if the trip is still open. So however many machines work at the same time, there is only one winner. ([Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency))

**One after another or several at once?** One after another is fair, but each refusal costs 12 seconds. All at once is quick, but nine of ten drivers are annoyed. In practice: one after another with a short time limit, and with longer waiting two or three at the same time.

**Even better: not each for himself.** Collect the requests of two or three seconds and distribute them **together**. Perhaps driver A is nearest to both, but if the first passenger takes B, both wait less in total. Uber calls this *batched matching*.

---

## Path 3: the trip as a chain of states

![A trip can only move along the arrows](sd-uber-states.svg)

Only these steps are allowed. "Finished" cannot become "looking" again, and a second "accepted" is refused.

**With each step something else has to happen:** inform, start the clock, charge. So state and note ("trip 812 is finished") are written **in one transaction**, and workers deal with the note. If one crashes, it is done again. That is the outbox from [Distributed Transactions](/wiki/system-design/distributed-transactions).

Charging has the trip number as protection against doubles. And if payment fails, the trip is still finished: the passenger has arrived. The money is a separate matter.

---

## Showing the car

The passenger has a permanent line as well. The position of **his** driver is passed on:

![Flow diagram: Driver's phone, Gateway 3, Positions, Gateway 9, Passenger's phone](diagram:flow-2281d6b623b1.svg)

Every 4 seconds is enough. The phone draws the car **moving smoothly** in between and puts it on the road, although GPS says it is driving through a house.

---

## The price beforehand

Basic price + kilometres x rate + minutes x rate, times a factor by demand. Kilometres and minutes come from the route, not from the straight line.

**The price is fixed for some minutes** and gets a number. When ordering, this number is sent along. So nobody can cheat, and nobody is surprised.

The factor is calculated per box and minute: requests in proportion to free drivers, smoothed with the neighbours. It is displayed openly.

---

## When something fails

| Failure | What happens |
| --- | --- |
| Positions of a region | Start empty, filled after a few seconds |
| Driver's line breaks off during a trip | The trip continues. The phone collects positions and sends them later |
| Passenger's app crashes | Everything is on the server. After opening he sees the same state |
| Payment provider | Trip ends normally, charge later |
| Whole region | Trips are in a copy elsewhere. Those running continue there |

---

## Deep dive (interview Q&A)

<toggle>
After a football match, 30,000 people want a car at the same time.

Divide the box further, so that it does not lie on one machine. Honestly show "18 minutes waiting time". Put requests in a queue instead of all at once. Inform drivers in the area beforehand, because the end of the match is known. And the factor by demand attracts drivers.
</toggle>

<toggle>
How do you prevent a driver from pretending to be somewhere else?

The app checks whether a false position is switched on. On the server: 40 km in 4 seconds is impossible. Compare with wifi and mobile phone masts. And in case of doubt do not block, but look more closely.
</toggle>

<toggle>
Why not simply everything in PostgreSQL with PostGIS?

For one city that would be fine, and I would begin like that: 5,000 drivers are 1,250 changes a second. With 500,000 the database would only be busy writing positions that are worthless after 4 seconds.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Boxes on the map, WebSocket, states of a trip |
| Senior | Separates positions and trips, one winner by conditional update, outbox |
| Staff | Distributing together, large events, failure of a region, division by city |

---

## Interview cheatsheet

- Three tasks, three treatments
- Positions: in memory, with expiry, by region
- Assign: one conditional step
- Trip: states, and note in the same transaction
- Time by road, not straight line
