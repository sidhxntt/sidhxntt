---
title: "Evaluating AI Models"
slug: "evaluating-ai-models"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7045
icon: "📋"
cover: "https://images.unsplash.com/photo-1569013636299-8219e8ce6cdd"
coverPosition: "50%"
---

<callout icon="📏" color="blue_bg">
<b>"It looks good" is not a measurement. Evaluation means: a fixed set of tasks, a clear rule for right and wrong, and a number with its uncertainty.</b>

- Public <b>benchmarks</b> compare models. Your <b>own test set</b> decides whether one is right for you
- Where no rule can judge, a second model may, if you have checked <b>the judge</b> first
- Small differences on small test sets are chance
</callout>


<table-of-contents />

---

## In plain words

You are looking for a driver. One candidate shows a certificate: 98% in the theory test. Good to know. But you want to know whether he can get a lorry through your narrow yard. So you let him drive through it, ten times, also in the rain. And you do so with every candidate, over the same course.

- The certificate is a <b>benchmark</b>.
- Your yard is your <b>own test set</b>.
- If one candidate knocks over three cones and another four, you do not yet know who drives better.

Where the comparison stops: the driver cannot have secretly practised in your yard. A model may have seen the public tasks during training.

---

## Four ways of judging

![From cheap and rigid to expensive and thorough](cs-eval-ladder.svg)

| Way | Example | Good for | Weakness |
| --- | --- | --- | --- |
| Rule | Same number? Valid JSON? Do the program's tests pass? | Extraction, sorting, maths, code | Blind to phrasing |
| Similarity | How many words match a sample solution? (BLEU, ROUGE) | Translation, rough comparisons | A good answer in other words loses |
| Model as judge | "Which answer is better, and why?" | Free text at scale | Has its own prejudices |
| People | Specialists give marks | The standard for all others | Slow, expensive, not always in agreement |

Take the <b>simplest</b> way that works. Many tasks can be rebuilt so that a rule is enough: let the model give a category at the end and compare that.

---

## Public benchmarks

| Name | Tests |
| --- | --- |
| MMLU, MMLU-Pro | School and university knowledge, multiple choice |
| GSM8K, MATH, AIME | Mathematics |
| HumanEval, SWE-bench | Writing programs, repairing real errors in projects |
| GPQA | Difficult natural science questions |
| Chatbot Arena | People compare two anonymous answers |

Read such tables with care:

- <b>Contamination:</b> if the tasks are on the web, they may be in the training data. Then memory is tested.
- <b>Saturation:</b> if all models are above 90%, the test no longer separates them.
- <b>Choice:</b> manufacturers show the tests in which they do well.
- <b>Distance:</b> multiple choice in medicine is not your customer service.

---

## Your own test set

1. Take <b>real</b> requests, not invented ones. 50 are a good start.
2. Add nasty cases: empty, very long, wrong language, contradictory, attempts at manipulation.
3. For each, note the expected answer or a list of points that must appear.
4. Divide it by type. An average hides that 95% of all German requests work and only 60% of the Hindi ones.
5. Every error from live operation becomes a new test case.

### Worked example: a small test bench

```py
from collections import defaultdict
cases = [("Total: 45.10 EUR", 45.10, "simple"), ("Sum 1,200.00", 1200.0, "thousands"), ("Amount due 7", 7.0, "simple"), ("1.200,50 EUR", 1200.50, "european"), ("Pay 99.99 now", 99.99, "simple"), ("no amount given", None, "missing"), ("Rate 3.500,00", 3500.0, "european"), ("Only 2,000", 2000.0, "thousands")]
import re
def version_1(t): m = re.search(r"\d[\d.,]*", t); return float(m[0].replace(",", "")) if m and m[0].replace(",", "").count(".") < 2 else None
def version_2(t):
    m = re.search(r"\d[\d.,]*", t)
    if not m: return None
    s = m[0]; return float(s.replace(".", "").replace(",", ".")) if re.search(r",\d\d$", s) else float(s.replace(",", ""))
for f in (version_1, version_2):
    by = defaultdict(list)
    for text, want, kind in cases: by[kind].append(f(text) == want)
    print(f"{f.__name__}: {sum(map(sum, by.values()))} of {len(cases)} right |", ", ".join(f"{k} {sum(v)}/{len(v)}" for k, v in by.items()))
```

Output:

```text
version_1: 6 of 8 right | simple 3/3, thousands 2/2, european 0/2, missing 1/1
version_2: 8 of 8 right | simple 3/3, thousands 2/2, european 2/2, missing 1/1
```

Two simple programs stand in for two prompts or models here. The value lies in the breakdown: you see at once <b>where</b> version 1 fails, and that version 2 did not break anything that worked before.

---

## Is the difference real?

Model A gets 84 of 100 right, model B 88. Is B better?

```py
import numpy as np
rng = np.random.default_rng(0)
def interval(right, n): s = rng.binomial(n, right / n, 20_000) / n; return np.percentile(s, [2.5, 97.5])
for n in (100, 1000): a, b = interval(.84 * n, n), interval(.88 * n, n); print(f"{n:>4} cases: A 84% ({a[0]:.0%} to {a[1]:.0%}), B 88% ({b[0]:.0%} to {b[1]:.0%})")
both = 80; only_a, only_b = 4, 8                                       # better: the same 100 cases, compared one by one
diff = rng.binomial(only_a + only_b, .5, 20_000); print(f"A alone right {only_a}, B alone right {only_b}: pure chance would do this or more in {np.mean(np.abs(2 * diff - 12) >= 4):.0%} of cases")
```

Output:

```text
 100 cases: A 84% (77% to 91%), B 88% (81% to 94%)
1000 cases: A 84% (82% to 86%), B 88% (86% to 90%)
A alone right 4, B alone right 8: pure chance would do this or more in 38% of cases
```

With 100 cases you know <b>almost nothing</b> about four percentage points. Two consequences: collect more cases, and always compare on the <b>same</b> ones. More on this in [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread).

Language models also vary from one run to the next. Run everything three times and look at the spread.

---

## A model as judge

You give a strong model the question, the answer and clear criteria, and it gives a mark. Measured on conversations, good judges agreed with people in over 80% of cases, about as often as people agreed with each other. But they have habits:

- <b>Position:</b> with two answers, the first (or the second) has an advantage.
- <b>Length:</b> longer looks better.
- <b>Vanity:</b> models like answers from their own family.

```py
import random
random.seed(1)
def judge(first, second): return "first" if first + .15 + random.gauss(0, .2) > second + random.gauss(0, .2) else "second"      # secretly likes the first position
n = 5000; a = b = .5                                                    # both answers are equally good
naive = sum(judge(a, b) == "first" for _ in range(n)) / n
both_ways = [(judge(a, b) == "first", judge(b, a) == "second") for _ in range(n)]; clear = [x for x, y in both_ways if x == y]
print(f"A always first: A 'wins' {naive:.0%}"); print(f"asked in both orders, only agreeing verdicts count: A wins {sum(clear) / len(clear):.0%}, no decision in {1 - len(clear) / n:.0%}")
```

Output:

```text
A always first: A 'wins' 71%
asked in both orders, only agreeing verdicts count: A wins 50%, no decision in 58%
```

So ask in both orders, and demand reasons before the mark. Prefer a yes-or-no question ("Does the answer name the deadline?") to a scale from 1 to 10. And check the judge itself first: have 50 cases marked by people and compare.

### Agreement without luck

If two judges both say "good" in 90% of cases, they agree 82% of the time by pure chance. <b>Cohen's kappa</b> takes that out:

```py
def kappa(yy, yn, ny, nn): n = yy + yn + ny + nn; same = (yy + nn) / n; p, q = (yy + yn) / n, (yy + ny) / n; luck = p * q + (1 - p) * (1 - q); return same, (same - luck) / (1 - luck)
for name, t in (("nearly everything is good", (82, 8, 8, 2)), ("half and half", (42, 8, 8, 42))): s, k = kappa(*t); print(f"{name:<26} same verdict {s:.0%}, kappa {k:.2f}")
```

Output:

```text
nearly everything is good  same verdict 84%, kappa 0.11
half and half              same verdict 84%, kappa 0.68
```

In both cases the judges give the same verdict 84% of the time. In the first the agreement is worth almost nothing.

---

## More than right or wrong

| Aspect | Question |
| --- | --- |
| Faithfulness | Is everything supported by the document supplied? |
| Relevance | Does it answer the question asked? |
| Safety | Does it refuse what it should, and nothing else? |
| Fairness | Same quality for all groups and languages? |
| Speed, cost | What does a <b>solved</b> case cost, not a request? |

For search with documents there are separate measures for finding and for answering: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag).

### Before and after going live

- <b>Before:</b> fixed test set, on every change, automatically: [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines).
- <b>Afterwards:</b> thumbs up and down, how often people ask again or call a human, samples read by people, comparison between two groups of users.

Offline numbers tell you what you <b>may</b> release. Only operation tells you whether it helps.

---

## Common mistakes

- <b>Testing with the examples from the prompt.</b>
- <b>Improving on the test set until it fits.</b> Keep a second set that you look at rarely.
- <b>One number for everything.</b>
- <b>Never reading the answers.</b> Twenty read by yourself teach you more than any table.
- <b>Stopping when a public benchmark looks good.</b>

---

## Deep dive (interview Q&A)

<toggle>
How do you evaluate a system with free-text answers?

Break it down into checkable points, use rules where possible, otherwise a calibrated model judge, and regularly compare samples with human judgements.
</toggle>

<toggle>
What is data contamination?

Test tasks were contained in the training data. The result shows memory, not ability.
</toggle>

<toggle>
What are the known weaknesses of model judges?

Preference for a position, for length and for their own style. Countermeasures: swap the order, use narrow criteria, compare with people.
</toggle>

<toggle>
How large must a test set be?

Large enough for the difference that matters to you. With 100 cases the uncertainty is about plus or minus seven percentage points, with 1,000 a good two.
</toggle>

<toggle>
Why is Cohen's kappa better than simple agreement?

Because it subtracts the agreement that would arise by chance, which is high when one category is very frequent.
</toggle>

---

## Interview cheatsheet

- Rule before similarity before judge before people.
- Real cases, broken down by type.
- Same cases, confidence interval.
- Judge: both orders, yes or no, checked against people.
- Cost per solved case.

## Where this leads

- [Metrics for Classification](/wiki/computer-science/metrics-for-classification): precision and recall
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): testing with a small part of the users
- [Observability](/wiki/system-design/observability): watching quality in operation

Sources: [LLM as a judge paper](https://arxiv.org/abs/2306.05685). The programs were run in Python. The judge in the example is simulated.
