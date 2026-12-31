---
title: "Design Patterns for LLD Interviews"
slug: "design-patterns-for-lld-interviews"
section: "Domain Knowledge"
group: "Low-Level Design"
order: 3035
icon: "🧰"
cover: "https://images.unsplash.com/photo-1618519764620-7403abdbdfe9"
coverPosition: "50%"
---

<callout icon="🧩" color="blue_bg">
**"Do a tadka", and every cook knows what is meant. Design patterns are such words for programmers.**

- About eight of them cover almost every interview
- First the problem, then the name
- One or two with a good reason beat five for decoration
</callout>

<table-of-contents />

---

## In plain words

In a kitchen, nobody says: "First fry the onions until brown, then add the spices, then ..." They say **"Do a tadka"**, and everybody knows what is meant.

Design patterns are such words for programmers. They are **not** inventions you have to use. They are names for solutions that many people have found independently, because the same problems keep coming back. The advantage: with one word, the other person has the entire picture in front of him.

About eight are enough for almost every interview. And the right order is always: **first the problem, then the name.** Not "I am using the Strategy pattern", but "the price rule will change, so I put it into its own class. That is a Strategy."

---

## Which one do I need?

| You hear | It is about | Pattern |
| --- | --- | --- |
| "There are different ways to calculate" | Exchanging the method | **Strategy** |
| "It depends on which state it is in" | Behaving differently | **State** |
| "Everybody should be told when ..." | Informing | **Observer** |
| "Create the right one, depending on ..." | Choosing when creating | **Factory** |
| "With extras, in any combination" | Wrapping | **Decorator** |
| "Undo", "do it later" | An action as a thing | **Command** |
| "Try one after the other" | Passing on | **Chain of responsibility** |
| "Their format does not fit ours" | Translating | **Adapter** |
| "Many optional settings" | Assembling step by step | **Builder** |
| "There may be only one" | Usually a bad idea | **Singleton** |

![Four questions are enough to find the right one](sd-pat-map.svg)

---

## Strategy: exchange the method

A navigation app: fastest route, cheapest route, most beautiful route. The app stays the same, only the **rule for choosing** is exchanged.

```python
routes = [{"name": "motorway", "minutes": 50, "toll": 180}, {"name": "country road", "minutes": 85, "toll": 0}]


def fastest(rs):
    return min(rs, key=lambda r: r["minutes"])


def cheapest(rs):
    return min(rs, key=lambda r: r["toll"])


class Trip:
    def __init__(self, choose):
        self.choose = choose                      # the rule is handed over

    def plan(self):
        return self.choose(routes)["name"]


print(Trip(fastest).plan(), "|", Trip(cheapest).plan())
```

```txt
motorway | country road
```

In Java you would write an interface with two classes for this. In Python a function is enough. **Say that**, it shows that you understand the thing and not only the drawing.

**Found in:** parking fees, splitting costs, choosing a driver.

---

## State: it depends on where you are

An order that has been sent can no longer be cancelled. One that has only been created can. Instead of asking with `if` everywhere, write the **allowed steps** into a table:

```python
class Order:
    STEPS = {
        "created": {"pay": "paid", "cancel": "cancelled"},
        "paid":    {"send": "on the way", "cancel": "money back"},
        "on the way": {"arrive": "delivered"},
    }

    def __init__(self):
        self.state = "created"

    def do(self, action):
        steps = self.STEPS.get(self.state, {})
        if action not in steps:
            raise ValueError(f"'{action}' is not possible when '{self.state}'")
        self.state = steps[action]
        return self.state


o = Order()
print(o.do("pay"), "->", o.do("send"))
try:
    o.do("cancel")
except ValueError as e:
    print(e)
```

```txt
paid -> on the way
'cancel' is not possible when 'on the way'
```

If the states only differ in what is allowed, the table is enough. If each state **does something of its own** (a music player that reacts completely differently in "locked"), each gets its own class.

**Strategy or State?** They look the same. The difference: a strategy is chosen from outside and stays. A state changes **by itself**.

---

## Observer: tell whoever is interested

You subscribe to a newspaper. The newspaper does not know why you read it, and does not have to be changed when a new reader comes along.

```python
class Auction:
    def __init__(self):
        self.highest, self._readers = 0, []

    def subscribe(self, reader):
        self._readers.append(reader)

    def bid(self, who, amount):
        if amount <= self.highest:
            raise ValueError("too low")
        self.highest = amount
        for reader in list(self._readers):        # copy: somebody may cancel in the meantime
            reader(who, amount)


a, log = Auction(), []
a.subscribe(lambda who, amount: print(f"display: {amount} by {who}"))
a.subscribe(lambda who, amount: log.append(amount))
a.bid("Asha", 500)
a.bid("Ravi", 650)
print("log:", log)
```

```txt
display: 500 by Asha
display: 650 by Ravi
log: [500, 650]
```

**Trap:** what if a reader crashes? Then the following ones hear nothing. In real systems, a queue is put in between. Then it is called *publish and subscribe*: [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging).

---

## Factory: one place that chooses

"Send the message by e-mail, SMS or push, depending on the setting." If each place in the code has its own `if` for it, one gets forgotten with the fourth way. So **one** place:

```python
class Email:
    def send(self, to, text):
        return f"e-mail to {to}: {text}"


class Sms:
    def send(self, to, text):
        return f"SMS to {to}: {text[:20]}"


WAYS = {"email": Email, "sms": Sms}               # a new way: one line


def messenger(way):
    if way not in WAYS:
        raise ValueError(f"unknown way: {way}")
    return WAYS[way]()


print(messenger("sms").send("Asha", "Your parcel arrives today between 4 and 6"))
```

```txt
SMS to Asha: Your parcel arrives 
```

---

## Decorator: wrap something around it

A coffee. With milk. With milk and sugar. With milk, sugar and cinnamon. A class for each combination? With four extras that would already be 16.

Instead you **wrap**: every layer looks like coffee from outside, and passes on to the one inside.

![Each layer has the same shape, so they can be put on in any order](sd-pat-wrap.svg)

```python
import time


class Slow:
    def get(self, key):
        time.sleep(0.01)
        return f"value of {key}"


class Remembering:                                # looks the same from outside
    def __init__(self, inner):
        self.inner, self.known = inner, {}

    def get(self, key):
        if key not in self.known:
            self.known[key] = self.inner.get(key)
        return self.known[key]


class Counting:
    def __init__(self, inner):
        self.inner, self.calls = inner, 0

    def get(self, key):
        self.calls += 1
        return self.inner.get(key)


inside = Counting(Slow())
outside = Counting(Remembering(inside))
for _ in range(5):
    outside.get("a")
print("asked outside:", outside.calls, "| arrived inside:", inside.calls)
```

```txt
asked outside: 5 | arrived inside: 1
```

Remembering and counting know nothing of each other. You can leave them out, swap them or put on a third.

---

## Command: an action you can hold in your hand

If an action is a **thing** and not only a call, you can store it, send it, repeat it. And above all: **undo it.**

```python
class Insert:
    def __init__(self, at, text):
        self.at, self.text = at, text

    def do(self, doc):
        return doc[:self.at] + self.text + doc[self.at:]

    def undo(self, doc):
        return doc[:self.at] + doc[self.at + len(self.text):]


class Editor:
    def __init__(self):
        self.doc, self._done, self._undone = "", [], []

    def run(self, command):
        self.doc = command.do(self.doc)
        self._done.append(command)
        self._undone.clear()                      # after something new there is no "redo" any more

    def undo(self):
        if self._done:
            c = self._done.pop()
            self.doc = c.undo(self.doc)
            self._undone.append(c)

    def redo(self):
        if self._undone:
            c = self._undone.pop()
            self.doc = c.do(self.doc)
            self._done.append(c)


e = Editor()
e.run(Insert(0, "Hello")); e.run(Insert(5, " world"))
e.undo(); print(repr(e.doc)); e.redo(); print(repr(e.doc))
```

```txt
'Hello'
'Hello world'
```

On a large scale, this becomes a list of all events from which the state arises: [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud).

---

## Chain of responsibility: passing on

You ring customer service. The first person can help or passes you on. The second as well. Nobody needs to know the entire chain.

```python
def logged_in(request, go_on):
    return go_on(request) if request.get("user") else "401 please log in"


def not_too_often(request, go_on):
    return go_on(request) if request["count"] <= 100 else "429 too many"


def handle(request):
    return f"200 hello {request['user']}"


def chain(*links):
    def start(request, i=0):
        return links[i](request, lambda r: start(r, i + 1)) if i < len(links) - 1 else links[i](request)
    return start


app = chain(logged_in, not_too_often, handle)
print(app({"count": 1}), "|", app({"user": "Asha", "count": 500}), "|", app({"user": "Asha", "count": 3}))
```

```txt
401 please log in | 429 too many | 200 hello Asha
```

This is exactly how the *middleware* of web frameworks works.

---

## The last three, briefly

**Adapter:** the travel plug. Provider A wants `amount_in_cents`, provider B `{"value": "5.00"}`. You write a small class for each that makes it look like **your** `charge(amount)`. The rest of the code never sees their formats.

**Builder:** for things with many optional settings, assembled step by step: `Request().to(url).timeout(5).header(...)`. Common in Java. In Python, parameters with names usually do the job.

**Singleton:** "of this there may only be one." In truth it is a global variable in a suit: everybody can reach it, nobody sees who changes it, and tests influence each other. Better create it once at the start and hand it over. If you are asked to write one: protect the creation with a lock, and mention the disadvantages.

---

## The same patterns on a large scale

| In the code | In the system |
| --- | --- |
| Observer | Publish and subscribe with Kafka |
| Chain | Gateway: log in, limit, forward |
| Decorator | Cache in front of a service |
| Adapter | Layer in front of an old system |
| Command | Order in a queue |
| Factory | Service that starts the right machine |

---

## Common mistakes

- **First the pattern, then a problem looking for it**
- **Three patterns** for a task with two classes
- **Factory for something of which there is only one kind**
- **Reciting names** without being able to say what would be bad without it

---

## Interview cheatsheet

- Strategy, State, Observer, Factory, Decorator: these five first
- Reason first, then the name
- In Python a function is often enough as a strategy
- State: a table of the allowed steps
- Wrap instead of inheriting, with extras in any combination
- One or two with a reason beat five without
