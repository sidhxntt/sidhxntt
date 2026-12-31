---
title: "Prompting"
slug: "prompting"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7042
icon: "✍️"
cover: "https://images.unsplash.com/photo-1601415104543-6f2d703a21d1"
coverPosition: "50%"
---

<callout icon="💬" color="green_bg">
<b>A prompt is everything the model gets to see. It cannot ask what you meant, so write down what a clever stranger would need to know.</b>

- Say <b>what</b>, <b>for whom</b>, <b>in what form</b>, and what to do if something is missing
- <b>Examples</b> work better than long descriptions
- Test a prompt like code: with a fixed set of cases, not with one lucky try
</callout>


<table-of-contents />

---

## In plain words

A new temp arrives in the office. She is well read, quick and polite, and knows nothing about your company. You put a note on her desk: "Do something about the letter."

She will do something. Whether it is what you wanted is a matter of luck.

A better note: "Please reply to the attached complaint. The customer is a regular. We apologise and offer a refund, not a voucher. At most 120 words, friendly, no legal phrases. If the order number is missing, ask for it."

The model is this temp. And every morning she has forgotten everything.

Where the comparison stops: the temp would come and ask if two sentences contradict each other. The model usually just picks one.

---

## The parts of a good prompt

![Six building blocks](cs-prompt-parts.svg)

| Part | Question | Example |
| --- | --- | --- |
| Role | In what capacity? | "You check invoices for a wholesaler." |
| Task | What exactly? | "Find positions with a wrong tax rate." |
| Context | What do you need to know? | Rules, tables, the text itself |
| Examples | What does good look like? | Two or three pairs of input and output |
| Format | In what form? | "JSON with the fields..." |
| Fallback | And if it does not work? | "If the rate is not in the table, write unknown." |

The <b>fallback</b> is forgotten most often. Without it the model invents something, because an empty answer looks like a mistake: [Hallucination](/wiki/computer-science/hallucination).

### Before and after

```text
Before:  Summarise this meeting.

After:   Below are the minutes of a meeting, between <minutes> and </minutes>.
         Write for somebody who was not there.
         1. Decisions, each in one sentence, with the person responsible.
         2. Open questions.
         Leave out greetings and small talk. If no person was named, write "nobody named".
         <minutes> ... </minutes>
```

Marks such as <code>&lt;minutes&gt;</code> help the model to tell your instructions from the material. They are not a protection against attacks, however: [AI Safety Basics](/wiki/computer-science/ai-safety-basics).

---

## Showing instead of describing

- <b>Zero-shot:</b> only the task.
- <b>Few-shot:</b> the task plus some solved examples.

The model recognises the pattern and continues it. Good examples cover the <b>difficult</b> cases, not three easy ones. And they should differ: if all three examples have the answer "yes", you will get a lot of yes.

```py
def prompt(task, examples, new):
    parts = [task, ""]
    for given, wanted in examples: parts += [f"Message: {given}", f"Category: {wanted}", ""]
    return "\n".join(parts + [f"Message: {new}", "Category:"])
print(prompt("Sort each message into exactly one category: invoice, delivery, other.",
    [("Where is my parcel?", "delivery"), ("The amount is wrong AND the box was open", "invoice"), ("Do you have jobs?", "other")], "I was charged twice"))
```

Output:

```text
Sort each message into exactly one category: invoice, delivery, other.

Message: Where is my parcel?
Category: delivery

Message: The amount is wrong AND the box was open
Category: invoice

Message: Do you have jobs?
Category: other

Message: I was charged twice
Category:
```

The second example settles a borderline case: if both apply, the invoice counts. In words that would have taken a paragraph.

---

## Let it think first

Ask a person what 17 × 24 is, and demand the answer within a second. Then give them paper.

A model writes token by token. If the answer has to come first, it must be right at once. If it may write down steps, each step becomes material for the next. In 2022 it was shown that this <b>chain of thought</b> clearly improves tasks with several steps, in sufficiently large models.

- Ordinary models: "Work it out step by step, then give the result on the last line."
- <b>Reasoning models</b> do this by themselves, before they answer. There you should <b>not</b> prescribe the steps. State the goal and the conditions, and give them time.

The steps written down are plausible, but not a guaranteed look inside. The real calculation may have gone differently.

### Ask several times

For important questions you can ask five times and take the most frequent answer (<b>self-consistency</b>). Why does that help?

```py
from math import comb
def majority(p, n): return sum(comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(n // 2 + 1, n + 1))
print("right each time   3 asked   5 asked   15 asked")
for p in (.4, .6, .7, .8): print(f"{p:>14.0%} {majority(p, 3):>9.0%} {majority(p, 5):>9.0%} {majority(p, 15):>10.0%}")
```

Output:

```text
right each time   3 asked   5 asked   15 asked
           40%       35%       32%        21%
           60%       65%       68%        79%
           70%       78%       84%        95%
           80%       90%       94%       100%
```

Look at the first row: if the model is usually wrong, the majority makes it <b>worse</b>. And the calculation assumes that the errors are independent. In reality the same model tends to make the same mistake.

---

## Machine-readable answers

If a program is to continue with the answer, prose is of no use. Ask for JSON with a fixed schema. Most providers can <b>force</b> the form by now (structured output): tokens that would break the schema cannot be chosen at all.

But the right form does not mean the right content. So check:

```py
import json
def check(answer):
    try: d = json.loads(answer)
    except json.JSONDecodeError as e: return f"not JSON ({e.msg})"
    if set(d) != {"customer", "amount", "currency"}: return f"wrong fields: {sorted(d)}"
    if not isinstance(d["amount"], (int, float)) or d["amount"] <= 0: return "amount makes no sense"
    return "ok" if d["currency"] in ("EUR", "USD", "INR") else f"unknown currency {d['currency']}"
for a in ('Sure! Here is the JSON: {"customer": "Asha"}', '{"customer": "Asha", "total": 12}', '{"customer": "Asha", "amount": -5, "currency": "EUR"}', '{"customer": "Asha", "amount": 12.5, "currency": "EUR"}'):
    print(f"{check(a):<45} {a[:58]}")
```

Output:

```text
not JSON (Expecting value)                    Sure! Here is the JSON: {"customer": "Asha"}
wrong fields: ['customer', 'total']           {"customer": "Asha", "total": 12}
amount makes no sense                         {"customer": "Asha", "amount": -5, "currency": "EUR"}
ok                                            {"customer": "Asha", "amount": 12.5, "currency": "EUR"}
```

If the check fails, send the model its answer and the error message, and let it try once more. Then stop, and hand the case to a person.

---

## The controls beside the text

| Setting | Effect |
| --- | --- |
| Temperature | 0 = nearly always the most probable word. Higher = more varied. For facts and extraction low, for ideas higher |
| Maximum length | Cuts off hard, even in the middle of a sentence |
| Stop signs | End as soon as a certain text appears |

How that works inside is explained in [How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you). Temperature 0 does not guarantee the same answer every time.

---

## A prompt is software

1. Collect 20 to 50 real cases with the desired result, including nasty ones.
2. Measure: how many does the current prompt get right?
3. Change <b>one</b> thing. Measure again.
4. Keep versions, as you do with code.
5. Test again after every change of model. A prompt that shone with the old one can fail with the new one.

How to measure: [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models).

### Order and cost

Put what stays the same at the <b>beginning</b> (rules, examples) and what changes at the <b>end</b>. Many providers then store the first part and charge less for it. In very long prompts things in the middle are more easily overlooked, so repeat the actual question at the end.

---

## Prompt, retrieval or training?

| Problem | Remedy |
| --- | --- |
| It does not understand what I want | A better prompt |
| It does not know our documents | Put the right passages into the prompt: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag) |
| It should always have the same style or format, over millions of requests | [Fine-Tuning and LoRA](/wiki/computer-science/fine-tuning-and-lora) |
| It should do something and not just talk | Tools: [Building an Enterprise AI Agent](/wiki/system-design/building-an-enterprise-ai-agent) |

In this order. A prompt is changed in a minute.

---

## Common mistakes

- <b>Only prohibitions.</b> "Do not write long sentences" is weaker than "At most 15 words per sentence".
- <b>Contradictions:</b> "be brief" at the top, "explain in detail" at the bottom.
- <b>Magic spells.</b> Threats, promises of a tip and capital letters were tricks for old models. Clarity lasts longer.
- <b>One successful try</b> taken as proof.
- <b>Passwords or personal data in the prompt.</b> Everything in it can come out again.

---

## Deep dive (interview Q&A)

<toggle>
What is few-shot prompting?

You put a few solved examples into the prompt. The model recognises the pattern and applies it to the new case, without any training.
</toggle>

<toggle>
Why does chain of thought help?

Each step written down becomes input for the next. The model does not have to produce the result in one go.
</toggle>

<toggle>
How do you get reliable JSON?

With a schema that the provider enforces, plus a check of the content in your own code and a limited number of repeats.
</toggle>

<toggle>
How do you know that a prompt is better?

From a fixed set of cases and a measured hit rate, not from a single answer.
</toggle>

<toggle>
When is prompting no longer enough?

If knowledge is missing, you add documents. If the behaviour must be uniform at a large scale, you consider fine-tuning.
</toggle>

---

## Interview cheatsheet

- Role, task, context, examples, format, fallback.
- Examples for the borderline cases.
- Think first, answer at the end. Leave reasoning models to it.
- Force the form, check the content.
- Fixed at the front, changing at the back.

## Where this leads

- [Building an Enterprise AI Agent](/wiki/system-design/building-an-enterprise-ai-agent): prompts, tools and loops in a system
- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): what long prompts cost
- [Evaluating AI Models](/wiki/computer-science/evaluating-ai-models): measuring instead of guessing

Sources: [Chain-of-thought paper](https://arxiv.org/abs/2201.11903). The programs were run in Python. No model was called, the sample prompts are patterns.
