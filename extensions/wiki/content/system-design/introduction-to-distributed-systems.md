---
title: "Introduction to Distributed Systems"
slug: "introduction-to-distributed-systems"
section: "Domain Knowledge"
group: "Distributed Systems"
order: 3004
icon: "🎇"
cover: "https://images.unsplash.com/photo-1494232410401-ad00d5433cfa"
coverPosition: "50%"
---

<callout icon="✉️" color="blue_bg">
**A distributed system is a group of machines that only have letters, and still have to look like one.**

- No answer does not mean "failed". It means "I do not know"
- Something is always half broken
- No common memory, and no common clock
</callout>

<table-of-contents />

---

## In plain words

You organise a party with four friends, only by letters.

You write to Ravi: "Please bring the cake." No answer. What does that mean?

- Your letter got lost
- Ravi is ill
- He has long been baking, and **his answer** got lost
- He will answer tomorrow

You **cannot tell**. If you ask Meera to bring a cake too, there may be two. If you do nothing, there may be none.

Several computers that work together have exactly this problem, thousands of times a second. A **distributed system** is a group of independent machines that only have letters (messages) and should still look like **one**.

---

## Why do it at all?

1. **Too much for one machine**
2. **One may fail** and the rest continue
3. **Near the people:** light needs time. Mumbai to New York and back takes about 200 ms

If you do not need any of the three, use one machine. That is not a joke: it saves you everything on this page.

---

## Four things that are different

![What you can rely on in one machine is missing between machines](sd-distsys-four.svg)

### 1) The network is not reliable

Messages can be lost, late, doubled, or in the wrong order. And silence has many reasons, see the cake.

```python
class Bank:
    def __init__(self):
        self.charged, self.up = 0, True

    def charge(self):
        if not self.up:
            raise ConnectionError
        self.charged += 1
        return "ok"


def call(bank, lose_request=False, lose_answer=False):
    """What the shop sees when it waits for two seconds."""
    if lose_request:
        return "no answer"
    try:
        answer = bank.charge()
    except ConnectionError:
        return "no answer"
    return "no answer" if lose_answer else answer


down = Bank()
down.up = False
for what, bank, kw in [("request lost", Bank(), {"lose_request": True}),
                       ("bank is down", down, {}),
                       ("answer lost", Bank(), {"lose_answer": True})]:
    print(f"{what:<13} the shop sees: {call(bank, **kw)!r:<12} really charged: {bank.charged}")
```

```txt
request lost  the shop sees: 'no answer'  really charged: 0
bank is down  the shop sees: 'no answer'  really charged: 0
answer lost   the shop sees: 'no answer'  really charged: 1
```

Three times the same picture for the shop. But once the customer has paid. **A timeout does not mean "failed". It means "I do not know".**

This is the most important sentence of the page. From it follow: repeating must be harmless, or you must be able to ask.

### 2) Half of it can fail

In one computer everything runs or nothing. Here the payment works, the stock service is away, and the email comes an hour later. "Half broken" is the **normal state**: with 1,000 machines, something is always broken.

### 3) No common memory

One machine changes a value, and the others only find out when a letter arrives. Until then, they have the old one. If two change the same thing at the same time, there are two truths.

### 4) No common clock

Each machine has its own clock, and they differ by milliseconds, sometimes by seconds. So "14:00:00.005 comes after 14:00:00.003" is **not** certain if the two times come from different machines. Whoever decides "the later one wins" by clock sometimes throws away the newer change.

(What can be done instead: numbers that count up with each message. In the CS wiki: [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers).)

---

## The mistakes in thinking

Engineers at Sun wrote down in the 1990s what beginners silently assume. All of it is wrong:

- The network is reliable
- It takes no time
- It is infinitely wide
- It is secure
- Its structure does not change
- One person is responsible for all of it
- Sending costs nothing
- Everything in it is the same

Read them as a checklist for a design: what happens if this one is not true?

---

## What people have come up with against it

| Problem | Answer | Page |
| --- | --- | --- |
| No answer | Time limits, repeating, numbers against doubles | [Failure Handling Patterns](/wiki/system-design/failure-handling-patterns) |
| Copies differ | Decide what readers may see | [Consistency Models](/wiki/system-design/consistency-models) |
| The network is cut in two | Decide: refuse, or answer possibly wrongly | [CAP Theorem & PACELC](/wiki/system-design/cap-theorem-pacelc) |
| Who is the boss? | Vote by majority | [Consensus](/wiki/system-design/consensus) |
| Several services must fit together | Agree beforehand, or make good afterwards | [Distributed Transactions](/wiki/system-design/distributed-transactions) |
| Who still lives? | Regular signs of life (*heartbeats*) | [Failure Handling Patterns](/wiki/system-design/failure-handling-patterns) |

This is also a sensible order for reading.

---

## Is Ravi dead, or only slow?

Every machine sends "I am here" every second. If nothing comes for ten seconds, the others consider it dead. But it may only have been busy tidying up its memory, wakes up, and believes it is still the boss.

You can **never** be certain. You can only make sure that a mistake does no harm: whoever is considered dead must not change anything any more, even if he comes back. This is done with a number that goes up with each change of boss, and old numbers are refused (*fencing*).

---

## Common mistakes

- Treating a call over the network like a normal function
- Timeout means failed, so do it again, and the customer pays twice
- Deciding by clock time who was first
- Distributed because it looks more modern

---

## Deep dive (interview Q&A)

<toggle>
Can two machines ever be sure that both know the same thing?

Not with certainty if messages can be lost. A says "attack at 6", B confirms. Does A know that B knows? Yes. Does B know that its confirmation arrived? No. Another confirmation only moves the problem. (It is known as the *two generals' problem*.) In practice you live with "very probably" and with repeats that do no harm.
</toggle>

<toggle>
Is a normal web app with one server and one database already distributed?

Yes, a little: browser, server and database are three machines. "The user clicks twice because no answer came" is exactly the cake problem. So the rules on this page already help there.
</toggle>

<toggle>
How do you find errors in such a system?

Every request gets a number at the entrance, and everyone writes it into their logs. So you can follow the way through ten services. See [Observability](/wiki/system-design/observability).
</toggle>

---

## Interview cheatsheet

- "Timeout means I do not know"
- Four differences: network, half failures, no common memory, no common clock
- With 1,000 machines one is always broken
- For each problem name the answer: repeat harmlessly, majority, fencing
- First ask whether one machine is enough
