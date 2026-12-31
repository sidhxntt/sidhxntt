---
title: "SOLID Principles"
slug: "solid-principles"
section: "Domain Knowledge"
group: "Low-Level Design"
order: 3034
icon: "🧱"
cover: "#2f6bff"
coverPosition: "50%"
---

<callout icon="🧱" color="blue_bg">
**In a badly built house, the kitchen switch also turns on the water in the bathroom. SOLID is five habits against that.**

- The goal of all five: a small wish is a small change
- Learn the smell, not only the definition
- They are advice, not laws. It can be too much of a good thing
</callout>

<table-of-contents />

---

## In plain words

Imagine a house in which the light switch in the kitchen also turns on the water in the bathroom. It works! As long as nobody changes anything. But one day you replace the lamp, and your neighbour downstairs has water damage.

Bad code is like this house. Not broken, but **everything is connected with everything**. SOLID is a collection of five habits against it. The goal of all five is the same: **a small wish should be a small change.**

The five letters stand for unwieldy English terms. More important than the definition is recognising the **smell** in the code that each one removes.

| | Name | In plain words | The smell |
| --- | --- | --- | --- |
| **S** | Single responsibility | One class, one boss | A class called `Manager` |
| **O** | Open/closed | Add something new without touching the old | An `if/elif` that keeps growing |
| **L** | Liskov substitution | A child keeps the promises of its parents | "This method is not supported" |
| **I** | Interface segregation | Don't demand more than necessary | Empty methods you had to write |
| **D** | Dependency inversion | The business does not know the tool | `MySQL()` in the middle of the ordering code |

---

## S: one class, one boss

"One class should do only one thing" sounds good, but what is *one thing*? Better: **who can ask for a change?**

An `Invoice` class calculates the sum, stores itself and prints a PDF. Then three people come along: the tax office (calculate differently), the technician (new database), the designer (new layout). All three reach into the same file. The designer moves a line, and the tax is wrong.

![Three bosses for one class, or one boss each](sd-solid-s.svg)

```python
class Invoice:                                    # boss: accounting
    def __init__(self, lines):
        self.lines = lines                        # (price in paise, quantity)

    def total(self):
        return sum(price * quantity for price, quantity in self.lines)


class InvoiceStore:                               # boss: the technician
    def __init__(self):
        self._rows = []

    def save(self, invoice):
        self._rows.append(invoice)


class InvoicePrinter:                             # boss: the designer
    def as_text(self, invoice):
        return f"Total: {invoice.total() / 100:.2f} rupees"


print(InvoicePrinter().as_text(Invoice([(19_900, 2), (4_950, 1)])))
```

```txt
Total: 447.50 rupees
```

---

## O: new without touching the old

Every time a new discount comes along, somebody opens this function:

```python
def discount(kind, amount):
    if kind == "festive":
        return amount * 20 // 100
    elif kind == "student":
        return amount * 10 // 100
    # elif ... and so on, every month
```

Each change touches code that already worked, and may break it.

Think of a **multi-socket strip**. If you buy a new lamp, you don't open the wall. You plug it in. For this, only the shape of the plug has to be right:

```python
class PercentOff:
    def __init__(self, percent):
        self.percent = percent

    def off(self, amount):
        return amount * self.percent // 100


class FixedOff:
    def __init__(self, paise):
        self.paise = paise

    def off(self, amount):
        return min(self.paise, amount)              # never more than it costs


def to_pay(amount, discounts):                      # never has to be changed again
    return amount - max((d.off(amount) for d in discounts), default=0)


print(to_pay(50_000, [PercentOff(20), FixedOff(15_000)]))


class BuyTwoGetOne:                                 # new wish: only something new, nothing changed
    def __init__(self, price):
        self.price = price

    def off(self, amount):
        return amount // self.price // 3 * self.price


print(to_pay(60_000, [PercentOff(20), BuyTwoGetOne(10_000)]))
```

```txt
35000
40000
```

The plug is called `off(amount)`. Whoever has it fits.

---

## L: a child keeps the promises of its parents

If somebody orders "a vehicle", he may get a car or a lorry. But if you give him a toy car, he will be surprised when getting in. **Wherever the parent works, every child must work as well.**

The classic trap: a square is a rectangle. Every child learns that at school. So let `Square` inherit from `Rectangle`?

```python
class Rectangle:
    def __init__(self, w, h):
        self.w, self.h = w, h

    def set_width(self, w):
        self.w = w

    def area(self):
        return self.w * self.h


class Square(Rectangle):
    def __init__(self, side):
        super().__init__(side, side)

    def set_width(self, w):
        self.w = self.h = w                         # surprise: the height changes as well


def widen_to_10(shape):
    height = shape.h
    shape.set_width(10)
    return f"expected {10 * height}, got {shape.area()}"


print("rectangle:", widen_to_10(Rectangle(4, 5)))
print("square:   ", widen_to_10(Square(5)))
```

```txt
rectangle: expected 50, got 50
square:    expected 50, got 100
```

The function was written long before there were squares, and is correct. The square breaks it, because the rectangle silently promises: "Width and height have nothing to do with each other."

**Solution:** shapes that cannot be changed. Or both only share what they really have in common: `area()`.

In everyday life you recognise it by a method that says `raise NotImplementedError("not possible here")`. A penguin with `fly()`.

---

## I: don't demand more than necessary

A contract for "office machine" demands: print, scan, fax. Now you want to connect a simple printer. It has to write methods for scanning and faxing that do nothing or crash.

Better several small contracts. Each signs what it can do:

```python
from typing import Protocol


class CanPrint(Protocol):
    def print_page(self, text: str) -> None: ...


class CanScan(Protocol):
    def scan_page(self) -> str: ...


class SimplePrinter:                                # signs only one
    def print_page(self, text):
        print("printed:", text)


class OfficeMachine(SimplePrinter):                 # signs both
    def scan_page(self):
        return "a scanned page"


def copy(source: CanScan, target: CanPrint):        # demands exactly what it needs
    target.print_page(source.scan_page())


copy(OfficeMachine(), SimplePrinter())
```

```txt
printed: a scanned page
```

---

## D: the business does not know the tool

A chef writes in the recipe: "Season with salt." He does not write: "Drive to the shop in Station Road and buy the blue packet." If the shop closes, his recipe would be worthless.

It is the same with code. The order says **what** it needs: "Somebody who can send a message." **Who** that is, is decided from outside:

![The arrow turns round: the tool adapts to the business, not the other way round](sd-solid-d.svg)

```python
class Orders:
    def __init__(self, messenger):                  # is handed over, not created here
        self._messenger = messenger

    def ship(self, person):
        self._messenger.send(person, "Your parcel is on its way")


class Sms:
    def send(self, person, text):
        print(f"SMS to {person}: {text}")


class Notebook:                                     # for tests: only writes it down
    def __init__(self):
        self.sent = []

    def send(self, person, text):
        self.sent.append((person, text))


Orders(Sms()).ship("Asha")
test = Notebook()
Orders(test).ship("Ravi")
print("test:", test.sent)
```

```txt
SMS to Asha: Your parcel is on its way
test: [('Ravi', 'Your parcel is on its way')]
```

The most practical benefit is the last three lines: you can test ordering **without sending a real SMS**.

Two words that get mixed up: dependency *inversion* is the principle (the business states what it needs). Dependency *injection* is the technique (you hand it over from outside).

---

## When it is too much

<callout icon="⚠️" color="yellow_bg">
<b>You can overdo it.</b> An interface with a single implementation, and no second one in sight, is just an extra layer of wrapping paper. Whoever reads the code has to unpack twice.
</callout>

A good rule: the first time, write it simply. The second time, notice it. **The third time, tidy up.** Or earlier, if a test needs it.

---

## The same idea on a large scale

The five habits also apply to services, not only to classes:

| | For classes | For services |
| --- | --- | --- |
| S | One boss | One business task per service |
| O | New class instead of a change | API: only add fields |
| L | Keep promises | Version 2 can do everything version 1 promised |
| I | Small contracts | Own, narrow API for app and for partners |
| D | Know only what you need | Send out an event instead of calling five services |

See [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture).

---

## Deep dive (interview Q&A)

<toggle>
Which two matter most in the interview?

O and D. They answer the question that always comes: "And now add another way of paying."
</toggle>

<toggle>
How do you notice that something is wrong, without reciting the letters?

- You write `isinstance` or ask for a type: a method is probably missing
- For one wish you have to open five files: divided wrongly
- For a test you need a database: tool in the middle of the business
- You are afraid to touch a file: too many bosses
</toggle>

<toggle>
Does it still apply with functions instead of classes?

Yes. A function that receives another function as a parameter is O and D in one line. `sorted(people, key=by_age)`: sorting does not know age, and never has to be changed for it.
</toggle>

---

## Interview cheatsheet

- Don't recite the letters. Say: "Discounts change often, so each gets its own class"
- S: who asks for the change?
- O: plug it in, don't open the wall
- L: no penguin with `fly()`
- I: small contracts
- D: hand over from outside, then it can be tested
- Next: [Design Patterns for LLD Interviews](/wiki/system-design/design-patterns-for-lld-interviews)
