---
title: "Programming Foundations: Values, Functions and Errors"
slug: "programming-foundations-values-functions-and-errors"
section: "Programming & Algorithms"
group: "Programming Foundations"
order: 2001
icon: "🧱"
cover: "https://images.unsplash.com/photo-1535572290543-960a8046f5af"
coverPosition: "50%"
---

<callout icon="🧱" color="blue_bg">
<b>Nearly every program is made of five things: values, names for them, decisions, repetition, and functions. Everything else is a combination of these.</b>

- A <b>variable</b> is not a box but a <b>label</b> stuck onto a value. That explains half of all beginners' bugs
- A <b>function</b> takes something, gives something back, and ideally changes nothing else
- An <b>error</b> is a message to you. Read the last line first
</callout>


<table-of-contents />

---

## In plain words

A program is a recipe for a cook who is very fast, very reliable, and has not the slightest common sense.

- The ingredients are <b>values</b>: 200 grams, "flour".
- You write names on the bowls: "dough". These are the <b>variables</b>.
- "<b>If</b> it is too sticky, add flour" is a <b>decision</b>.
- "Stir <b>until</b> it is smooth" is a <b>loop</b>.
- "Make a béchamel sauce (see page 12)" is a <b>function</b>: a recipe within the recipe that you write once and use often.

If the recipe says "add salt" and does not say how much, a human cook would take a pinch. This one stops and shouts. That is an <b>error</b>.

Where the comparison stops: a cook tastes and notices when something is wrong. A program with a mistake in its reasoning serves the ruined dish with a friendly smile.

---

## Values and types

| Type | Example | Good for |
|---|---|---|
| <b>Whole number</b> (int) | `42` | Counting |
| <b>Decimal number</b> (float) | `3.14` | Measuring. Not for money: [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes) |
| <b>Text</b> (string) | `"tea"` | Names, messages |
| <b>True or false</b> (bool) | `True` | Decisions |
| <b>Nothing</b> | `None`, `null` | "Not known" or "not there" |
| <b>List</b> (array) | `[1, 2, 3]` | Things in order |
| <b>Dictionary</b> (map, object) | `{"name": "Asha"}` | Things with labels |
| <b>Set</b> | `{1, 2, 3}` | "Is it in there?", without duplicates |

```py
print(7 / 2, 7 // 2, 7 % 2)                        # divide, divide without the rest, the rest
print("3" + "4", 3 + 4, int("3") + 4)              # text is joined, numbers are added
print(type("3").__name__, type(3).__name__, bool(""), bool("0"))
try: "3" + 4
except TypeError as e: print("TypeError:", e)
```

Output:

```text
3.5 3 1
34 7 7
str int False True
TypeError: can only concatenate str (not "int") to str
```

- <b>Strict or loose:</b> Python refuses to add text and a number. JavaScript turns `"3" + 4` into `"34"` without a word.
- <b>Checked early or late:</b> in Java, Go or TypeScript you write down the types and mistakes are found <b>before</b> the start. In Python and JavaScript only when the line is reached. Python lets you add hints (`def f(x: int) -> str`) that tools such as mypy check.

---

## Variables are labels

![Two labels on the same list](cs-names-and-values.svg)

```py
a = [1, 2, 3]
b = a                        # not a copy! A second label on the same list
b.append(4)
print("a:", a, "| the same object:", a is b)

c = a.copy()                 # a real copy
c.append(5)
print("a:", a, "| c:", c)

x = 10; y = x; y = y + 1     # numbers cannot be changed. y now sticks to a different value
print("x:", x, "y:", y)
```

Output:

```text
a: [1, 2, 3, 4] | the same object: True
a: [1, 2, 3, 4] | c: [1, 2, 3, 4, 5]
x: 10 y: 11
```

The difference is called <b>mutable</b> (can be changed: list, dictionary, set) and <b>immutable</b> (cannot be changed: number, text, tuple). When you "change" a text you always get a new one.

This is how it catches everyone once:

```py
def add(item, basket=[]):              # the list is created ONCE, when the function is defined
    basket.append(item); return basket
print(add("tea"), add("cake"))

def add(item, basket=None):            # right
    basket = [] if basket is None else basket
    basket.append(item); return basket
print(add("tea"), add("cake"))
```

Output:

```text
['tea', 'cake'] ['tea', 'cake']
['tea'] ['cake']
```

A <b>shallow copy</b> only copies the outer shell. A list in a list remains shared. For everything: `copy.deepcopy`.

---

## Decisions and loops

```py
def fare(age, member=False):
    if age < 6: return 0                         # deal with special cases first and leave
    if age < 18 or member: return 5
    return 8
print([fare(a) for a in (4, 12, 40)], fare(40, member=True))

for i, name in enumerate(["Asha", "Ben", "Chen"], start=1):   # you know how often: for
    if name == "Ben": continue                                # skip this one
    print(i, name)

n, steps = 27, 0
while n != 1:                                                 # you do not know how often: while
    n = n // 2 if n % 2 == 0 else 3 * n + 1
    steps += 1
print("27 reaches 1 after", steps, "steps")
```

Output:

```text
[0, 5, 8] 5
1 Asha
3 Chen
27 reaches 1 after 111 steps
```

- <b>Leaving early</b> instead of nesting deeper and deeper. Beyond three levels nobody can follow.
- `and` and `or` stop as soon as the answer is clear. `if user and user.name` is therefore safe even if there is no user.
- <b>Off by one:</b> `range(1, 5)` goes to 4. Lists begin at 0. The last element is `n − 1`.

---

## Functions

```py
def total(prices, *, discount=0.0):
    """Sum of the prices minus a discount between 0 and 1."""
    if not 0 <= discount <= 1:
        raise ValueError(f"discount must be between 0 and 1, not {discount}")
    return round(sum(prices) * (1 - discount), 2)

print(total([3, 4.5]), total([3, 4.5], discount=0.1))
try: total([3], discount=10)
except ValueError as e: print("ValueError:", e)
```

Output:

```text
7.5 6.75
ValueError: discount must be between 0 and 1, not 10
```

A good function:

- does <b>one</b> thing, and its name says which
- gets what it needs as <b>parameters</b> and returns the result
- does not secretly change anything outside. Then it is called <b>pure</b>: same input, same output. Nothing is easier to test: [Testing Basics](/wiki/computer-science/testing-basics)

<b>Where does a name apply?</b> (scope) What is created inside a function lives only there. This is good: two functions may both use `i` without getting in each other's way.

### Functions are values too

You can put them in a variable, pass them on, and return them:

```py
people = [("Asha", 31), ("Ben", 25), ("Chen", 40)]
print(sorted(people, key=lambda p: p[1]))                 # lambda: a small function without a name

def multiplier(factor):
    def f(x): return x * factor                            # remembers factor, even afterwards
    return f
double, triple = multiplier(2), multiplier(3)
print(double(10), triple(10))
```

Output:

```text
[('Ben', 25), ('Asha', 31), ('Chen', 40)]
20 30
```

A function that remembers its surroundings is called a <b>closure</b>. You will meet it everywhere in JavaScript: [JavaScript: Callbacks, Promises and async/await](/wiki/computer-science/javascript-callbacks-promises-and-async-await).

---

## When something goes wrong

Three kinds of mistake:

| Kind | Example | Who finds it |
|---|---|---|
| <b>Syntax</b> | A bracket is missing | The computer, before the start |
| <b>Runtime</b> | Dividing by zero, file missing | The computer, when it gets there |
| <b>Logic</b> | `+` instead of `-` | Only you. Or a test |

```py
import json
def load(text):
    try:
        data = json.loads(text)
        return data["port"]
    except json.JSONDecodeError as e:      # only what you expect and can handle
        return f"not valid JSON (character {e.pos})"
    except KeyError as e:
        return f"{e} is missing"
    finally:
        pass                               # always runs, for example to close something

for t in ('{"port": 80}', '{"port": 80', '{"host": "x"}'): print(load(t))
```

Output:

```text
80
not valid JSON (character 11)
'port' is missing
```

- <b>Never</b> write `except: pass`. The error is gone, the cause is not.
- Catch only what you can do something about. Let the rest through.
- <b>Report early:</b> check at the entrance, not ten functions later.

### Reading an error message

```bash
cat > /tmp/shop.py <<'END'
def price(item): return {"tea": 3}[item]
def total(items): return sum(price(i) for i in items)
print(total(["tea", "cake"]))
END
python3 /tmp/shop.py 2>&1 | grep -v "\^\^" | sed 's/, in <genexpr>//'
```

Output:

```text
Traceback (most recent call last):
  File "/tmp/shop.py", line 3, in <module>
    print(total(["tea", "cake"]))
  File "/tmp/shop.py", line 2, in total
    def total(items): return sum(price(i) for i in items)
  File "/tmp/shop.py", line 2
    def total(items): return sum(price(i) for i in items)
  File "/tmp/shop.py", line 1, in price
    def price(item): return {"tea": 3}[item]
KeyError: 'cake'
```

Read from the <b>bottom</b>: <b>what</b> happened (`KeyError: 'cake'`). Above it: <b>where</b>. Further up: <b>how</b> it got there.

---

## Order in larger programs

- <b>Module:</b> one file with things that belong together. `import` fetches it.
- <b>Package:</b> a folder of modules, or somebody else's code from a registry (PyPI, npm).
- <b>Virtual environment:</b> each project has its own packages in its own versions. Otherwise project A breaks project B.
- <b>Names:</b> `days_until_expiry` instead of `d`. You read code ten times more often than you write it.
- <b>Comments</b> say <b>why</b>, not what. What it does can be seen from the code.

---

## Common mistakes

- <b>`=` and `==` confused.</b> Assign and compare.
- <b>Changing a list while you are walking through it.</b> Items are skipped. Build a new one.
- <b>Copying instead of writing a function.</b> The third copy is the sign.
- <b>Swallowing errors.</b>
- <b>Changing ten things and then running it for the first time.</b> Small steps.

```py
n = [2, 4, 6, 7, 8]
for x in n:
    if x % 2 == 0: n.remove(x)
print("should be [7], is:", n, "| right:", [x for x in [2, 4, 6, 7, 8] if x % 2])
```

Output:

```text
should be [7], is: [4, 7] | right: [7]
```

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between mutable and immutable?

Mutable values (list, dictionary) can be changed in place, and everybody who points to them sees it. Immutable ones (number, text, tuple) cannot, every operation creates a new value.
</toggle>

<toggle>
Is Python call by value or by reference?

Neither in the classical sense. The reference to the object is passed. If you change the object, the caller sees it. If you give the name a new value, they do not.
</toggle>

<toggle>
What is a pure function?

One whose result depends only on its inputs and which has no side effects.
</toggle>

<toggle>
What is a closure?

A function together with the variables from the surroundings in which it was created.
</toggle>

<toggle>
What is the difference between static and dynamic typing?

Static: types are checked before running. Dynamic: while running. Strong or weak is a different question: whether types are silently converted.
</toggle>

---

## Interview cheatsheet

- Name = label, not a box.
- No mutable default parameters.
- Leave early instead of nesting.
- Catch specific errors only.
- Traceback: from the bottom upwards.

## Where this leads

- [Object-Oriented Programming Basics](/wiki/computer-science/object-oriented-programming-basics): putting data and functions together
- [Big O: How Code Slows Down](/wiki/computer-science/big-o-how-code-slows-down): judging whether it is fast enough
- [Testing Basics](/wiki/computer-science/testing-basics): proving that it works
- [Low-Level Design: How to Approach the Round](/wiki/system-design/low-level-design-how-to-approach-the-round): designing larger programs in an interview

Sources: [Python tutorial](https://docs.python.org/3/tutorial/). The programs were run in Python 3.13.
