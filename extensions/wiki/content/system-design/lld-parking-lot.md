---
title: "LLD: Parking Lot"
slug: "lld-parking-lot"
section: "Domain Knowledge"
group: "Low-Level Design"
order: 3036
icon: "🅿️"
cover: "https://images.unsplash.com/photo-1616097970275-1e187b4ce59f"
coverPosition: "50%"
---

<callout icon="🅿️" color="blue_bg">
**Ticket, space, pay by the hour. The most asked design task, because everybody knows a car park.**

- Each class has one task, and the space watches itself
- Price and choice of space can be exchanged
- Two cars, one space, the same second: the real question
</callout>

<table-of-contents />

---

## In plain words

You drive into a car park. The machine gives you a ticket, a barrier opens, you look for a space. When you leave, you pay by the hour.

As a task it is harmless, and that is precisely why it is asked so often: everybody knows a car park, so nothing has to be explained. It tests three things: **tidy classes**, a **price rule that changes**, and **two cars that want the same space at the same second**.

How to approach such tasks in general is on [Low-Level Design: How to Approach the Round](/wiki/system-design/low-level-design-how-to-approach-the-round).

---

## What we are building

<columns>
<column>
### It must

1. Several floors with spaces for motorbikes, cars, lorries
2. Entering: find a suitable free space, give out a ticket
3. Leaving: calculate the price, free the space
4. If it is full: say so clearly
</column>
<column>
### And it should be

- **Several entrances** at the same time
- **The price rule** exchangeable
- **The way of choosing a space** exchangeable
- **Never** two cars on one space
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> reservations, card payment, a motorbike on a car space. (The last one comes as a follow-up question.)
</callout>

---

## Finding the classes

Say it in two sentences and underline: "A **vehicle** drives into the **car park** and gets a **ticket** for a **space** on a **floor**. When leaving, the **price** is calculated."

![Who does what. The two orange ones can be exchanged](sd-park-classes.svg)

| Class | Its only task |
| --- | --- |
| Car park | Runs the process of entering and leaving |
| Space | Pays attention to whether it is occupied, **itself** |
| Ticket | Remembers who, where, since when |
| Choice | Says which spaces are worth trying |
| Price | Calculates |

**Why are choice and price their own classes?** Because they are precisely what will change: weekend prices, "close to the lift please". Everything else about a car park stays as it is.

---

## The code

```python
import math
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime, timedelta


@dataclass(frozen=True)
class Vehicle:
    plate: str
    kind: str                                       # "bike", "car", "lorry"


class Space:
    def __init__(self, number, kind):
        self.number, self.kind = number, kind
        self._vehicle, self._lock = None, threading.Lock()

    def try_occupy(self, vehicle):
        with self._lock:                            # looking and taking in ONE step
            if self._vehicle or self.kind != vehicle.kind:
                return False
            self._vehicle = vehicle
            return True

    def leave(self):
        with self._lock:
            self._vehicle = None

    @property
    def looks_free(self):                           # only a hint, may already be out of date
        return self._vehicle is None


@dataclass
class Ticket:
    vehicle: Vehicle
    space: Space
    since: datetime
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:8])


class LowestFloorFirst:                             # a way of choosing
    def suggest(self, floors, vehicle):
        for spaces in floors:
            for space in spaces:
                if space.kind == vehicle.kind and space.looks_free:
                    yield space


class PerHour:                                      # a price rule
    def __init__(self, paise):
        self.paise = paise

    def price(self, ticket, now):
        hours = math.ceil((now - ticket.since) / timedelta(hours=1))
        return max(1, hours) * self.paise[ticket.vehicle.kind]


class CarParkFull(Exception):
    pass


class CarPark:
    def __init__(self, floors, choice, pricing):
        self._floors, self._choice, self._pricing = floors, choice, pricing
        self._inside, self._lock = {}, threading.Lock()

    def enter(self, vehicle, now):
        for space in self._choice.suggest(self._floors, vehicle):
            if space.try_occupy(vehicle):           # somebody was faster? Then the next one
                ticket = Ticket(vehicle, space, now)
                with self._lock:
                    self._inside[ticket.id] = ticket
                return ticket
        raise CarParkFull(vehicle.kind)

    def exit(self, ticket_id, now):
        with self._lock:
            ticket = self._inside.pop(ticket_id, None)      # only one can get it
        if ticket is None:
            raise KeyError("ticket unknown or already used")
        amount = self._pricing.price(ticket, now)
        ticket.space.leave()
        return amount


# --- try it out ---
floors = [[Space(f"{f}-{i}", "car") for i in range(25)] for f in (1, 2)]
park = CarPark(floors, LowestFloorFirst(), PerHour({"car": 4_000}))
ten = datetime(2026, 1, 1, 10)

t = park.enter(Vehicle("MH12 AB 1234", "car"), ten)
print("space", t.space.number, "| 61 minutes cost", park.exit(t.id, ten + timedelta(minutes=61)) / 100, "rupees")
try:
    park.exit(t.id, ten)
except KeyError as e:
    print("a second time:", e)


def arrive(i):
    try:
        return park.enter(Vehicle(f"KA{i}", "car"), ten).space.number
    except CarParkFull:
        return None


with ThreadPoolExecutor(32) as pool:
    got = [n for n in pool.map(arrive, range(500)) if n]
print(f"500 cars at once, 50 spaces: {len(got)} got in, on {len(set(got))} different spaces")
```

```txt
space 1-0 | 61 minutes cost 80.0 rupees
a second time: 'ticket unknown or already used'
500 cars at once, 50 spaces: 50 got in, on 50 different spaces
```

500 cars from 32 threads at the same time, and exactly 50 get a space, each its own.

---

## The heart: two want the same space

![Between looking and taking there must be no gap](sd-park-race.svg)

Car A and car B both see: space 7 is free. Both drive off. In the code that would be:

```python
if space.looks_free:            # both see: yes
    space.vehicle = me          # both write. The second one wins, the first stands there with a ticket
```

The mistake is the **gap** between looking and taking. In `try_occupy` there is no gap: whoever holds the lock looks **and** takes. The second one comes afterwards, sees that it is taken, and tries the next space.

So `looks_free` is only a hint: "might be worth it". The decision falls somewhere else.

---

## Deep dive (interview Q&A)

<toggle>
Why not simply one lock for the entire car park?

You may do that! It is simpler and correct. But then all entrances wait for each other. For a small car park the simple solution is fine, and saying so is a sign of maturity. With one lock per space, all can enter at the same time.
</toggle>

<toggle>
For each car you go through all the spaces. Isn't that slow?

With 500 spaces, no. With 50,000, yes. Then keep a **stack of free spaces** per kind. When entering, take the top one, when leaving, put it back. That is a single step, no matter how large. And if the nearest should come first: a heap instead of a stack. Then the lock belongs around the stack.
</toggle>

<toggle>
Why do you hand over the time instead of asking for it?

For testing. Otherwise I would have to wait 61 minutes to check the second hour. And the class has no hidden connection to the clock.
</toggle>

<toggle>
What if payment at the exit fails?

Then `exit` as one step is wrong: the space would already be free, but the car is still in there. So two steps: first *say* the price, then *complete* with the payment. The ticket gets states: inside, paid, left. And after payment you have 15 minutes to get out.
</toggle>

<toggle>
Now there are several servers.

Then the lock in memory no longer helps, because each server has its own memory. The database has to decide:

```sql
UPDATE spaces SET vehicle = 'MH12 AB 1234'
WHERE number = '1-7' AND vehicle IS NULL;      -- 1 row: mine. 0 rows: somebody was faster
```

The same idea, only one level higher: looking and taking in one step.
</toggle>

---

## "And now add ..."

| Wish | What you change |
| --- | --- |
| Weekend prices | New price class. Nothing else |
| Near the lift | New choice class. Nothing else |
| Motorbike may use a car space | A rule `fits(vehicle)` in the space |
| Charging station | The space **has** a charger. No new subclass |
| Display "still 12 free" | Whoever is interested is informed when entering and leaving (Observer) |
| Lost ticket | Search by number plate, highest daily price |

If the first two lines really only need one new class, your design was good.

---

## Interview cheatsheet

- The space watches itself. Nobody else can break the rule
- Looking and taking in one step
- Price and choice change, so each has its own class
- Money in paise, time from outside, an error with a name
- One lock is allowed, if you say when it is no longer enough
- Several servers: conditional `UPDATE`
