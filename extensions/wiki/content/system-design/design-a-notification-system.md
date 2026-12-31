---
title: "Design a Notification System"
slug: "design-a-notification-system"
section: "Real Use Cases"
group: ""
order: 4023
icon: "🔔"
cover: "https://images.unsplash.com/photo-1620928572438-075c466c48da"
coverPosition: "50%"
---

<callout icon="🔔" color="blue_bg">
**A post room with two counters: the telegram with the login code must never stand behind 20 million advertising leaflets.**

- Departments say what happened, the post room chooses the way
- Separate queues and separate workers for urgent things
- Providers fail, so a second way is part of the plan
</callout>

<table-of-contents />

---

## In plain words

A large company has a post room. Every department puts its letters there: "To Asha, her parcel is on its way." The post room knows the rest: does Asha prefer a letter or a phone call? Is she asleep right now? Is the postman ill today?

And above all there are **two counters**. At one, sacks with 20 million advertising leaflets are handed in. At the other, somebody comes running with a telegram: "Your code is 4711, valid for five minutes." If there were only one queue, the telegram would be waiting behind 20 million leaflets.

That is the whole task in one picture: **urgent things must never stand behind advertising.**

---

## What we are building

<columns>
<column>
### It must

1. Send via push, SMS, e-mail and within the app
2. Texts from templates, in several languages
3. Respect what the user wants, including at night
4. Mass sending and "tomorrow at 9"
5. For each message: did it arrive?
</column>
<column>
### And it should be

- **Codes** within 2 seconds
- **Nothing accepted** gets lost
- **Nothing twice**, as far as possible
- If SMS is down, **e-mail continues**
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> building our own SMS network, writing the advertising texts, choosing whom to advertise to.
</callout>

---

## Rough numbers

- 100 million messages a day = 1,160 a second on average
- One campaign to 20 million people in 30 minutes = **11,000 a second**
- 500 bytes each for the status: 50 GB a day, 90 days = 4.5 TB

So the peak is not determined by the day, but by the advertising department.

---

## The way of a message

![Two separate lanes from the entrance to the exit](sd-notify-lanes.svg)

### 1. Accept, and answer immediately

Check, store, say "202, will be done". The shop that sends "parcel is on its way" must not wait until some SMS provider in another country answers.

The caller says **what happened**, not how it should be sent:

```txt
POST /notifications
{"user": 7, "kind": "ORDER_SHIPPED", "data": {"order": 812}, "dedupe_key": "shipped-812"}
```

Whether this becomes a push or an e-mail is decided by the post room. Otherwise twenty departments would each have to know Asha's wishes.

### 2. Decide

In this order:

1. Have we already had this one? (`dedupe_key`)
2. Does she want this kind of message at all?
3. Which way? Push, otherwise e-mail
4. Is it night **where she lives**? Then until 8 o'clock
5. Has she already received three advertising messages today? Then no

**Codes and security warnings skip 2, 4 and 5.** Whoever wants to log in at three in the morning needs his code at three in the morning.

### 3. Into the right queue

Separate by urgency **and** by channel. And, often forgotten: **separate workers** as well. What use are two queues if the same ten workers are all busy with leaflets?

```python
def simulate(lanes, jobs):
    """lanes: which kinds a worker takes. jobs: (arrives, kind, takes). Returns the waiting time of the codes."""
    waits, clock = [], [0.0] * len(lanes)                # clock: when is this worker free again?
    for arrives, kind, takes in sorted(jobs):
        able = [i for i, l in enumerate(lanes) if kind in l]
        w = min(able, key=lambda i: clock[i])
        start = max(arrives, clock[w])
        clock[w] = start + takes
        if kind == "code":
            waits.append(start - arrives)
    return max(waits)


ads = [(0.0, "ad", 0.05)] * 20_000                       # the whole campaign arrives at once
codes = [(i * 0.5, "code", 0.05) for i in range(1, 60)]
print(f"20 workers for everything:            a code waits up to {simulate([{'code', 'ad'}] * 20, ads + codes):5.1f} s")
print(f"18 for advertising, 2 only for codes: a code waits up to {simulate([{'ad'}] * 18 + [{'code'}] * 2, ads + codes):5.1f} s")
```

```txt
20 workers for everything:            a code waits up to  49.5 s
18 for advertising, 2 only for codes: a code waits up to   0.0 s
```

Same number of people, only divided differently.

### 4. Send

Fill in the template, keep to the provider's speed limit, write down the attempt.

### 5. Did it arrive?

The providers report back later: accepted, delivered, address does not exist. **Learn from it:** an address that no longer exists, a phone that was uninstalled, are deleted. Otherwise mail providers soon regard you as a spammer.

---

## The tables

| Table | What is in it |
| --- | --- |
| Messages | Who, what kind, key against doubles (**unique**), urgency |
| Deliveries | Per channel: provider, state, number of attempts |
| Wishes | Per kind and channel: yes or no, quiet hours, time zone |
| Devices | Push addresses, last seen when |
| Templates | Per language and version |

Deliveries is by far the largest and is only ever appended to: a store for many writes, such as Cassandra or DynamoDB.

---

## 20 million at once

1. Divide the list of recipients into **portions of 1,000**
2. Each portion is **one** order in the slow queue
3. A worker unpacks it, checks the wishes, and sends in bundles
4. Tick off portion by portion. After a crash one portion begins again, not the whole campaign
5. **Spread it over time.** Not because of the sending, but because of the consequences: if 20 million people get "Sale!" at the same second, they all open the app at the same second. You would be attacking yourself

---

## Never twice?

Honestly: that **cannot be guaranteed**. The worker hands the SMS to the provider and crashes before he can write "done". The next one sends it again.

You can make it rare: note "I am about to send" beforehand, pass on a number of your own if the provider supports it, and with push a marker that lets the second replace the first on the phone. And think about which mistake is worse:

- **Code twice:** annoying. **No code:** he cannot get in. So rather twice
- **Advertising twice:** embarrassing. **Not at all:** nobody notices. So rather not at all

---

## When something fails

| Failure | What happens |
| --- | --- |
| SMS provider is slow | Only SMS gets stuck, the rest has its own queue |
| SMS provider is down | A fuse blows, traffic goes to the second provider |
| Short hiccup | Repeat with growing pauses, but only for errors that can pass |
| Code is already 6 minutes old | **Throw away.** A code that arrives too late only confuses |
| Still not after five attempts | Onto a separate pile, somebody looks at it |

→ [Failure Handling Patterns](/wiki/system-design/failure-handling-patterns)

---

## Within the app

First write into the user's **inbox** (a table), then, if he is online, a nudge through the open line. If he is offline, he reads the inbox when he opens the app.

The inbox is the truth, the nudge only a doorbell. If the bell does not ring, nothing is lost.

---

## Don't get on people's nerves

"Asha likes your picture." "Ben likes your picture." "Chitra ..." Thirteen times buzz.

Better: wait two minutes, then: *"Asha and 12 others like your picture."* And an upper limit per day and kind. Whoever overdoes it gets switched off, and then the important ones no longer arrive either.

---

## Deep dive (interview Q&A)

<toggle>
How does "tomorrow at 9" work?

Store the time, and an alarm clock moves what is due into the queue ([Design Job Scheduler](/wiki/system-design/design-job-scheduler)). 9 o'clock **in his time zone**. And check the wishes only at the moment of sending: he may have unsubscribed in the meantime.
</toggle>

<toggle>
How do you recognise a double when two services report the same thing?

With a key that describes the **event**, not the call: `shipped-812`. The database only accepts it once. More on [Idempotency](/wiki/system-design/idempotency).
</toggle>

<toggle>
Which provider for which country?

A table by country with price, share delivered and speed, continuously measured. SMS differ in price by a factor of ten depending on the country. And codes rather take the reliable one, advertising the cheap one.
</toggle>

<toggle>
What do you watch?

How long a code takes from the order to the handover (p99), share delivered per provider and country, length of each queue, number of unsubscriptions after each campaign.
</toggle>

<toggle>
Somebody reports an order "message to everybody" by mistake.

Mass sending needs a second person who confirms, a test to ten people beforehand, and an emergency stop that works **while it is running**: workers ask before each portion whether the campaign is still allowed.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Queue, workers per channel, repeating |
| Senior | Separate lanes for urgent things, key against doubles, wishes, second provider, portions |
| Staff | Limits per department, costs per channel, rules on unsubscribing, emergency stop |

---

## Interview cheatsheet

- Codes and advertising never share a queue **or** workers
- Accept with 202, send later
- The caller says what happened, not which way
- Doubles become rare, not impossible
- Night-time in the user's time zone
- An old code is thrown away
- Spread mass sending, otherwise you attack yourself
