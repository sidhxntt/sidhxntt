---
title: "Testing Basics"
slug: "testing-basics"
section: "Programming & Algorithms"
group: "Programming Foundations"
order: 2004
icon: "🧪"
cover: "https://images.unsplash.com/photo-1582845512747-e42001c95638"
coverPosition: "50%"
---

<callout icon="🧪" color="orange_bg">
<b>A test is a small program that checks another one. Its greatest use is not today but in six months, when you change something and want to know what you broke.</b>

- <b>Many small</b> tests, some medium, few large
- Every test: <b>prepare, do, check</b>
- 100% coverage does <b>not</b> mean "no mistakes". It only means that every line has run once
</callout>


<table-of-contents />

---

## In plain words

You build a car.

- You test each <b>part</b> on the workbench: does the brake disc hold? That takes seconds, and if it breaks you know exactly what is at fault. A <b>unit test</b>.
- You put brake, pedal and pipe together and press. Do they work <b>with each other</b>? An <b>integration test</b>.
- You drive the finished car round the block. An <b>end-to-end test</b>. It tells you most about reality, but takes longest, and if it squeaks you have to search.

You need all three. But nobody would find out by driving round the block whether every single screw holds.

Where the comparison stops: a tested car wears out. Code does not change by itself. But <b>you</b> change it, and with it everything it depends on.

---

## A first test

```bash
mkdir -p /tmp/t1 && cd /tmp/t1 && cat > shop.py <<'END'
def total(prices, discount=0):
    if not 0 <= discount <= 1:
        raise ValueError("discount must be between 0 and 1")
    return round(sum(prices) * (1 - discount), 2)
END
cat > test_shop.py <<'END'
import pytest
from shop import total

def test_sum_without_discount():
    prices = [3, 4.5]                 # prepare
    result = total(prices)            # do
    assert result == 7.5              # check

def test_empty_basket_costs_nothing():
    assert total([]) == 0

@pytest.mark.parametrize("discount, expected", [(0, 10), (0.1, 9), (1, 0)])
def test_discount(discount, expected):
    assert total([10], discount) == expected

def test_nonsense_is_refused():
    with pytest.raises(ValueError):
        total([10], discount=10)
END
python3 -m pytest -q -p no:cacheprovider 2>&1 | sed 's/ in [0-9.]*s//'
```

Output:

```text
......                                                                   [100%]
6 passed
```

- pytest finds files called `test_*.py` and functions called `test_*` by itself.
- <b>Names say what should happen.</b> If `test_empty_basket_costs_nothing` turns red, you know what is wrong without opening the file.
- `parametrize`: one test, many cases.

And what does it look like when something is wrong? We break the function:

```bash
cd /tmp/t1 && sed -i 's/1 - discount/1 + discount/' shop.py && python3 -m pytest -q -p no:cacheprovider --tb=short 2>&1 | grep -E "^E  |^FAILED|passed|failed" | sed 's/ in [0-9.]*s//' ; rm -rf /tmp/t1
```

Output:

```text
E   assert 11.0 == 9
E    +  where 11.0 = total([10], 0.1)
E   assert 20 == 0
E    +  where 20 = total([10], 1)
FAILED test_shop.py::test_discount[0.1-9] - assert 11.0 == 9
FAILED test_shop.py::test_discount[1-0] - assert 20 == 0
2 failed, 4 passed
```

---

## The pyramid

![Many small, few large](cs-test-pyramid.svg)

| | Unit | Integration | End-to-end |
|---|---|---|---|
| Tests | One function | Several parts, for example with a real database | The whole application, like a user |
| Duration | Milliseconds | Seconds | Minutes |
| When it goes red | You know where | You know roughly | You have to search |
| Breaks without reason | Seldom | Sometimes | Often ("flaky") |
| Tools | pytest, Jest, JUnit | The same, with Testcontainers | Playwright, Cypress |

Some teams prefer more tests in the middle, because that is where most of the real mistakes happen. That is a matter of taste. What nobody recommends: only large ones.

---

## Which cases?

Not just the beautiful one. A list for your head:

- <b>Normal</b>
- <b>Empty:</b> empty list, empty text, 0, nothing
- <b>Edge:</b> exactly 18 years old, exactly 100 items, the last day of the month
- <b>Nonsense:</b> negative, letters instead of numbers
- <b>Strange:</b> É, 你好, a 10,000-character name, 29 February

```py
def may_vote(age): return age > 18          # is there a bug here?
for age in (17, 18, 19): print(age, may_vote(age))
```

Output:

```text
17 False
18 False
19 True
```

17 and 19 are right. Only the <b>edge</b> shows the mistake (`>` instead of `>=`). Most mistakes live at edges.

### Let the computer find the cases

Instead of examples you write down a <b>property</b> that must always hold, and random inputs are thrown at it:

```py
import random
def encode(text):                                      # "aaab" -> "3a1b"
    out, i = "", 0
    while i < len(text):
        j = i
        while j < len(text) and text[j] == text[i]: j += 1
        out += f"{j - i}{text[i]}"; i = j
    return out
def decode(code):
    out, n = "", ""
    for c in code:
        if c.isdigit(): n += c
        else: out += c * int(n); n = ""
    return out

assert decode(encode("aaab")) == "aaab"; print("the obvious example passes")
r = random.Random(1)
for attempt in range(1, 1001):
    text = "".join(r.choice("ab1") for _ in range(r.randint(0, 4)))
    try: ok = decode(encode(text)) == text
    except ValueError: ok = False
    if not ok: print(f"attempt {attempt}: {text!r} -> {encode(text)!r} cannot be turned back"); break
```

Output:

```text
the obvious example passes
attempt 1: '1' -> '11' cannot be turned back
```

Property: "encoding and decoding gives the original". The machine finds what you did not think of: <b>digits in the text</b>. Real tools for this: Hypothesis (Python), fast-check (JavaScript).

---

## Things that get in the way: clock, network, chance

A test must give the <b>same</b> result every time. A function that looks at the clock itself is hard to test:

```py
from datetime import datetime, timezone
def greeting_bad(): return "Good morning" if datetime.now().hour < 12 else "Good day"      # only testable in the mornings

def greeting(now): return "Good morning" if now.hour < 12 else "Good day"                 # the time comes from outside
assert greeting(datetime(2026, 1, 1, 9)) == "Good morning"
assert greeting(datetime(2026, 1, 1, 12)) == "Good day"

class FakeMail:                                       # stands in for the real mail server
    def __init__(self): self.sent = []
    def send(self, to, text): self.sent.append((to, text))
def register(name, mail): mail.send(name, "Welcome"); return {"name": name}

mail = FakeMail(); register("Asha", mail)
assert mail.sent == [("Asha", "Welcome")]; print("all green, and no real e-mail was sent")
```

Output:

```text
all green, and no real e-mail was sent
```

| Stand-in | Does |
|---|---|
| <b>Stub</b> | Gives fixed answers |
| <b>Fake</b> | Works in a simple way (database in memory) |
| <b>Mock</b> | Also remembers how it was called |

Do not overdo it. If everything is replaced, you only test your own stand-ins. Rule: replace what is slow, expensive or random <b>outside</b> your program, not your own functions.

---

## Coverage: useful and dangerous

<b>Coverage</b> says how many lines ran during the tests.

```py
def average(numbers): return sum(numbers) / len(numbers)
def test(): average([1, 2, 3])                 # 100% coverage, and checks nothing at all!
test(); print("green, coverage 100%")
try: average([])
except ZeroDivisionError as e: print("in real life:", e)
```

Output:

```text
green, coverage 100%
in real life: division by zero
```

Low coverage is a warning sign. High coverage proves nothing. A more honest question: if I <b>deliberately break</b> a line, does a test go red? (<b>mutation testing</b>)

---

## Good habits

- <b>Found a bug? First a test that shows it, then the repair.</b> Then it never comes back.
- <b>Test the behaviour, not the inside.</b> Otherwise every tidying-up breaks fifty tests.
- <b>Every test on its own.</b> No test may rely on another having run before.
- <b>Automatically</b> on every push: [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines). Tests that nobody runs rot.
- <b>Test first</b> (TDD): red (write a test that fails), green (just enough code), tidy up. Not a law, but good training: it forces you to think about how the function is to be used.
- <b>Flaky tests</b> (sometimes red without a reason): repair at once or throw out. Otherwise people get used to ignoring red.

---

## Other checks worth knowing

- <b>Type checker</b> (mypy, TypeScript) and <b>linter</b> (ruff, ESLint): find mistakes without running anything
- <b>Load test</b> (k6, Locust): what happens with 10,000 users?
- <b>Smoke test:</b> after the release, a quick look whether it is alive
- <b>Contract test:</b> do two services still understand each other? [API Design](/wiki/system-design/api-design)
- <b>Data tests:</b> no empty keys, no negative amounts: [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts)

---

## Common mistakes

- <b>No `assert` in the test.</b>
- <b>Only the sunny case.</b>
- <b>Calculating the expected value with the same formula</b> as the code. Then both are wrong in the same way.
- <b>Comparing floats with `==`.</b> `pytest.approx`.
- <b>`sleep(5)` in a test.</b> Wait for the event, not for time.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between unit and integration tests?

A unit test checks one small part in isolation. An integration test checks whether several real parts work together.
</toggle>

<toggle>
What is the test pyramid?

A recommendation: many quick unit tests at the bottom, fewer integration tests, very few end-to-end tests at the top.
</toggle>

<toggle>
What is the difference between a mock and a stub?

A stub delivers prepared answers. A mock additionally checks whether and how it was called.
</toggle>

<toggle>
Is 100% coverage a good goal?

Not on its own. It shows that lines were executed, not that results were checked.
</toggle>

<toggle>
What makes a good test?

Quick, independent, repeatable, clear about what it expects, and it tests behaviour rather than implementation.
</toggle>

---

## Interview cheatsheet

- Prepare, do, check.
- Pyramid: many small, few large.
- Normal, empty, edge, nonsense.
- Clock, network, chance: hand them in.
- Bug → test → repair.

## Where this leads

- [Git and GitHub](/wiki/computer-science/git-and-github): checking before merging
- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): tests on every push
- [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts): tests for data instead of code
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): testing in live operation, carefully

Sources: [pytest, getting started](https://docs.pytest.org/en/stable/getting-started.html). The programs were run in Python 3.13 with pytest 9.1.
