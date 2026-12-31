---
title: "Object-Oriented Programming Basics"
slug: "object-oriented-programming-basics"
section: "Programming & Algorithms"
group: "Programming Foundations"
order: 2002
icon: "🧸"
cover: "https://images.unsplash.com/photo-1582571352032-448f7928eca3"
coverPosition: "50%"
---

<callout icon="🧩" color="purple_bg">
<b>An object is data together with the functions that belong to it. A class is the construction plan for it.</b>

- <b>Encapsulation:</b> nobody touches the inside, everybody uses the buttons
- <b>Polymorphism:</b> the same button, different behaviour. The most useful of the four ideas
- <b>Inheritance</b> is overrated. Usually it is better to <b>put things together</b> than to inherit
</callout>


<table-of-contents />

---

## In plain words

Think of a coffee machine.

- It has a <b>state</b>: how much water, how many beans.
- It has <b>buttons</b>: espresso, cappuccino, clean.
- What happens <b>inside</b> is none of your business. You do not reach in and turn the pump by hand.

The drawing in the factory is the <b>class</b>. Your machine in the kitchen is an <b>object</b>. The factory builds thousands from one drawing, and each has its own water level.

If a new model comes out with completely different technology inside, you can use it at once, because the buttons are the same. That is the actual point.

Where the comparison stops: a real machine breaks if you force it. In Python nothing stops you from reaching inside. There is only an agreement that you do not do it.

---

## Class and object

![One plan, two objects with their own state](cs-class-and-objects.svg)

```py
class Account:
    fee = 1                                   # belongs to the class: the same for all

    def __init__(self, owner, balance=0):     # called when an object is created
        self.owner = owner                    # belongs to this one object
        self._balance = balance               # underscore: "please do not touch from outside"

    def withdraw(self, amount):
        if amount <= 0: raise ValueError("amount must be positive")
        if amount + self.fee > self._balance: raise ValueError("not enough money")
        self._balance -= amount + self.fee

    @property
    def balance(self): return self._balance   # can be read like a field, but not written

    def __repr__(self): return f"Account({self.owner!r}, {self._balance})"

a, b = Account("Asha", 100), Account("Ben", 20)
a.withdraw(30); print(a, b)
try: b.withdraw(50)
except ValueError as e: print("Ben:", e)
try: a.balance = 1_000_000
except AttributeError as e: print("cheating:", e)
```

Output:

```text
Account('Asha', 69) Account('Ben', 20)
Ben: not enough money
cheating: property 'balance' of 'Account' object has no setter
```

`self` is the object itself: `a.withdraw(30)` means `Account.withdraw(a, 30)`. In Java and JavaScript it is called `this`.

---

## The four ideas

### 1. Encapsulation: a rule that always holds

"The balance never becomes negative" is such a rule, an <b>invariant</b>. As only `withdraw` changes the balance, there is <b>exactly one place</b> that has to keep watch. If ten places could change the balance, all ten would have to remember it.

### 2. Abstraction: say what, hide how

Whoever uses `account.withdraw(30)` does not need to know whether there is a database behind it.

### 3. Polymorphism: same call, different behaviour

```py
from abc import ABC, abstractmethod
class Notifier(ABC):                                  # interface: what must everybody be able to do?
    @abstractmethod
    def send(self, to, text): ...

class Email(Notifier):
    def send(self, to, text): return f"e-mail to {to}: {text}"
class Sms(Notifier):
    def send(self, to, text): return f"SMS to {to}: {text[:10]}..."
class Nothing(Notifier):                              # for tests
    def send(self, to, text): return "(nothing sent)"

def order_shipped(customer, notifier): return notifier.send(customer, "Your parcel is on its way")
for n in (Email(), Sms(), Nothing()): print(order_shipped("Asha", n))

class Fax(Notifier): pass
try: Fax()
except TypeError as e: print("Fax:", str(e).split(" without")[0])
```

Output:

```text
e-mail to Asha: Your parcel is on its way
SMS to Asha: Your parce...
(nothing sent)
Fax: Can't instantiate abstract class Fax
```

`order_shipped` does not know which channel it is using, and does not have to be changed when WhatsApp is added. Without polymorphism there would be a long chain of `if channel == ...` in it, and the same again in five other places.

Python does not even need the common parent class. It is enough that `send` exists: "if it walks like a duck and quacks like a duck, it is a duck" (<b>duck typing</b>).

### 4. Inheritance: an "is a" relationship

```py
class Animal:
    def __init__(self, name): self.name = name
    def speak(self): return "..."
    def introduce(self): return f"{self.name} says {self.speak()}"
class Dog(Animal):
    def speak(self): return "woof"                    # overrides
class Puppy(Dog):
    def speak(self): return super().speak() + "!"     # builds on the parent
print(Animal("Something").introduce(), "|", Dog("Rex").introduce(), "|", Puppy("Bo").introduce())
print([c.__name__ for c in Puppy.__mro__])            # in this order the method is looked for
```

Output:

```text
Something says ... | Rex says woof | Bo says woof!
['Puppy', 'Dog', 'Animal', 'object']
```

---

## Put together instead of inheriting

Inheritance is tempting and causes trouble. An example with ducks:

```py
class Duck:
    def fly(self): return "flies"
class RubberDuck(Duck):                       # inherits flying too!
    pass
print("inherited: rubber duck", RubberDuck().fly())

# Put together: behaviour is a component that you plug in
class Bird:
    def __init__(self, name, flying, sound): self.name, self.flying, self.sound = name, flying, sound
    def show(self): return f"{self.name}: {self.flying()}, {self.sound()}"
wings, stays_down = (lambda: "flies"), (lambda: "stays on the ground")
print(Bird("Mallard", wings, lambda: "quack").show(), "|", Bird("Rubber duck", stays_down, lambda: "squeak").show())
```

Output:

```text
inherited: rubber duck flies
Mallard: flies, quack | Rubber duck: stays on the ground, squeak
```

| | Inheritance | Composition |
|---|---|---|
| Relationship | <b>Is a</b> | <b>Has a</b> |
| Fixed | When writing | Can be exchanged while running |
| Connection | Tight: a change to the parent hits all the children | Loose |
| For five kinds × four kinds of behaviour | 20 classes | 5 + 4 parts |

Rule of thumb: inherit only if the child can <b>truly stand in for</b> the parent everywhere. A square that inherits from a rectangle fails here: set the width, and the height changes too. This rule has a name, the Liskov substitution principle, and is one of five: [SOLID Principles](/wiki/system-design/solid-principles).

---

## Between objects

| Relationship | Meaning | Example |
|---|---|---|
| <b>Association</b> | Know each other | Teacher and pupil |
| <b>Aggregation</b> | Has, but both live on alone | Team and player |
| <b>Composition</b> | Part cannot exist without the whole | Order and order line |
| <b>Inheritance</b> | Is a | Dog and animal |

---

## Not everything has to be a class

```py
from dataclasses import dataclass
@dataclass(frozen=True)                       # only data: the rest is written for you
class Point:
    x: float; y: float
    def distance(self, o): return ((self.x - o.x) ** 2 + (self.y - o.y) ** 2) ** .5
p = Point(0, 0); print(p, p == Point(0, 0), p.distance(Point(3, 4)), len({p, Point(0, 0)}))
```

Output:

```text
Point(x=0, y=0) True 5.0 1
```

- Only <b>data</b>? A data class (Python), record (Java), interface (TypeScript).
- Only <b>one function</b> and no state? Then write a function.
- <b>State plus rules</b>? Then a class is right.

Another way of thinking is <b>functional programming</b>: data are not changed, functions turn old data into new. Most languages today mix the two.

---

## Common mistakes

- <b>God object:</b> a class that knows and can do everything. Split it up by reasons for change.
- <b>Getters and setters for everything.</b> Then nothing is encapsulated. `account.withdraw(30)` instead of `account.set_balance(account.get_balance() - 30)`.
- <b>Deep trees of inheritance.</b> More than two levels are hard to follow.
- <b>Inheriting to save typing.</b>
- <b>A list as a class attribute.</b> All the objects share it:

```py
class Team:
    members = []
    def add(self, n): self.members.append(n)
a, b = Team(), Team(); a.add("Asha"); print("team b, untouched:", b.members)
```

Output:

```text
team b, untouched: ['Asha']
```

---

## Deep dive (interview Q&A)

<toggle>
What are the four pillars of OOP?

Encapsulation, abstraction, inheritance, polymorphism.
</toggle>

<toggle>
What is the difference between a class and an object?

The class is the plan, the object a concrete instance with its own state.
</toggle>

<toggle>
What is the difference between overriding and overloading?

Overriding: a child class replaces a method of its parent. Overloading: several methods with the same name and different parameters, as in Java. Python has no overloading in this sense.
</toggle>

<toggle>
What is the difference between an abstract class and an interface?

An interface only says which methods exist. An abstract class can also bring along finished code and state. A class can usually implement several interfaces but inherit from only one class (Java, C#).
</toggle>

<toggle>
Why composition over inheritance?

Looser coupling, behaviour can be combined and exchanged at run time, and there is no explosion in the number of classes.
</toggle>

<toggle>
What is dependency injection?

An object is given what it needs from outside, instead of creating it itself. So it can be replaced in a test.
</toggle>

---

## Interview cheatsheet

- Class = plan, object = instance.
- One place guards the invariant.
- Same call, different behaviour.
- Is a → inherit. Has a → put together.
- Data only: dataclass.

## Where this leads

- [SOLID Principles](/wiki/system-design/solid-principles): five rules for good classes
- [Design Patterns for LLD Interviews](/wiki/system-design/design-patterns-for-lld-interviews): tried and tested ways of putting them together
- [Low-Level Design: How to Approach the Round](/wiki/system-design/low-level-design-how-to-approach-the-round): designing classes in an interview
- [Testing Basics](/wiki/computer-science/testing-basics): why passing things in makes testing easy

Sources: [Python tutorial on classes](https://docs.python.org/3/tutorial/classes.html). The programs were run in Python 3.13.
