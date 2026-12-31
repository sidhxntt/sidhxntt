---
title: "Statistics: Averages, Percentiles and Spread"
slug: "statistics-averages-percentiles-and-spread"
section: "Machine Learning & AI"
group: "Maths for ML"
order: 7004
icon: "📊"
cover: "https://images.unsplash.com/photo-1567416421465-a294ff6b3871"
coverPosition: "50%"
---

<callout icon="📊" color="orange_bg">
<b>Statistics squeezes many numbers into a few. The art is to know what got lost on the way.</b>

- The <b>average</b> is pulled along by extreme values. The <b>median</b> is not
- <b>Percentiles</b> answer "how bad is it for the unlucky ones?" That is why engineers speak of p99
- A sample tells you something about the whole, but always with a margin of error
</callout>


<table-of-contents />

---

## In plain words

Ten people sit in a tea shop and earn about 50,000 a month each. A billionaire walks in. The <b>average</b> income in the room is now millions. Nobody has become richer.

Now line everybody up by income and ask the person in the middle. She says 50,000. That is the <b>median</b>. The billionaire at the end of the line changes nothing.

Neither number is wrong. They answer different questions. If you want to know what a typical guest earns, take the median. If you want to know how much money is in the room, you need the average.

Where the comparison stops: with ten people you can simply look at everybody. With ten million requests you have only the summary, so choose it with care.

---

## The middle

| Measure | How | Good for | Weakness |
| --- | --- | --- | --- |
| Mean (average) | Sum ÷ count | Totals, costs, planning | One extreme value moves it |
| Median | The one in the middle | The typical case | Says nothing about the extremes |
| Mode | The most frequent | Categories: the most common shoe size | May not be unique |

```py
import statistics as st
pay = [48, 52, 50, 47, 55, 51, 49, 53, 50, 45]              # in thousands a month
for name, data in (("ten guests", pay), ("plus a billionaire", pay + [900_000])):
    print(f"{name:<20} mean {st.mean(data):>10,.1f}   median {st.median(data):>5}")
```

Output:

```text
ten guests           mean       50.0   median  50.0
plus a billionaire   mean   81,863.6   median    50
```

---

## Percentiles: how bad is it for the unlucky ones?

Sort all values. The <b>95th percentile</b> (p95) is the value below which 95% of them lie. The median is p50.

```py
import random
random.seed(3)
ms = sorted([random.gauss(80, 15) for _ in range(9_700)] + [random.uniform(800, 3000) for _ in range(300)])      # 3% hit a slow path
def p(q): return ms[min(len(ms) - 1, int(q / 100 * len(ms)))]
print(f"average {sum(ms) / len(ms):.0f} ms")
for q in (50, 90, 95, 99, 99.9): print(f"p{q:<5}{p(q):6.0f} ms")
```

Output:

```text
average 135 ms
p50       81 ms
p90      102 ms
p95      111 ms
p99     2323 ms
p99.9   2880 ms
```

![The average lies in a place where nobody is](cs-latency-histogram.svg)

The average says 135 ms. Hardly any request takes 135 ms. Most take about 80, and 3 in 100 take seconds. The average hides both facts. Median and p99 show them.

### Why the last per cent matters

A page that makes 40 requests is finished when the <b>slowest</b> one is finished. If 1% of requests are slow, how many pages are?

```py
for calls in (1, 10, 40, 100): print(f"{calls:>3} requests per page: {1 - 0.99 ** calls:4.0%} of pages meet at least one slow answer")
```

Output:

```text
  1 requests per page:   1% of pages meet at least one slow answer
 10 requests per page:  10% of pages meet at least one slow answer
 40 requests per page:  33% of pages meet at least one slow answer
100 requests per page:  63% of pages meet at least one slow answer
```

One in a hundred requests turns into one page in three. This is called <b>tail latency</b>.

<callout icon="⚠️" color="red_bg">
<b>Never average percentiles.</b> If server A has a p99 of 100 ms and server B one of 900 ms, the p99 of both together is <b>not</b> 500 ms. You need the original values, or histograms that can be added.
</callout>


```py
import random
random.seed(5)
def p99(x): return sorted(x)[int(len(x) * .99)]
a = [random.gauss(50, 10) for _ in range(9000)]; b = [random.gauss(700, 80) for _ in range(1000)]
print(f"average of the two p99s: {(p99(a) + p99(b)) / 2:.0f} ms | real p99 of all requests: {p99(a + b):.0f} ms")
```

Output:

```text
average of the two p99s: 478 ms | real p99 of all requests: 801 ms
```

---

## Spread: how different are they?

Two bus lines are 5 minutes late on average. One is always 5 minutes late. The other is on time or 20 minutes late. The average is the same, the experience is not.

- <b>Range:</b> largest minus smallest. Depends only on two values.
- <b>Variance:</b> the average of the squared distances from the mean.
- <b>Standard deviation:</b> the square root of it, in the original unit. Read it as "typical distance from the mean".
- <b>Interquartile range:</b> p75 − p25, the width of the middle half. Not disturbed by extremes.

```py
import statistics as st
steady, wild = [5, 5, 6, 4, 5, 5], [0, 0, 20, 0, 0, 10]
for n, d in (("steady", steady), ("wild", wild)): print(f"{n:<7} mean {st.mean(d):.1f}  standard deviation {st.pstdev(d):.1f}")
```

Output:

```text
steady  mean 5.0  standard deviation 0.6
wild    mean 5.0  standard deviation 7.6
```

### The bell curve and the 68-95-99.7 rule

When many small influences add up, you get the <b>normal distribution</b>. There, 68% of values lie within one standard deviation of the mean, 95% within two, and 99.7% within three.

A <b>z-score</b> says how many standard deviations a value lies from the mean. It lets you compare things with different units, and a common test for outliers is "|z| above 3".

But check the shape first. Response times, incomes and city sizes are <b>not</b> bell-shaped. They have a long tail to the right, and there the rule fails.

---

## From the sample to the whole

You cannot ask everybody. So you ask some and conclude something about all. Two things decide whether that works:

1. <b>Is the sample fair?</b> If you ask only visitors to your own website, you learn nothing about those who left. No amount of data repairs this.
2. <b>Is it large enough?</b> The uncertainty shrinks with the <b>square root</b> of the size: four times as many people make it half as wide.

```py
import random, math
random.seed(11); truth = 0.30
for n in (100, 400, 1600, 10_000):
    x = sum(random.random() < truth for _ in range(n)) / n; margin = 1.96 * math.sqrt(x * (1 - x) / n)
    print(f"asked {n:>6}: {x:.1%} plus or minus {margin:.1%}")
```

Output:

```text
asked    100: 37.0% plus or minus 9.5%
asked    400: 27.5% plus or minus 4.4%
asked   1600: 29.8% plus or minus 2.2%
asked  10000: 30.5% plus or minus 0.9%
```

The range is called a <b>95% confidence interval</b>. If you repeated the survey very often, about 95 of 100 such ranges would contain the true value.

The deeper reason is the <b>central limit theorem</b>: averages of many samples form a bell curve, even if the individual values do not.

---

## Is the difference real? The A/B test

Half of your visitors see a green button, half a blue one. Green gets 5.4%, blue 5.0%. Better, or luck?

Imagine that the colour made <b>no</b> difference, and see how often chance alone would produce a gap this large. That is the famous <b>p-value</b>:

```py
import numpy as np
rng = np.random.default_rng(2)
def test(n, a=0.050, b=0.054, rounds=20_000):
    pooled = (a + b) / 2                                              # no real difference: same rate for both
    gap = np.abs(rng.binomial(n, pooled, rounds) - rng.binomial(n, pooled, rounds)) / n
    return (gap >= (b - a) - 1e-9).mean()
for n in (1_000, 10_000, 50_000): print(f"{n:>6} visitors per colour: chance alone does this in {test(n):.1%} of cases")
```

Output:

```text
  1000 visitors per colour: chance alone does this in 72.1% of cases
 10000 visitors per colour: chance alone does this in 21.2% of cases
 50000 visitors per colour: chance alone does this in 0.5% of cases
```

The same difference means nothing with 1,000 visitors and is convincing with 50,000. A common limit is 5%, which is a convention and not a law.

- A small p-value does not say that the effect is <b>important</b>, only that it is probably not zero.
- Decide <b>beforehand</b> how long to test. If you look every day and stop as soon as it looks good, you will be fooled by chance.
- Test twenty things at a 5% limit, and on average one will "work" for no reason.

---

## Correlation is not cause

<b>Correlation</b> runs from −1 to 1 and says how closely two things rise and fall together along a line. Ice cream sales and sunburn are strongly correlated. Ice cream does not burn your skin. The sun is behind both.

To show a cause you need an experiment in which <b>you</b> decide who gets what, by lot. That is what an A/B test does.

And plot your data. Very different pictures can have exactly the same mean, spread and correlation.

---

## Common mistakes

- <b>Reporting only the average</b> of response times.
- <b>Averaging percentages or percentiles</b> of groups of different size.
- <b>Survivorship bias:</b> studying only the winners and those who stayed.
- <b>Throwing out outliers</b> because they spoil the picture. First find out what they are.

---

## Deep dive (interview Q&A)

<toggle>
Mean or median: when do you use which?

The median for the typical case when there are extreme values. The mean when the total matters, for example for costs.
</toggle>

<toggle>
What does p99 = 800 ms mean?

99% of the requests were answered within 800 ms, and 1% took longer.
</toggle>

<toggle>
Why can you not average the p99 of several servers?

A percentile depends on the whole distribution. The slow values may all sit on one server. Combine the raw data or the histograms.
</toggle>

<toggle>
What does the standard deviation tell you?

How far values typically lie from the mean, in the same unit as the data.
</toggle>

<toggle>
What is a p-value?

The probability of seeing a difference at least this large if in truth there were none. It is not the probability that your idea is wrong.
</toggle>

<toggle>
How much more data do you need for half the uncertainty?

Four times as much.
</toggle>

---

## Interview cheatsheet

- Mean for totals, median for the typical case, p95 and p99 for the unlucky.
- Many requests per page make the slow tail visible to many.
- 68-95-99.7 only for bell curves.
- Uncertainty shrinks with √n.
- Correlation is a hint, an experiment is proof.

## Where this leads

- [Latency](/wiki/system-design/latency) and [Non-functional Requirements](/wiki/system-design/non-functional-requirements): targets are written as percentiles
- [Observability](/wiki/system-design/observability): collecting histograms, not averages
- [HyperLogLog](/wiki/system-design/hyperloglog): counting with a known margin of error
- [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming): z-scores and outliers in machine learning

Sources: [Python statistics](https://docs.python.org/3/library/statistics.html). The data sets were generated in Python for these examples.
