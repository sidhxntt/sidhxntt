---
title: "Hallucination"
slug: "hallucination"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7043
icon: "🫧"
cover: "https://images.unsplash.com/photo-1701009535363-b60d674a1d66"
coverPosition: "50%"
---

<callout icon="🌫️" color="orange_bg">
<b>A language model sometimes states invented things in the same calm voice as true ones. That is not a fault in a part. It is the flip side of how it works.</b>

- It produces what is <b>probable</b>, not what has been <b>checked</b>
- Rare facts, exact numbers, quotations and sources are most at risk
- You cannot switch it off. You can make it rarer, visible and harmless
</callout>


<table-of-contents />

---

## In plain words

A pupil sits an oral exam. For "I don't know" there are zero marks. For a wrong answer there are zero marks as well. For a lucky guess there is one. What does a clever pupil do? He never says "I don't know". He says something that sounds good.

That is how models have been trained and tested for years. Researchers from OpenAI and Georgia Tech put it that way in 2025: as long as most tests punish "I don't know" just as much as a mistake, guessing pays.

Where the comparison stops: the pupil <b>knows</b> that he is guessing. In a model there is no clear alarm bell inside.

The word <b>hallucination</b> is not quite fitting, because nobody sees anything. Some say "confabulation". It means: fluent, plausible, wrong.

---

## Why it happens

![Known or not, the sentence always goes on](cs-hallucination-path.svg)

1. <b>The task is "continue".</b> There is always a most probable next word, even if the model has no idea.
2. <b>Rare facts</b> were seen once or never. The birthday of a famous person is in thousands of texts, that of a village mayor in one.
3. <b>Compressed knowledge.</b> Trillions of words in billions of numbers cannot be stored word for word.
4. <b>One wrong word commits it.</b> Once "The book was published in 19" is there, a year must follow. The model does not go back.
5. <b>Training rewards confidence.</b>
6. <b>Your question contains the error.</b> "Why did Einstein win the Nobel Prize for relativity?" He did not. It was for the photoelectric effect. Models like to go along with the question.

### See it for yourself

A miniature that learns which year belongs to which city. Then we ask about a city that it has never seen.

```py
import numpy as np
rng = np.random.default_rng(3); known = {"Agra": 1631, "Berlin": 1237, "Boston": 1630, "Cusco": 1100, "Dakar": 1857, "Hanoi": 1010, "Miami": 1896, "Perth": 1829, "Quito": 1534, "Sydney": 1788}
def feat(w): v = np.zeros(26 * 3); [v.__setitem__(26 * i + ord(c) - 97, 1) for i, c in enumerate(w.lower()[:3])]; return v
X = np.array([feat(w) for w in known]); K = len(known); W = rng.normal(0, .01, (78, K)); years = list(known.values())
def ask(w): z = feat(w) @ W; p = np.exp(z - z.max()); return p / p.sum()
for _ in range(400): P = np.array([ask(w) for w in known]); W -= .5 * X.T @ (P - np.eye(K)) / K
for w in ("Berlin", "Sydney", "Bergen", "Dallas", "Zagreb"):
    p = ask(w); print(f"{w:<7} founded {years[p.argmax()]}   sure to {p.max():.0%}   {'in the training data' if w in known else 'NEVER SEEN'}")
```

Output:

```text
Berlin  founded 1237   sure to 96%   in the training data
Sydney  founded 1788   sure to 98%   in the training data
Bergen  founded 1237   sure to 96%   NEVER SEEN
Dallas  founded 1857   sure to 83%   NEVER SEEN
Zagreb  founded 1857   sure to 32%   NEVER SEEN
```

Bergen starts like Berlin, so it gets Berlin's year, with great confidence. For Zagreb the certainty is low, but a year is named all the same. The program has no output "unknown". It <b>must</b> choose. A large model is infinitely better, but the principle is the same.

---

## Two kinds

| Kind | Example | Remedy |
| --- | --- | --- |
| Against the <b>world</b> | An invented court ruling | Bring in sources, check |
| Against the <b>text supplied</b> | The summary mentions a figure that is not in the document | Compare with the document, demand quotations |

The second kind is easier to catch, because you have the truth in your hand.

### Where the risk is high

- Sources, links, quotations, section numbers, file names
- Names of functions and packages in program code
- Exact numbers and dates
- Little-known people and places
- Everything after the knowledge cut-off
- Long answers: the more statements, the more chances of being wrong

```py
for p in (.99, .97, .95): print(f"each statement right with {p:.0%}: " + ", ".join(f"{n} statements all right {p ** n:.0%}" for n in (5, 20, 50)))
```

Output:

```text
each statement right with 99%: 5 statements all right 95%, 20 statements all right 82%, 50 statements all right 61%
each statement right with 97%: 5 statements all right 86%, 20 statements all right 54%, 50 statements all right 22%
each statement right with 95%: 5 statements all right 77%, 20 statements all right 36%, 50 statements all right 8%
```

---

## What helps

1. <b>Give it the facts</b> and let it answer only from them: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag). The most effective single measure. It is no guarantee, because the model can misread what it has been given.
2. <b>Allow it not to know.</b> "If the documents do not contain it, write: not found." One sentence, large effect.
3. <b>Demand evidence.</b> The passage, word for word, for each statement. Then your program checks whether the passage really exists.
4. <b>Let tools do it.</b> Calculate with a calculator, look up in a database, run the code.
5. <b>Have it checked.</b> A second pass with a fresh eye: "Which statements are not supported by the text?"
6. <b>Ask several times.</b> Real knowledge stays the same, inventions vary.
7. <b>Low temperature</b> reduces variety, not ignorance. The same invention every time is not better.

### Worked example: checking quotations

```py
import re
source = "The warranty lasts 24 months from the date of purchase. Batteries are covered for 6 months. Damage caused by water is excluded."
answers = [("The warranty lasts two years.", "The warranty lasts 24 months from the date of purchase."),
           ("Batteries are covered for a year.", "Batteries are covered for 12 months."), ("Water damage is not covered.", "Damage caused by water is excluded.")]
norm = lambda s: re.sub(r"\W+", " ", s.lower()).strip()
for claim, quote in answers: print(f"{'quotation found   ' if norm(quote) in norm(source) else 'QUOTATION INVENTED'} | {claim}")
```

Output:

```text
quotation found    | The warranty lasts two years.
QUOTATION INVENTED | Batteries are covered for a year.
quotation found    | Water damage is not covered.
```

This does not prove that the statement follows from the passage. But invented passages are caught at once, and cheaply.

### Worked example: ask several times

```py
from collections import Counter
runs = {"Capital of Australia?": ["Canberra"] * 9 + ["Sydney"], "Birthday of the mayor of a small village?": ["3 May 1961", "12 June 1958", "3 May 1964", "21 March 1970", "8 July 1959", "3 May 1961", "30 Jan 1966", "2 Oct 1955", "17 May 1968", "5 April 1963"]}
for q, a in runs.items(): top, n = Counter(a).most_common(1)[0]; print(f"{q:<44} most frequent: {top} ({n} of 10) -> {'usable' if n >= 7 else 'the model is guessing, say so'}")
```

Output:

```text
Capital of Australia?                        most frequent: Canberra (9 of 10) -> usable
Birthday of the mayor of a small village?    most frequent: 3 May 1961 (2 of 10) -> the model is guessing, say so
```

(The answers here are made up, to show the evaluation.) A repeated error is not caught this way. If the training data contained the same false claim many times, the model is consistently wrong.

---

## Rewarding "I don't know"

If you test a system yourself, do not give the same mark for silence and for nonsense:

```py
def score(right, wrong, silent, penalty): return right - penalty * wrong
always, careful = (62, 38, 0), (55, 5, 40)
for penalty in (0, 1, 3): print(f"a mistake costs {penalty}: always answers {score(*always, penalty):>4}, admits gaps {score(*careful, penalty):>4}  -> {'guessing wins' if score(*always, penalty) > score(*careful, penalty) else 'honesty wins'}")
```

Output:

```text
a mistake costs 0: always answers   62, admits gaps   55  -> guessing wins
a mistake costs 1: always answers   24, admits gaps   50  -> honesty wins
a mistake costs 3: always answers  -52, admits gaps   40  -> honesty wins
```

What a mistake costs is something <b>you</b> have to decide. When suggesting a film, almost nothing. When stating a dose, everything.

A system whose stated certainty is right is called <b>calibrated</b>: of all the statements marked "80% sure", 80% are true.

---

## Living with it

- Use models where checking is <b>quicker</b> than doing it yourself.
- Show sources next to the answer, so that people can check.
- Leave decisions with serious consequences to a person, who really has the time to look.
- Tell users that it can be wrong. Not only in the small print.

---

## Common mistakes

- <b>Asking the model whether it is sure.</b> It likes to say yes. Or it apologises for something that was right.
- <b>Taking good style for good content.</b>
- <b>"With RAG there are no hallucinations."</b> Fewer, not none.
- <b>Copying links and references unchecked.</b> Lawyers have been fined for invented court rulings.

---

## Deep dive (interview Q&A)

<toggle>
Why do language models hallucinate?

They are trained to produce probable text, not to check truth. If knowledge is missing, there is still a most probable continuation. Tests that punish "I don't know" reinforce this.
</toggle>

<toggle>
How do you reduce it?

Supply sources, allow it to say that it does not know, demand evidence and check that automatically, use tools for numbers and facts, and measure on a fixed set of cases.
</toggle>

<toggle>
What does temperature 0 do about it?

It makes answers more uniform. If the most probable answer is wrong, it stays wrong.
</toggle>

<toggle>
What does "calibrated" mean?

Stated certainty and actual hit rate agree.
</toggle>

<toggle>
How do you discover an invented answer without knowing the truth?

Ask several times and compare, compare with the document supplied, check quotations and links automatically.
</toggle>

---

## Interview cheatsheet

- Probable is not checked.
- Rare, exact, new, long: risky.
- Sources + permission not to know + automatic checking.
- Consistent is not the same as right.
- What does a mistake cost? That decides.

## Where this leads

- [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag): answers from your own documents
- [Design an Enterprise AI Assistant](/wiki/system-design/design-an-enterprise-ai-assistant): evidence and rights in a real system
- [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models): how to measure the error rate

Sources: [Why Language Models Hallucinate](https://arxiv.org/abs/2509.04664). The programs were run in Python. The founding years are only learning material for the miniature.
