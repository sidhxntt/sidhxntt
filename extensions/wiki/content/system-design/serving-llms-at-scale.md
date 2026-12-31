---
title: "Serving LLMs at Scale"
slug: "serving-llms-at-scale"
section: "Domain Knowledge"
group: "AI Systems"
order: 3032
icon: "⚡"
cover: "https://images.unsplash.com/photo-1668605186805-c7eb9e09a93e"
coverPosition: "50%"
---

<callout icon="🔥" color="purple_bg">
**One unbelievably expensive stove. How do you cook for as many guests as possible at once, without anybody waiting too long?**

- Reading the question and writing the answer are two kinds of work
- It is not computing power that runs out first, but room for notes
- Boarding at any time and reusing the same beginning bring the most
</callout>

<table-of-contents />

---

## In plain words

Imagine a restaurant with a single, unbelievably expensive stove. It costs as much as a car every month, whether something is on it or not.

If the chef only ever cooks one dish at a time, you go bankrupt. So everything revolves around one question: **how do you cook for as many guests as possible at the same time, without anybody waiting too long?**

The stove is the graphics card (GPU), the guests are people asking questions to a language model. And one more special feature: the chef has to remember **everything that was said** for each guest, on a small worktop next to the stove. It is not the stove that is full first, but the **worktop**.

How a language model produces its answer word by word is explained on [How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you), and why graphics cards are used, on [GPUs: Why AI Runs on Them](/wiki/computer-science/gpus-why-ai-runs-on-them). Here it is about operating it for many people.

---

## Reading and writing are two kinds of work

![First read everything at once, then write word by word](sd-serve-two.svg)

| | Reading the question (*prefill*) | Writing the answer (*decode*) |
| --- | --- | --- |
| What happens | The whole question at once | One word (token) after another |
| Limited by | Computing power | How fast memory can be read |
| The user notices it as | Time to the **first** word (TTFT) | How **smoothly** the text flows (ITL) |

These two get in each other's way all the time. Keep the separation in mind, almost all techniques on this page come from it.

---

## The worktop: why memory is full first

For each new word, the model has to look at **all previous ones**. If it calculated everything anew each time, it would take forever. So it writes down intermediate results for each word. This notepad is called the **KV cache**.

How large is it? Let's calculate for a medium-sized open model (Llama 3 with 8 billion parameters):

```python
layers, kv_heads, head_size, bytes_per_number = 32, 8, 128, 2
per_word = 2 * layers * kv_heads * head_size * bytes_per_number
print(f"notepad per token: {per_word / 1024:.0f} KB")

card, weights, reserve = 24, 16, 2                       # GB: card, the model itself, other things
room = (card - weights - reserve) * 1e9
for length in (500, 2_000, 8_000, 32_000):
    print(f"conversation of {length:>6,} tokens: {per_word * length / 1e9:5.2f} GB -> room for {int(room / (per_word * length)):>3} at the same time")
```

```txt
notepad per token: 128 KB
conversation of    500 tokens:  0.07 GB -> room for  91 at the same time
conversation of  2,000 tokens:  0.26 GB -> room for  22 at the same time
conversation of  8,000 tokens:  1.05 GB -> room for   5 at the same time
conversation of 32,000 tokens:  4.19 GB -> room for   1 at the same time
```

A card that costs more than a motorbike, and with long conversations there is room for **five people**. That is the core of the problem. Not computing power, but room for notes.

---

## The structure

![Flow diagram: Users, Entrance: who, and how many tokens?, Distributor: who knows this beginning?, Card 1, Card 2, Answer, word by word, Queue length, memory, More or fewer cards](diagram:flow-a39b5bd96cd9.svg)

- **Entrance:** limits by **tokens**, not by requests. One request can have 10 words or 100,000
- **Distributor:** sends the same beginning to the same card (see below), unless it is overloaded
- **On the card** runs a ready-made program such as vLLM, SGLang or TensorRT-LLM. Nobody writes this himself
- **The answer** flows out word by word through an open line (SSE). Then waiting feels much shorter

---

## The tricks, from the most important to the special ones

### 1. A bus that you can board at any time

**In the past:** you wait until eight guests are there, cook for all, and only when the **last** one is finished do the next eight come. If seven wanted a short answer and one a novel, seven places stay empty for a long time.

**Today:** after **every single word** you look: who is finished? Out. Who is waiting? In. This is called *continuous batching*.

```python
import random

random.seed(7)
answers = [random.choice([20, 30, 50, 80, 600]) for _ in range(64)]          # words per answer, some are long
SEATS = 8


def wait_for_all(work):
    steps = used = 0
    for i in range(0, len(work), SEATS):
        group = work[i:i + SEATS]
        steps += max(group)
        used += sum(group)
    return steps, used / (steps * SEATS)


def board_anytime(work):
    queue, seats, steps, used = list(work), [], 0, 0
    while queue or seats:
        while queue and len(seats) < SEATS:
            seats.append(queue.pop(0))
        steps, used = steps + 1, used + len(seats)
        seats = [s - 1 for s in seats if s > 1]
    return steps, used / (steps * SEATS)


for name, f in (("wait for the whole group", wait_for_all), ("board at any time", board_anytime)):
    steps, full = f(answers)
    print(f"{name:<26} {steps:>5} steps, seats {full:.0%} full")
```

```txt
wait for the whole group    4800 steps, seats 34% full
board at any time           2010 steps, seats 82% full
```

![Every free seat is money thrown away](sd-serve-batch.svg)

The same card, the same work, finished in less than half of the time.

### 2. Loose sheets instead of reserved notebooks

You don't know how long an answer will be. If you reserve a thick notebook for each guest to be on the safe side, the worktop is full, and most pages stay empty. Better: **loose sheets** of 16 tokens each, and only take one when needed. This is what vLLM calls *PagedAttention*. The idea comes from the memory management of operating systems.

### 3. The same beginning only once

Very many requests begin the same way: "You are a friendly assistant of the company ..." Three pages of rules, the same for everybody. So calculate the notes for them **once** and use them again (*prefix caching*).

<callout icon="✅" color="green_bg">
<b>That is why the order in the prompt is a question of money.</b> What always stays the same goes to the front. What changes goes to the back. If the current time is on the first line, nothing behind it can be reused.
</callout>

### 4. Portioning long questions

Somebody pastes in a book. While the card is reading it, all others get no new word for two seconds, and their text freezes. So read the book **in portions**, and in between let the others go on writing (*chunked prefill*).

### 5. Coarser numbers

Instead of 16 bits per number, 8 or 4. The model becomes half or a quarter as large, and quicker as well, because less has to be read from memory. The price: it can become a little worse. Test it **with your own tasks** (*quantisation*).

### 6. Guess ahead

A small, quick helper suggests the next four words. The large model checks all four **in one go**. If three are right, you have won three for the price of one. The result stays the same as without a helper. Useful if few users are there. If the card is already full, it hardly brings anything (*speculative decoding*).

### 7. Two kitchens

Reading and writing on **different** cards, and in between hand over the notes. Then each can be enlarged by itself. Worthwhile for very large systems, because the handing over takes work.

---

## If one card is not enough

| Way | What is divided | When |
| --- | --- | --- |
| **Copies** | Nothing, each card has the whole model | It fits, but there are many users |
| **Divide each layer** | Several cards calculate one layer together | The model does not fit on one card |
| **Divide by layers** | Card 1 does layers 1 to 40, card 2 the rest | It does not even fit into one machine |

The second way needs very fast connections between the cards, because after each layer they have to talk to each other. So keep it within one machine.

---

## What do you measure?

| Number | Who is interested |
| --- | --- |
| Time to the first word (p95) | Everybody who chats |
| Time between two words (p95) | Everybody who reads along |
| Words per second and card | Whoever pays the bill |
| **How many requests per second stay within the promise?** | You. This is the honest number (*goodput*) |
| Queue, occupied notepad | The one who decides about more cards |

**The eternal exchange:** more guests at the same time = cheaper per guest, but everybody waits longer. So first set the promise ("first word within one second, 95 of 100 times"), and then put in as many guests as possible until it is just kept.

And a guide for smoothness: people read about four to six words per second. Faster than twice that, nobody notices.

---

## Common mistakes

- **Looking at "GPU utilisation".** It shows 100% even with a single user. It only says that *something* is running
- **Limiting by requests** instead of tokens
- **No maximum length for answers.** One endless answer occupies a place for minutes
- **Accepting everybody.** If the notepad is full, some have to be interrupted and calculated anew later. It is better to say "please wait a moment" beforehand
- **Starting new cards only when it is burning.** Loading the model takes minutes

---

## Deep dive (interview Q&A)

<toggle>
By what do you decide that more cards are needed?

By the length of the queue and by how full the notepad is. Not by utilisation (see above). And because starting takes minutes: always keep some running in reserve, and keep the model on the local disk so that it does not have to come over the network first.
</toggle>

<toggle>
A card fails in the middle of an answer.

The notes are gone, but the words already sent are not. So: question + answer so far to another card, and it goes on writing from there. The user notices a short pause.
</toggle>

<toggle>
How do you bring in a new version of the model?

Like a risky release: first let it run along with a copy of the requests, then compare with a fixed set of questions, then 1%, 10%, all. A new model is **new behaviour**, even if it is "better". So customers who build on it can stay on a fixed version. → [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations)
</toggle>

<toggle>
Rent by the word, or own cards?

**Rent** (a finished API): with little or strongly fluctuating use, and at the beginning always. **Own ones:** if they are well used around the clock, data must not leave the house, or it is your own model.

Do the sum honestly: a card that is only busy during the day costs twice as much per word. And somebody has to look after it.
</toggle>

<toggle>
One customer sends 90% of all requests.

A limit in tokens per minute and customer, queues per customer that take turns, and different promises: whoever is chatting comes first, whoever processes a million documents at night comes afterwards and pays less. Same idea as on [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas).
</toggle>

---

## Interview cheatsheet

- Separate reading (first word) and writing (flow) in the first minute
- The notepad is full first, not the computing power. Calculate it
- Board at any time, loose sheets, same beginning only once
- The constant part of the prompt to the front
- Limit by tokens, enlarge by queue
- Loading takes minutes, so keep a reserve
- A complete example: [Design ChatGPT](/wiki/system-design/design-chatgpt)

Source: [vLLM, how the engine works inside](https://vllm.ai/blog/anatomy-of-vllm)
