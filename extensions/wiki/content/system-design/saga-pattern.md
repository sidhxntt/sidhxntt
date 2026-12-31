---
title: "Saga Pattern"
slug: "saga-pattern"
section: "Fundamentals"
group: "Patterns & Templates"
order: 2058
icon: "🗽"
cover: "https://images.unsplash.com/photo-1616097970275-1e187b4ce59f"
coverPosition: "26.96%"
---

<callout icon="🧳" color="blue_bg">
**Flight booked, hotel booked, no car: now you go back the same way and cancel step by step.**

- A chain of finished steps, each with a way of making it good again
- Easy to undo first, impossible to undo last
- Others can see the half-finished state for a moment
</callout>

<table-of-contents />

---

## In plain words

You book a trip: first the flight, then the hotel, then a car. Three companies. The flight is booked, the hotel is booked, and then: no car available, and without a car the hotel cannot be reached.

There is no "undo everything" button for three companies. So you call the hotel and cancel. Then you call the airline and cancel. **You go back the same way, step by step.** The airline perhaps keeps a small fee: cancelled is not the same as never booked.

That is a **saga**: a chain of small, completed steps, and for each one a step that makes it good again.

---

## Why not one transaction?

Within **one** database, "all or nothing" is a gift. But order, payment and stock belong to different services, each with its own database ([Database Per Microservice](/wiki/system-design/database-per-microservice)).

There is a method in which all databases wait for each other until everyone agrees (*two-phase commit*, see [Distributed Transactions](/wiki/system-design/distributed-transactions)). The price: everything stays locked while they are waiting, and if the coordinator fails in the middle, they wait for long. And an outside payment company does not take part anyway.

So a saga gives something up: **for a moment, others can see the half-finished state.** "Order is being processed." You know this from every online shop.

---

## An order

| Step | Forward | Making it good again |
| --- | --- | --- |
| 1 | Create the order as "in progress" | Mark it as "cancelled" |
| 2 | Reserve stock | Release the reservation |
| 3 | Charge the card | Refund |
| 4 | Order the parcel | (comes last, needs none) |

![If step 3 fails, steps 2 and 1 are made good again, in reverse order](sd-saga-back.svg)

**The order is a decision.** What is easy to undo goes first. What cannot be undone goes last: sending a parcel, an email. There is one step from which there is no way back, and after it you only go **forward**, as many attempts as it takes.

A trick for payment: first only **reserve** the amount on the card, and charge when everything is certain. Releasing a reservation is cheaper and quicker than a refund.

---

## In code

```python
class Failed(Exception):
    pass


class Saga:
    """Runs the steps. If one fails, it undoes the finished ones in reverse order."""

    def __init__(self, steps):
        self.steps = steps                        # (name, do, undo)

    def run(self, order, log):                    # the log would be a table in a real system
        for name, do, undo in self.steps:
            if (name, "done") in log:
                continue                          # after a restart: already finished
            try:
                do(order)
                log.append((name, "done"))
            except Failed as e:
                log.append((name, f"failed: {e}"))
                self.undo(order, log)
                return "cancelled"
        return "completed"

    def undo(self, order, log):
        for name, _, undo in reversed(self.steps):
            if (name, "done") in log and (name, "undone") not in log:
                for attempt in range(1, 6):       # undoing must succeed in the end
                    try:
                        undo(order)
                        break
                    except Failed:
                        pass                      # real code waits longer each time, then calls a human
                log.append((name, "undone"))


stock, money, hiccup = {"mug": 5}, {"shop": 0}, iter([True, False])


def reserve(o): stock["mug"] -= o["n"]
def release(o):
    if next(hiccup, False):
        raise Failed("timeout")                   # the first attempt goes wrong
    stock["mug"] += o["n"]
def charge(o):
    if o["card"] == "empty":
        raise Failed("card declined")
    money["shop"] += o["n"] * 280
def refund(o): money["shop"] -= o["n"] * 280


saga = Saga([("reserve stock", reserve, release), ("charge card", charge, refund)])

for card in ("good", "empty"):
    log = []
    print(card, "->", saga.run({"n": 2, "card": card}, log), "| stock:", stock["mug"], "| money:", money["shop"])
    print("   ", log)
```

```txt
good -> completed | stock: 3 | money: 560
    [('reserve stock', 'done'), ('charge card', 'done')]
empty -> cancelled | stock: 3 | money: 560
    [('reserve stock', 'done'), ('charge card', 'failed: card declined'), ('reserve stock', 'undone')]
```

With the second customer, the stock went down to 1 and back to 3, although releasing failed the first time.

---

## Who leads?

### An orchestra: one conductor

A service knows all steps and calls them one after another. (*Orchestration.*)

- **Good:** the process stands in **one** place. You can see where an order is stuck
- **Bad:** one more service, and it must not fail. (Its state is therefore in a database, or a tool such as Temporal or AWS Step Functions takes care of it.)

### A dance: everyone listens to the others

No leader. "Order created" is heard by the stock, which calls "reserved". The payment service hears that, and so on. (*Choreography.*)

![Flow diagram: Order, Stock, Payment, Shipping](diagram:flow-0190d8f92437.svg)

- **Good:** nobody is in charge, and new listeners are easily added
- **Bad:** nobody can say how the whole works. With five services, finding an error is detective work

**Rule of thumb:** two or three steps: dance. More, or with money: conductor.

---

## What has to be right

1. **Doing it twice must do no harm.** Each call carries the order's number. "Refund for order 102" a second time: "already done". See [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery)
2. **Making good must succeed in the end.** Try again, and if it does not work for an hour, call a human
3. **Undoing something that never arrived.** The reservation was slow, was given up, and is cancelled. Then it arrives after all. So remember: "102 is cancelled, do not accept it any more"
4. **Write down every step,** before and after. Otherwise nobody knows after a crash where to continue

---

## The half-finished state

Others can see it, or even work with it. An example: the last mug is reserved for Asha, and Ravi sees "sold out". Then Asha's card is declined, and the mug is there again. Ravi has already gone.

What helps:

- **Say it:** "in progress", "reserved for 15 minutes"
- **Check again** before the step from which there is no way back
- **Careful order:** first take the money, then promise

And accept that sometimes an apology and a voucher are the right solution. Shops did it this way long before there were computers.

---

## When not

- All data lies in one database. Then use a normal transaction!
- The intermediate state must never be visible
- Undoing is not possible (medicine given, rocket launched)

---

## Common mistakes

- Sending the confirmation email first
- Only thinking about the good case. Write the third column of the table **first**
- Ending the saga when making good fails
- A chain of 12 steps. Usually the services are cut wrongly

---

## Deep dive (interview Q&A)

<toggle>
The payment gets no answer. Charged or not?

Unknown, and that is the most important case. Do not simply repeat and do not simply cancel. Ask: "what about payment 102?" Or repeat with the **same** number, so that the payment company recognises it. Only when the result is certain does the saga continue.
</toggle>

<toggle>
What is the difference to two-phase commit?

There, all wait for each other with locks, and nobody sees anything until the end. Quick to think about, but it blocks. A saga completes each step at once. No waiting, but intermediate states are visible, and you must write the undoing yourself.
</toggle>

<toggle>
How do you test a saga?

Let it fail after **every** single step, and let it crash between "done" and "noted". Then check whether money and stock are right at the end. With four steps that is about a dozen cases, and all of them happen in real life.
</toggle>

---

## Interview cheatsheet

- Small finished steps, and for each one a way of making good
- Easy to undo first, impossible to undo last
- Conductor or dance: say which and why
- Twice does no harm, making good must succeed, write everything down
- Name the visible intermediate state
- One database? Then no saga
