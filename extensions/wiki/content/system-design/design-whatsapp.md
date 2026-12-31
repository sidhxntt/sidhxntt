---
title: "Design WhatsApp"
slug: "design-whatsapp"
section: "Real Use Cases"
group: ""
order: 4018
icon: "🧨"
cover: "https://images.unsplash.com/photo-1523821741446-edb2b68bb7a0"
coverPosition: "25.94%"
---

<callout icon="📨" color="blue_bg">
**A chat app is a post office for registered letters: one tick means we have it safely, two mean it was delivered.**

- First store, then give the tick
- Two numbers per message: one against doubles, one for the order
- 10 million open lines are the special thing here
</callout>

<table-of-contents />

---

## In plain words

A registered letter. You hand it in at the counter and get a receipt: **the post office has it** (one tick). It is brought to the recipient. If he is not there, it is kept and tried again later. When he has signed, you are told: **delivered** (two ticks). And when he has opened it: **read** (blue).

The most important thing is not the speed. It is that a letter with a receipt **never disappears**, and that it does not arrive twice.

A chat app is a post office for 100 million people, at 23,000 letters a second.

---

## What we are building

<columns>
<column>
### It must

1. Messages from one to one, and in groups
2. Deliver later if somebody is offline
3. Ticks: sent, delivered, read
4. "Online" and "last seen"
</column>
<column>
### And it should be

- **One tick means safe**
- **Never twice, never in the wrong order**
- **Quick:** under half a second if both are online
- **Private:** not even we can read it
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> phone calls, payments, large broadcast channels.
</callout>

---

## Rough numbers

- 100 million x 20 messages = 2 billion a day: **23,000 a second**, at New Year ten times as many
- 200 bytes each: 400 GB a day
- 10% at the same time online: **10 million open connections**

The third number is the special one here. A normal web server answers and forgets. These have to **hold** 10 million lines. A well-set-up machine manages several hundred thousand to a million. With 200,000 each (more cautious, because if one fails, all of its people come back at once): 50 machines.

---

## The way of a message

![Three receipts on the way of one message](sd-whatsapp-ticks.svg)

1. Asha's phone has an open line (WebSocket) to gateway 3. It sends: *number 81 from me, to Ravi, "tea?"*
2. The chat service **stores it safely** and only then answers: "81 is with us" → **one tick**
3. Where is Ravi? The register says: gateway 9. Send it there
4. Ravi's phone stores it and answers: "have it" → **two ticks** at Asha's
5. Only now is it removed from the waiting list

If Ravi is not connected, step 3 is replaced by: it stays on the waiting list, and he gets a push message through Apple or Google. When he comes online, his phone says "I have everything up to number 4,711", and gets the rest.

---

## Never twice, never forgotten

What if a receipt gets lost? Then it is sent again. So **each side must recognise doubles.** Two numbers do it:

- **From the sender:** its own number for each message (81). If 81 comes twice, the server only gives the tick again
- **From the server:** a running number per conversation, 1, 2, 3, ... From this follows the order, and the recipient notices if one is missing

```python
import random

random.seed(14)


class Server:
    def __init__(self):
        self.seen, self.chat = {}, []                     # (sender, their number) -> our number;  the conversation

    def accept(self, sender, own_number, text):
        key = sender, own_number
        if key not in self.seen:                          # with a double only the receipt is repeated
            self.chat.append(text)
            self.seen[key] = len(self.chat)
        return self.seen[key]

    def after(self, n):
        return list(enumerate(self.chat, 1))[n:]


class Phone:
    def __init__(self):
        self.have, self.screen, self.doubles = 0, [], 0

    def receive(self, n, text):
        if n <= self.have:
            self.doubles += 1
        elif n == self.have + 1:
            self.have, self.screen = n, self.screen + [text]
        # larger: a gap. Do not show it, it comes again


lost = lambda: random.random() < 0.3                      # 30% of everything gets lost, in both directions
server, ravi, tries = Server(), Phone(), 0

for number in range(1, 201):                              # Asha sends 200, each until the receipt comes
    while True:
        tries += 1
        if not lost():
            server.accept("Asha", number, f"message {number}")
            if not lost():
                break
known = 0
while known < 200:                                        # the server delivers until Ravi has confirmed everything
    for n, text in server.after(known)[:20]:
        if not lost():
            ravi.receive(n, text)
    if not lost():
        known = ravi.have

print("Asha had to send", tries, "times | stored:", len(server.chat))
print("Ravi sees", len(ravi.screen), "| right order:", ravi.screen == [f"message {i}" for i in range(1, 201)],
      "| doubles thrown away:", ravi.doubles)
```

```txt
Asha had to send 426 times | stored: 200
Ravi sees 200 | right order: True | doubles thrown away: 83
```

Nearly a third of everything was lost on the way, and still the result is perfect.

---

## Who is connected where?

A register in memory: `ravi -> gateway 9`, with an expiry of a minute that is constantly extended. If the entry is wrong because the gateway has just died, the message simply does not arrive, no receipt comes, and it stays on the waiting list. **So the register may be wrong.** The security lies in the waiting list.

If a gateway dies, 200,000 phones come back at the same moment. So each waits a random time first ([Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms)).

---

## Storage

Everything about **one conversation** in one place, sorted by number:

```txt
(conversation, number) -> sender, content, time
```

"The last 50" is one read. Writing is appending. Cassandra, HBase or ScyllaDB are made for this ([Data Structures Behind Databases](/wiki/system-design/data-structures-behind-databases)). The key is the conversation, not the person: then a message lies there **once** and not twice.

In addition, per person: which conversations, and how far read.

**How long?** WhatsApp only keeps messages until they are delivered, after that they live on the phones. Others (Slack, Telegram) keep everything, so that every device sees the history. That is a decision about the product, with large consequences for storage and privacy. *Ask in the interview.*

---

## Groups

- **Small** (up to about 1,000): store once, inform each member. A group with 200 people and 10 messages a minute is 2,000 deliveries a minute. Fine
- **Very large** (100,000): do not deliver to everybody. Only say "there is something new" to those looking at the moment, and the others fetch it when they open it

It is the same choice as with [Design Twitter](/wiki/system-design/design-twitter): deliver or collect.

Ticks in groups: only collect "read by 57", and show the names on request.

---

## Several devices

Phone and laptop. Each device has its own place ("I know everything up to 4,711") and is supplied separately. "Read" on one is a message to the others.

---

## Encrypted, so that nobody can read along

*End-to-end:* the keys lie only on the phones. The server passes on sealed letters.

- Each device deposits **public** keys with the server. Asha fetches Ravi's and can write to him, even if he is offline
- The key changes with **every** message. Whoever steals one cannot read earlier ones
- In groups each member has a sender key that is given to the others once

What follows for the design: the server cannot search, cannot filter spam by content, and a new phone has no history unless there is a backup. And **who writes to whom and when** still remains visible. (Do not invent the method yourself: the Signal protocol is public and well tested.)

**Pictures and films:** encrypt, upload to object storage, and only send the address and key in the message.

---

## "Online" and "is typing"

If Asha goes online, all 300 contacts would have to be told. With 100 million people this is **more** traffic than the messages themselves! So:

- Only tell those who currently have a conversation with her **open**
- Write down "last seen" only every 30 seconds or so
- "Is typing" is never stored. If it gets lost, it does not matter

---

## When something fails

| Failure | What happens |
| --- | --- |
| Gateway | Phones connect to another one. Unconfirmed messages are sent again |
| Chat service | No tick, so the phone keeps the message and tries again |
| Database of one part | A copy takes over. For some seconds no tick in these conversations |
| Register | Everybody appears as offline for a short time: push message instead of open line |

**The tick is the promise.** As long as it is not there, the responsibility lies with the phone.

---

## Deep dive (interview Q&A)

<toggle>
New Year, midnight, ten times as many messages.

It is known in advance, so more machines beforehand. Unimportant things are switched off: "typing", "last seen", read ticks. Messages go into a queue and arrive a few seconds later. Different time zones help, too.
</toggle>

<toggle>
Why WebSocket and not simply ask every few seconds?

10 million people every 3 seconds are 3.3 million requests a second, nearly all with the answer "nothing". And each message comes up to 3 seconds late. The open line costs some memory, and nothing else as long as nothing happens. See [Push vs Pull](/wiki/system-design/push-vs-pull).
</toggle>

<toggle>
Two people write at the same moment. Who comes first?

The server decides by the running number of the conversation. All see the same order. On my own screen mine may be above for a moment, and then jumps to its place. Do not use the clocks of the phones: they are often wrong.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | WebSocket, register, waiting list for offline, ticks |
| Senior | First store, then tick. Two numbers against doubles and for order, groups, storage by conversation |
| Staff | Consequences of encryption, status without a flood, reconnecting after a failure, several devices |

---

## Interview cheatsheet

- Registered letter: store first, then the tick
- Sender's number against doubles, server's number for the order
- Register may be wrong, waiting list may not
- Divide by conversation
- Online status can be more traffic than the messages
