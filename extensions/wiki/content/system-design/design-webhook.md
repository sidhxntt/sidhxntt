---
title: "Design Webhook"
slug: "design-webhook"
section: "Real Use Cases"
group: ""
order: 4005
icon: "🎀"
cover: "#ff7eb0"
coverPosition: "20%"
---

<callout icon="📞" color="blue_bg">
**"Please ring me when the parcel arrives" instead of asking every ten minutes.** That is a webhook.

- Check, store safely, say "200", and only then work
- Doubles and wrong order are normal
- Comparing at night catches what was lost
</callout>

<table-of-contents />

---

## In plain words

You are waiting for a parcel. Two possibilities:

- You ring the post office **every ten minutes**: "Is it there yet?" 99 times the answer is no
- You leave your number: "**Please ring me** when it arrives"

A **webhook** is the second. You give another company a web address of yours, and it calls it when something happens: "payment 4711 has gone through", "somebody has pushed new code". People also call it a *reverse API*, because for once the other side is calling you.

It sounds simple. The difficult part: **what if you are on the phone at that very moment?** And how do you know that it really is the post office calling?

---

## What we are building

A service that receives such calls and reliably deals with them. (Sending them yourself comes further down.)

<columns>
<column>
### It must

1. Accept messages from other companies
2. Check whether they are real
3. Process each one, even if something breaks
4. Keep them for 30 days to look at or repeat
</column>
<column>
### And it should be

- **Quick to answer:** many senders give up after a few seconds
- **Never lose anything**
- **Doubles do no harm**
- **Cope with waves:** five times as much as usual
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> a page for customers to look at their messages, complicated processes with many steps.
</callout>

**Numbers:** 1 million messages a day are 12 a second, 60 at peak. 5 KB each: 5 GB a day, 150 GB for 30 days. So the amount is not the problem. The reliability is.

---

## Accept first, work later

The obvious version: receive, process, answer "ok". If processing takes ten seconds or the program dies in between, the sender hears nothing. It sends again, or gives up.

**Better: three steps, and only the first one while the sender is waiting.**

![A quick receiver, a safe place, and workers with time](sd-webhook-design.svg)

1. **Receiver:** check the signature, store the message **unchanged**, answer "200". That takes 20 ms
2. **Queue:** keeps it safely
3. **Workers:** do the actual work, at leisure, and repeat if necessary

**Only say "200" when it is safely stored.** If you say it before and then crash, the message is lost for ever, because the sender considers it done. If you say nothing, it will send again. *In doubt say nothing.*

---

## Is it really them?

Your address is public. Anyone could send "payment 4711 has gone through". So the sender **signs**: from the message and a secret that only the two of you know, it calculates a fingerprint (*HMAC*). You calculate it as well and compare.

```python
import hashlib
import hmac

SHARED = b"<value from the sender's settings page>"


def sign(body, at):
    return hmac.new(SHARED, f"{at}.".encode() + body, hashlib.sha256).hexdigest()


def check(body, at, signature, now):
    if abs(now - at) > 300:
        return "refused: too old"                         # somebody recorded it and plays it again
    if not hmac.compare_digest(sign(body, at), signature):  # takes equally long, however much is right
        return "refused: wrong signature"
    return "ok"


body = b'{"id": "evt_1", "type": "paid", "order": 4711, "amount": 300}'
good = sign(body, at=1000)
print("real:            ", check(body, 1000, good, now=1002))
print("amount changed:  ", check(body.replace(b"300", b"3"), 1000, good, now=1002))
print("an hour later:   ", check(body, 1000, good, now=4600))
print("new time added:  ", check(body, 4600, good, now=4600))
```

```txt
real:             ok
amount changed:   refused: wrong signature
an hour later:    refused: too old
new time added:   refused: wrong signature
```

Four things that often go wrong:

- **The raw bytes** must be checked, exactly as they came. If your framework first makes JSON of it and you turn it back into text, a space is different, and nothing fits
- The **time** must be part of the signature. Otherwise somebody can record a real message and send it again next week
- Compare with `compare_digest`, not with `==`
- When changing the secret, accept **both** for a day

Blocking by address in addition is fine, but only in addition: the sender's addresses change.

---

## Doubles are normal

The sender did not hear your "200" because the line was broken. So it sends again. **Every** provider writes in its instructions that this happens. So remember the number of each message:

```sql
INSERT INTO seen (event_id) VALUES ('evt_1') ON CONFLICT DO NOTHING;   -- 0 rows: already done
```

Best in the **same transaction** as the actual change. Then it cannot happen that the number is noted but the work was not done. See [Idempotency](/wiki/system-design/idempotency).

---

## The wrong order is normal, too

"Order cancelled" arrives before "order created". So do not rely on the order:

- **The message as a doorbell, not as the truth:** when something comes, ask the sender for the current state (`GET /orders/4711`) and take that. Costs a request, and solves nearly everything
- Or compare the version number or time, and ignore older ones

---

## When something fails

| Failure | What happens |
| --- | --- |
| Receiver crashes before storing | No "200", so the sender sends again |
| Queue is away | Receiver answers "503", and the sender comes back later |
| Worker crashes | The message was not ticked off, so another one gets it |
| One message always fails | After five attempts put it aside and tell someone |
| **We were away for two days** | Many senders stop after some days. So check every night: "give me all payments of yesterday" and compare |

The last line is the most important insurance. **Webhooks are quick, comparing is certain. You need both.**

---

## The other side: sending webhooks yourself

If your customers want to be called:

- **One queue per customer** (or at least a limit). Otherwise one whose server is dead holds up all the others
- **Repeating with longer and longer pauses:** 1 minute, 5, 30, 2 hours, ... up to three days. Then switch it off and send an email
- **Sign,** and give each message a number
- **A page** on which the customer can see what was sent and what his server answered, with a button "send again". It saves you half of all questions
- **Beware of the address itself.** If a customer enters `http://localhost/` or an internal address, **your** server calls its own interior (*SSRF*). So check where the name leads, and only call public addresses

---

## Deep dive (interview Q&A)

<toggle>
Why not process at once if it only takes 50 ms?

With 12 a second that would work. But then the reliability depends on your database, on every service you call, and on every new version. As soon as one hiccups, messages are lost or arrive in waves of repeats. The queue costs little and separates the two.
</toggle>

<toggle>
What happens in a wave of ten times as many?

The receiver only checks and stores, and can do thousands a second. The queue becomes longer, and the workers need a few minutes longer. More workers start by the length of the queue. Nobody notices, except that something is confirmed a little later.
</toggle>

<toggle>
Webhook, polling, or WebSocket?

Webhook: between **servers**, for events now and then. Polling: when you cannot be reached from outside, or as a safety net. WebSocket: a permanent line, for browsers and phones that have no address of their own. More: [Push vs Pull](/wiki/system-design/push-vs-pull).
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Queue in between, "200" only after storing, doubles |
| Senior | Signature with time, wrong order, putting aside, comparing at night |
| Staff | Sending side with customers kept apart, SSRF, change of secrets, what customers can see |

---

## Interview cheatsheet

- Check, store, "200", and only then work
- HMAC over raw bytes and time
- Doubles and wrong order are normal
- Webhooks are quick, comparing at night is certain
- When sending: a separate lane for each customer, and check the address
