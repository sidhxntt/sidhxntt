---
title: "Decision Support Systems"
slug: "decision-support-systems"
section: "Data Mining & Spark"
group: "Data Mining"
order: 8011
icon: "🧑‍✈️"
cover: "https://images.unsplash.com/photo-1644585587551-85377778d375"
coverPosition: "50%"
---

<callout icon="🧑‍✈️" color="yellow_bg">
<b>A decision support system calculates and shows. The decision is made by a person. It answers "what happens if?", not "do this".</b>

- Three parts: <b>data</b>, <b>model</b>, <b>interface</b>
- Good for <b>half-structured</b> questions: part can be calculated, part needs judgement
- Never show just one number. Show how <b>shaky</b> it is
</callout>


<table-of-contents />

---

## In plain words

The <b>navigation device</b> in the car. It knows the map (data), calculates routes (model) and shows them on a screen (interface). It says: "This way 40 minutes, that way 45, but without a motorway." You know that the children need a break in half an hour. <b>You</b> decide.

If you turn off somewhere else, it does not argue. It calculates again.

Where the comparison stops: at the end the device knows whether you have arrived. With most business decisions nobody knows how the other way would have ended.

---

## Which decisions?

| Kind | Example | Who |
| --- | --- | --- |
| <b>Structured</b>: clear rule | Reorder when fewer than 20 are left | A program, by itself |
| <b>Half-structured</b>: calculating <b>and</b> weighing up | Where do we open the next branch? | <b>Person with a DSS</b> |
| <b>Unstructured</b>: hardly anything calculable | Do we want to become a different kind of company? | People. At most information helps |

---

## What it consists of

![Data, model, conversation](cs-dss-parts.svg)

- <b>Data:</b> your own and external, old and fresh. Often from a data warehouse: [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics).
- <b>Model:</b> from a simple formula to a simulation.
- <b>Interface:</b> turning wheels, seeing at once what changes.
- Sometimes <b>knowledge</b> in addition: rules of experts, documents, today also a language model.

Depending on what is in the foreground, one speaks of data-driven, model-driven, knowledge-driven, document-driven or communication-driven systems.

---

## The process

1. <b>Define the question.</b> What exactly is being decided, by when, by whom?
2. <b>Collect data.</b>
3. <b>Clean and bring together</b>: [Data Wrangling and Web Scraping](/wiki/computer-science/data-wrangling-and-web-scraping)
4. <b>Analyse</b>
5. <b>Build a model</b>
6. <b>Show</b>
7. <b>Play:</b> what if?
8. <b>Decide</b> (the person)
9. <b>Implement</b>
10. <b>Check afterwards:</b> did it happen as thought? Back to 5

Step 10 is almost always left out. And yet it is the only one from which one learns.

---

## A small one, really built

A bakery wants to open a second branch. Rent 2,500 a month, one person costs 3,200, each customer brings 6.50, of which 60% remain after ingredients.

### Question 1: from when is it worth it?

```py
def profit(customers, price=6.5, margin=.6, rent=2500, staff=3200, days=26): return customers * days * price * margin - rent - staff
need = (2500 + 3200) / (26 * 6.5 * .6); print(f"break-even at {need:.0f} customers a day")
print("what if ...", {f"{c} customers": round(profit(c)) for c in (40, 60, 80)}, "| 80 and rent 3,500:", round(profit(80, rent=3500)))
```

Output:

```text
break-even at 56 customers a day
what if ... {'40 customers': -1644, '60 customers': 384, '80 customers': 2412} | 80 and rent 3,500: 1412
```

### Question 2: which wheel matters most?

Turn each one by 10% and see what happens (<b>sensitivity</b>):

```py
base = profit(70); print(f"starting point: 70 customers, profit {base:.0f}")
for k, v in {"customers": 70, "price": 6.5, "margin": .6, "rent": 2500, "staff": 3200}.items():
    a = {"customers": 70, k: v * 1.1}; print(f"  {k:<10} +10% -> {profit(**a) - base:+6.0f}")
```

Output:

```text
starting point: 70 customers, profit 1398
  customers  +10% ->   +710
  price      +10% ->   +710
  margin     +10% ->   +710
  rent       +10% ->   -250
  staff      +10% ->   -320
```

So 10% less rent helps about as much as two or three more customers a day. That tells you where to put your effort. How to get the customers, the table does not say.

### Question 3: how sure is that?

Nobody knows the number of customers. So do not put in one number, but a <b>range</b>, and play it through 20,000 times (<b>simulation</b>):

```py
import numpy as np
rng = np.random.default_rng(1); n = 20_000; c = rng.normal(70, 15, n).clip(0); p = rng.triangular(5.5, 6.5, 7.5, n); r = profit(c, price=p)
print(f"on average {r.mean():.0f} a month, but in 8 of 10 cases between {np.quantile(r, .1):.0f} and {np.quantile(r, .9):.0f}"); print(f"probability of a loss: {(r < 0).mean():.0%}")
```

Output:

```text
on average 1379 a month, but in 8 of 10 cases between -606 and 3400
probability of a loss: 19%
```

![One number deceives, a range is honest](cs-dss-simulation.svg)

"We earn 1,400 a month" and "in every fifth case we lose money" come from the <b>same</b> model. Whoever only gets to see the first will decide differently.

---

## Several goals at the same time

Three places, four criteria. A <b>decision matrix</b> forces you to state your weights openly:

```py
places = {"station": {"customers": 9, "rent": 2, "parking": 1, "competition": 4}, "old town": {"customers": 7, "rent": 5, "parking": 3, "competition": 6}, "suburb": {"customers": 4, "rent": 9, "parking": 9, "competition": 8}}
def rank(w): return sorted(((sum(v[k] * w[k] for k in w) / sum(w.values()), p) for p, v in places.items()), reverse=True)
for who, w in (("customers are everything", {"customers": 8, "rent": 1, "parking": 1, "competition": 1}), ("balanced", {"customers": 4, "rent": 3, "parking": 1, "competition": 2})): print(f"{who:<26}", [f"{p} {s:.1f}" for s, p in rank(w)])
```

Output:

```text
customers are everything   ['station 7.2', 'old town 6.4', 'suburb 5.3']
balanced                   ['suburb 6.8', 'old town 5.8', 'station 5.1']
```

The winner depends on the <b>weights</b>. That is not a weakness, it is the point: now you argue about "how important is rent to us?" instead of about "I like the station". (Points: 10 = good for us, also with rent.)

And if there are clear limits (money, time, staff), a program can look for the <b>best</b> combination: <b>optimisation</b>.

```py
from scipy.optimize import linprog
r = linprog([-4, -6], A_ub=[[2, 5], [4, 3]], b_ub=[240, 270], bounds=[(0, None), (0, None)])                # bread brings 4, cake 6. Limits: kneading and baking minutes
print(f"{r.x[0]:.0f} breads and {r.x[1]:.0f} cakes bring {-r.fun:.0f}"); print("one more hour of kneading would bring", round(-r.ineqlin.marginals[0] * 60), "| one more hour of baking", round(-r.ineqlin.marginals[1] * 60))
```

Output:

```text
45 breads and 30 cakes bring 360
one more hour of kneading would bring 51 | one more hour of baking 34
```

The last line is often worth more than the solution: it says <b>which bottleneck</b> is worth widening.

---

## Related, but not the same

| | Question |
| --- | --- |
| <b>Report, dashboard</b> | What was? |
| <b>Prediction</b> | What will probably be? |
| <b>DSS</b> | What happens <b>if I</b> ...? |
| <b>Automatic decision</b> | Done already |

With language models the boundary becomes blurred: you can ask in words, and they put together the figures and reasons. They must then fetch the numbers from the real source and not make them up: [Hallucination](/wiki/computer-science/hallucination).

---

## People and machines

- <b>Automation bias:</b> people believe a computer even when they know better. A system should show <b>why</b>, and what speaks against it.
- <b>Rubber stamp:</b> if a person has to approve 200 suggestions an hour, he does not decide, he clicks.
- <b>Responsibility</b> stays with the person. In sensitive areas (loans, jobs, medicine) laws such as the GDPR and the EU AI Act demand that people can really intervene.
- <b>Values are not in the data.</b> The system does not know that you do not want to dismiss anyone.

---

## Common mistakes

- <b>Building first, asking afterwards</b> which decision it is about.
- <b>One number without a range.</b>
- <b>Decimal places that nobody can know.</b> "1,437.22 euros profit in three years."
- <b>Hidden weights.</b>
- <b>Turning the wheels until the desired result comes out.</b>
- <b>Never checking afterwards.</b>
- <b>Old data</b>, and nobody notices.

---

## Deep dive (interview Q&A)

<toggle>
What is a decision support system?

An interactive system of data, models and an interface which helps people with half-structured decisions, without taking them away.
</toggle>

<toggle>
What are its components?

Data management, model management, user interface, and optionally a knowledge base.
</toggle>

<toggle>
What is a what-if analysis?

Changing assumptions and seeing how the result changes.
</toggle>

<toggle>
What is a sensitivity analysis?

Examining systematically which input influences the result most.
</toggle>

<toggle>
What is the difference between a DSS and business intelligence?

BI shows above all what was and is. A DSS adds models and scenarios for a certain decision. The boundary is fluid.
</toggle>

<toggle>
What is automation bias?

Trusting an automatic suggestion too much, even when there are signs against it.
</toggle>

---

## Interview cheatsheet

- Data + model + conversation.
- Supports, does not replace.
- What if, sensitivity, simulation, optimisation.
- Range instead of a point.
- Lay the weights open.
- Check afterwards.

## Where this leads

- [KDD: From Raw Data to Knowledge](/wiki/computer-science/kdd-from-raw-data-to-knowledge): where the insights come from
- [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem): calculating with uncertainty
- [Regression: Predicting a Number](/wiki/computer-science/regression-predicting-a-number): predicting as a building block
- [OLTP (Transaction) or OLAP (Analytics)?](/wiki/system-design/oltp-transaction-or-olap-analytics): the store of data behind it

Sources: [Gorry and Scott Morton, "A Framework for Management Information Systems", 1971](https://sloanreview.mit.edu/article/a-framework-for-management-information-systems/), [SciPy, linear programming](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.linprog.html), [EU AI Act, human oversight](https://artificialintelligenceact.eu/article/14/).
