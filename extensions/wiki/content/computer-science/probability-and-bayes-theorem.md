---
title: "Probability and Bayes' Theorem"
slug: "probability-and-bayes-theorem"
section: "Machine Learning & AI"
group: "Maths for ML"
order: 7003
icon: "🎲"
cover: "https://images.unsplash.com/photo-1700085663927-d223c604fb57"
coverPosition: "50%"
---

<callout icon="🎲" color="purple_bg">
<b>Probability puts a number between 0 and 1 on how sure you can be. Its rules are few, and our gut feeling breaks nearly all of them.</b>

- Independent things that must <b>all</b> happen: multiply
- "At least one" is easiest from behind: 1 minus the chance of none
- <b>Bayes' theorem</b> tells you how much a new clue should change your mind
</callout>


<table-of-contents />

---

## In plain words

"70% chance of rain" does not mean it will rain for 70% of the day. It means: on a hundred days like this one, it would rain on about seventy.

So a single dry afternoon does not prove the forecast wrong. Only many days can tell whether the number was good. That is how to read every probability: as a share of many repetitions.

Where the comparison stops: some things happen only once, such as an election. There the number is a measure of belief, not of repetitions. The rules for calculating are the same.

---

## The rules you need every day

| Rule | In words | Example |
| --- | --- | --- |
| Opposite | 1 − P | Not a six: 1 − 1/6 = 5/6 |
| And (independent) | Multiply | Two sixes: 1/6 × 1/6 = 1/36 |
| Or (cannot both happen) | Add | A five or a six: 2/6 |
| Or (can both happen) | Add, subtract the overlap | A king or a heart: 4/52 + 13/52 − 1/52 |
| At least one | 1 − P(none) | At least one six in four throws: 1 − (5/6)⁴ ≈ 52% |

<b>Independent</b> means that one tells you nothing about the other. The dice do not remember: after five sixes in a row, the next six still has a chance of 1/6.

### Computers in chains

If a request needs five services and each works 99.9% of the time, how often does everything work? And how likely is it that at least one of 1,000 disks breaks today, if each breaks once in three years?

```py
print(f"five services at 99.9% each: {0.999 ** 5:.2%}")
print(f"two copies, one is enough:   {1 - 0.01 ** 2:.2%} from two copies at 99% each")
p = 1 / (3 * 365); print(f"at least one of 1,000 disks fails today: {1 - (1 - p) ** 1000:.0%}")
print(f"a 1-in-a-million bug at 10,000 requests per second: once every {1e6 / 1e4:.0f} seconds")
```

Output:

```text
five services at 99.9% each: 99.50%
two copies, one is enough:   99.99% from two copies at 99% each
at least one of 1,000 disks fails today: 60%
a 1-in-a-million bug at 10,000 requests per second: once every 100 seconds
```

Remember these four lines. They explain why chains of services are fragile, why copies help, why large systems always have something broken, and why "very rare" does not exist at scale.

<callout icon="⚠️" color="yellow_bg">
<b>The word "independent" carries all the weight.</b> Two servers in the same rack share a power cable. When it goes, both go. Then multiplying gives a number that is far too good.
</callout>


---

## The birthday surprise

How many people must be in a room until it is more likely than not that two share a birthday? Most people say about 180.

```py
p, n = 1.0, 0
while p > 0.5: p *= (365 - n) / 365; n += 1
print("people needed:", n)
from math import sqrt, log
def ids_until_half(bits): return sqrt(2 * log(2) * 2.0 ** bits)
for bits in (32, 64, 122): print(f"random ids with {bits:>3} bits: a clash becomes likely after about {ids_until_half(bits):.1e}")
```

Output:

```text
people needed: 23
random ids with  32 bits: a clash becomes likely after about 7.7e+04
random ids with  64 bits: a clash becomes likely after about 5.1e+09
random ids with 122 bits: a clash becomes likely after about 2.7e+18
```

It is 23, because not the people count but the <b>pairs</b>, and 23 people make 253 pairs. The same calculation shows how long random ids must be: with 32 bits you get the first clash after 77,000, while with 122 (a random UUID) it will not happen to you. It also explains collisions in [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions).

---

## Conditional probability: given that...

P(A | B) means "the chance of A, <b>if we already know</b> B". Clouds: the chance of rain goes up.

The most common error in thinking is to turn it round. "Most rainy days are cloudy" does not mean "most cloudy days are rainy".

### Bayes' theorem, with people

A disease affects 1 in 1,000. A test finds 99% of the sick and gives a false alarm for 5% of the healthy. Your test is positive. How worried should you be?

Do not calculate with percentages. Count <b>people</b>:

![Of 100,000 people, who tests positive?](cs-bayes-people.svg)

99 sick people and 4,995 healthy people test positive. Of 5,094 positive tests, 99 are real: <b>1.9%</b>.

The test is good. The disease is simply so rare that the false alarms outnumber the true ones by far.

The formula says the same thing:

P(sick | positive) = P(positive | sick) × P(sick) ÷ P(positive)

```py
import random
def bayes(prior, hit, false_alarm): return prior * hit / (prior * hit + (1 - prior) * false_alarm)
first = bayes(0.001, 0.99, 0.05); print(f"after one positive test:  {first:.1%}")
print(f"after a second, independent one: {bayes(first, 0.99, 0.05):.1%}")
random.seed(1); sick_pos = pos = 0
for _ in range(1_000_000):
    sick = random.random() < 0.001
    if random.random() < (0.99 if sick else 0.05): pos += 1; sick_pos += sick
print(f"simulated with a million people: {sick_pos / pos:.1%}")
```

Output:

```text
after one positive test:  1.9%
after a second, independent one: 28.2%
simulated with a million people: 2.0%
```

- What you believed before is the <b>prior</b> (0.1%).
- What you believe after the clue is the <b>posterior</b> (1.9%).
- The next clue starts from there.

The same arithmetic applies to fraud alarms, spam filters and monitoring. If 1 transaction in 1,000 is a fraud, even a good detector cries wolf most of the time. A whole classifier is built on this theorem: [Naive Bayes](/wiki/computer-science/naive-bayes).

---

## Expected value: the average of many tries

Multiply each result by its probability and add up. A die: (1 + 2 + 3 + 4 + 5 + 6) ÷ 6 = 3.5. You will never throw 3.5. It is the average in the long run.

A lottery ticket costs 100 and wins 50,000 with a chance of 1 in 1,000: expected value 50. In the long run you lose 50 per ticket.

A cache example: 95% of requests take 2 ms, 5% take 100 ms. Expected: 0.95 × 2 + 0.05 × 100 = 6.9 ms. At 99% it is 2.98 ms. The last few per cent matter most.

---

## Shapes of chance

| Distribution | Describes | Example |
| --- | --- | --- |
| Uniform | All equally likely | A die |
| Bernoulli | One yes or no | One click on an advert |
| Binomial | How many yes in n tries | Clicks from 1,000 views |
| Poisson | How many events in a period | Calls per minute |
| Exponential | Waiting time until the next event | Time between calls |
| Normal | Many small influences added up | Heights, measuring errors |
| Power law | A few giants, very many dwarfs | Followers, city sizes, words |

![Four shapes you will meet again and again](cs-distributions.svg)

Power laws are the reason that caches work: a few items get most of the requests.

---

## Simulate when you cannot calculate

If the formula is hard, let the computer throw the dice. This is a <b>Monte Carlo</b> simulation. How long is the longest run of failures in 1,000 requests if 10% fail at random?

```py
import random
random.seed(7)
def longest_run():
    best = run = 0
    for _ in range(1000):
        run = run + 1 if random.random() < 0.1 else 0; best = max(best, run)
    return best
runs = sorted(longest_run() for _ in range(5000))
print("typical longest run of failures:", runs[2500], "| in 1 of 20 cases at least:", runs[int(5000 * 0.95)])
```

Output:

```text
typical longest run of failures: 3 | in 1 of 20 cases at least: 4
```

So three failures in a row are perfectly normal chance and not yet a sign of trouble. An alarm that rings after three is going to annoy you.

---

## Common mistakes

- <b>The gambler's fallacy.</b> "Red is due now." The wheel has no memory.
- <b>Forgetting the base rate</b>, as with the test above.
- <b>Multiplying things that are not independent.</b>
- <b>Reading "95% sure" as "certain".</b> One in twenty is wrong.

---

## Deep dive (interview Q&A)

<toggle>
What does independent mean?

Knowing one event does not change the probability of the other. Then P(A and B) = P(A) × P(B).
</toggle>

<toggle>
Explain Bayes' theorem in simple words.

Start with what you believed. Weigh how well the new clue fits if you are right and if you are wrong. The result is your new belief.
</toggle>

<toggle>
Why does a good test for a rare disease give mostly false alarms?

Because there are so many more healthy people. A small error rate on a huge group yields more cases than a high hit rate on a tiny one.
</toggle>

<toggle>
What is the chance of at least one failure in n independent parts?

1 − (1 − p)ⁿ. For small p and n it is close to n × p.
</toggle>

<toggle>
Why do collisions appear so early with random ids?

Every pair can clash, and the number of pairs grows with the square of the number of ids.
</toggle>

---

## Interview cheatsheet

- And: multiply. At least one: 1 − none.
- P(A | B) is not P(B | A).
- Rare event + good test = mostly false alarms.
- Clashes after about the square root of the possibilities.
- Expected value = average of many tries.

## Where this leads

- [Bloom Filters](/wiki/system-design/bloom-filters) and [Count-Min Sketch](/wiki/system-design/count-min-sketch): data structures that accept a small, calculated error
- [High Availability](/wiki/system-design/high-availability): multiplying the uptime of parts
- [Unique ID Generators](/wiki/system-design/unique-id-generators): how many random bits are enough
- [Naive Bayes](/wiki/computer-science/naive-bayes) and [Metrics for Classification](/wiki/computer-science/metrics-for-classification): Bayes in machine learning

Sources: [Python random](https://docs.python.org/3/library/random.html). All numbers were calculated or simulated in Python. The disease in the example is invented.
