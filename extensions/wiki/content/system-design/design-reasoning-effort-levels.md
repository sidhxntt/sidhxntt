---
title: "Design Reasoning Effort Levels"
slug: "design-reasoning-effort-levels"
section: "Real Use Cases"
group: ""
order: 4043
icon: "🎚️"
cover: "https://images.unsplash.com/photo-1625750331870-624de6fd3452"
coverPosition: "50%"
---

<callout icon="🎚️" color="blue_bg">
**Goal:** Let an AI think longer about hard questions and answer easy ones at once, and choose well between the two.

- More thinking can be better, and is always slower and dearer
- A few users on the highest level can double the whole bill
- When unsure, think a little more: a wrong answer looks right
</callout>

<table-of-contents />

---

## In plain words

Ask a colleague "what is 7 × 8?" and she answers at once. Ask "should we move the office?" and she takes a sheet of paper, writes, crosses out, and answers after an hour. A good colleague **knows which question needs the paper**.

Modern language models can do both. They can answer directly, or first write long notes for themselves and then answer. More notes mean better answers to hard questions, and also more waiting and more money. The slider "low, medium, high" in AI products sets how much paper is used.

This page designs the system behind that slider: how much thinking to allow, for whom, and how to pay for it.

---

## What happens inside

A model produces text piece by piece. The pieces are called **tokens**. With thinking switched on, it first produces **thinking tokens**, and then the visible answer.

![The same question at three settings. The user waits for the first visible word](sd-reasoning-time.svg)

- Thinking tokens cost the same as answer tokens, although the user usually sees only a short summary
- They take up space in the model's window
- They make the time to the first visible word much longer

**Three different things people mix up:**

| | What it is |
| --- | --- |
| **Effort level** | A hint to the model: think a little or a lot. The model still decides per question |
| **Token limit** | A hard end. If thinking uses it all up, the visible answer is cut off or missing |
| **A larger model** | A more able colleague, not more paper |

The names and steps differ between providers and between models, and not every model accepts every step. So never write the provider's words directly into your application.

---

## What we are building

<columns>
<column>
### It must

1. Offer the user simple choices: Quick, Balanced, Deep, and Automatic
2. Translate them for each model
3. Choose well when the user picks Automatic
4. Respect limits per user and per answer
</column>
<column>
### And it should be

- **Not wasteful:** no 30 seconds of thinking for "thanks!"
- **Honest:** show that it is thinking and for how long
- **Stoppable** at any moment
- **Measurable:** know what extra thinking brings
</column>
</columns>

---

## Rough numbers

Say 100 million questions a day, with an average answer of 500 tokens.

| Setting | Thinking tokens on average | Total per question | Compared with Quick |
| --- | --- | --- | --- |
| Quick | 0 | 500 | 1× |
| Balanced | 1,000 | 1,500 | 3× |
| Deep | 8,000 | 8,500 | **17×** |

If only 10% of the questions move from Quick to Deep, the total work rises from 50 to 130 billion tokens a day. **It is 2.6 times the bill because of one tenth of the questions.** So the choice of level is a money decision, and it needs a design.

---

## The design

![Flow diagram: Question and chosen level, Policy plan, limits, load, Automatic?, Small classifier how hard is it?, Mapping per model level, token limit, time limit, Model pools, Log: level, tokens, time, was it good?](diagram:flow-e4eb14b7c46c.svg)

### 1) Our own words

We define `quick`, `balanced` and `deep`. A table translates them for each model: which level, how many tokens at most, how many seconds at most. If a model has no such setting, we choose another model or change the instruction. When a new model comes, only the table changes.

### 2) Policy

Checks that no one can skip: what the user's plan includes, how much is left today, and how full the system is. At full load, "deep" may wait in line or be offered as "balanced now, or deep in 2 minutes". **Tell the user when you lower it.** Doing it secretly destroys trust.

### 3) Automatic

A small, quick model looks at the question and guesses how hard it is. It must take only some milliseconds and cost almost nothing. A simple version uses clues: length, code or numbers in the text, words like "prove" or "compare", attached files, and whether the user just said "that was wrong".

**The two mistakes are not equally bad.** Thinking too much wastes money. Thinking too little gives a wrong answer that looks right. So when unsure, go one level up.

### 4) Second attempt

Start with little effort, check, and go deeper only if needed. This works well where checking is cheap: code has tests, numbers can be recalculated, a form has rules.

```python
import random

random.seed(3)
COST = {"quick": 500, "deep": 8500}
CHANCE = {("easy", "quick"): 0.97, ("easy", "deep"): 0.98,
          ("hard", "quick"): 0.40, ("hard", "deep"): 0.85}
questions = ["easy"] * 80_000 + ["hard"] * 20_000


def attempt(kind, level):
    return random.random() < CHANCE[kind, level]


def always(level):
    return sum(attempt(q, level) for q in questions), COST[level] * len(questions)


def quick_then_deep():                 # possible when an answer can be checked
    good = cost = 0
    for q in questions:
        cost += COST["quick"]
        ok = attempt(q, "quick")
        if not ok:
            cost += COST["deep"]
            ok = attempt(q, "deep")
        good += ok
    return good, cost


for name, (good, cost) in {"always quick": always("quick"), "always deep": always("deep"),
                           "quick, then deep": quick_then_deep()}.items():
    print(f"{name:<17} right: {good / len(questions):.1%}   tokens per question: {cost / len(questions):,.0f}")
```

```txt
always quick      right: 85.7%   tokens per question: 500
always deep       right: 95.3%   tokens per question: 8,500
quick, then deep  right: 98.1%   tokens per question: 1,723
```

The chances in this example are invented, to show the mechanism. With a reliable check, the third way is both better and about five times cheaper than always thinking deeply. **Without** a reliable check it does not work, because you do not know which answers to repeat.

---

## Effects on the servers

Long thinking occupies a place on the graphics card for a long time. If short and long questions share a machine, the short ones wait.

- **Separate pools** for quick and deep, with borrowing when one is empty
- **Limit deep requests per user**, not only per day but also at the same time
- **Count tokens, not requests,** including thinking tokens
- **Cancel means stop.** If the user closes the page, stop on the card too. Otherwise the most expensive answers are produced for nobody

How such servers work inside is on the page [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale).

---

## What the user sees

- A sign of life at once: "Thinking...", then short summaries of the steps
- The time so far, and a **stop** button, and "answer now with what you have"
- For very long work: a job that continues without the page, and a notification

Do not show the raw notes as the reason for an answer. They can be wrong, may contain things that should not be shown, and do not always tell why the model really decided.

---

## Did it help?

More thinking is not always better. On easy tasks it changes nothing, and sometimes a model thinks itself away from the right answer. So measure for **each kind of task**:

1. Take 200 real questions of one kind, with known good answers
2. Run all levels, several times each
3. Draw quality against cost
4. Choose the point where the curve gets flat

Repeat this for each new model. The old "high" may be the new "medium".

---

## When things go wrong

| Problem | What to do |
| --- | --- |
| The answer is empty | Thinking used up the token limit. Reserve room for the answer, or raise the limit |
| Time limit reached | Return what is there and mark it, or offer to continue as a background job |
| The classifier is down | Use "balanced" for everybody. Never block the answer |
| Costs jump overnight | Alarm on tokens per question for each level, not only on the total |

---

## Deep dive (interview Q&A)

<toggle>
Why not always use the highest level?

Cost, waiting time and capacity. For "translate this sentence" the user gets the same result 20 seconds later and at many times the price. And the card is busy for others meanwhile.
</toggle>

<toggle>
Larger model or more thinking?

They repair different things. Thinking helps with many dependent steps: maths, planning, finding a bug. A larger model helps with knowledge and with understanding unclear wishes. Test both on your tasks. Often a small model with some thinking beats a large one without, and sometimes not.
</toggle>

<toggle>
How do you pay for tools during thinking?

An agent thinks, uses a tool, and thinks again. Give one budget for the **whole task**, not for each round. Otherwise twenty rounds use twenty budgets. See [Design a Coding Agent (CLI)](/wiki/system-design/design-a-coding-agent-cli).
</toggle>

<toggle>
Can you cache thinking?

The beginning of the prompt can be cached as always. The notes themselves belong to one question. For repeated questions, store the finished answer, if it does not depend on the user or on time.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Knows the exchange of quality, time and cost, offers levels, sets limits |
| Senior | Own words mapped per model, automatic choice, separate pools, honest display |
| Staff | Quality curve per task, second attempt with a check, capacity planning, policy under load |

---

## Interview cheatsheet

- "Thinking tokens cost like answer tokens, and the user waits for them"
- Effort is a hint, the token limit is a wall
- When unsure, one level up, because a wrong answer looks right
- Quick first, deep only if a check fails
- Separate pools, cancel all the way to the card
- Measure per kind of task, again for each model

Source: [OpenAI: Reasoning models](https://developers.openai.com/api/docs/guides/reasoning.md)
