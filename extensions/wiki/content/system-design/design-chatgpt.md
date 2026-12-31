---
title: "Design ChatGPT"
slug: "design-chatgpt"
section: "Real Use Cases"
group: ""
order: 4044
icon: "🤖"
cover: "https://images.unsplash.com/photo-1768323102367-3b324501f01d"
coverPosition: "50%"
---

<callout icon="🤖" color="blue_bg">
**Goal:** A chat with an AI that starts answering within a second, survives a bad connection, and remembers the conversation.

- The model forgets everything after each answer. Our system is its memory
- The answer is written into a buffer, so a tunnel does not destroy it
- Every answer costs money, so count tokens and not messages
</callout>

<table-of-contents />

---

## In plain words

A chat with an AI feels like messaging a friend who types very fast. Behind it is something odd: **the friend has no memory at all.** Each time you write, someone hands him the complete conversation from the beginning, he reads it, writes the next answer, and forgets everything again.

That someone is our system. We keep the conversations, choose what the model gets to read, show the answer while it is being written, and make sure that ten million people do not all stand at the same desk.

The model and its graphics cards are a black box here. How they work is on the page [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale). This page is about **the product around them**.

---

## What we are building

<columns>
<column>
### It must

1. Send a message and see the answer appear word by word
2. Keep conversations, continue them on another device
3. Stop an answer, or ask for a new one
4. Attach files, search the web, remember facts about me
</column>
<column>
### And it should be

- **Quick to start:** first word in about 1 second
- **Safe against breaks:** a lost connection does not lose the answer
- **Private:** nobody sees another person's chat
- **Limited:** use is counted, because each answer costs money
</column>
</columns>

---

## Rough numbers

| Assumption | Calculation | Result |
| --- | --- | --- |
| 100 million people a day, 10 messages each | 1 billion ÷ 86,400 | 11,600 a second, about 30,000 at peak |
| Each answer is written for 10 seconds | 30,000 × 10 | **300,000 open streams** |
| 2 KB per message, question and answer | 2 billion × 2 KB | 4 TB a day |

The storage is ordinary. The unusual part is the 300,000 open streams, and that a single answer costs far more than a normal web request.

---

## The path of a message

![Flow diagram: App, Chat service, Database, Stream buffer, Model gateway](diagram:flow-f3836a08a543.svg)

### Why word by word?

A complete answer takes 10 seconds. Waiting for 10 seconds feels broken, but reading along from the first second feels fast. We use Server-Sent Events, a simple one-way connection, because only the server has something to say. See [Push vs Pull](/wiki/system-design/push-vs-pull).

### Why a buffer in the middle?

The user goes into a tunnel after 4 seconds. Without a buffer, the answer is gone, and a new one costs the same again. So the model writes into a **buffer**, and the phone reads from it. After the tunnel, the app says "I have everything up to number 57":

```python
class Answer:
    """Written once by the model, read by any number of devices."""

    def __init__(self):
        self.parts, self.done = [], False

    def write(self, text):
        self.parts.append(text)

    def read_from(self, position):
        return list(enumerate(self.parts))[position:]


answer = Answer()
phone = []

for word in ["A ", "queue ", "keeps "]:
    answer.write(word)
phone += answer.read_from(0)                 # the phone sees three parts, then: tunnel

for word in ["work ", "in ", "order."]:
    answer.write(word)                       # the model does not notice
answer.done = True

last_seen = phone[-1][0]
phone += answer.read_from(last_seen + 1)     # back online: only the missing parts
laptop = answer.read_from(0)                 # a second device can join as well

print("phone: ", "".join(t for _, t in phone))
print("laptop:", "".join(t for _, t in laptop))
print("parts received twice:", len(phone) - len({n for n, _ in phone}))
```

```txt
phone:  A queue keeps work in order.
laptop: A queue keeps work in order.
parts received twice: 0
```

The buffer lives in memory (Redis Streams, for example) and is deleted some minutes after the answer is saved.

---

## The data

| Table | Main fields | Split by |
| --- | --- | --- |
| conversations | id, user, title, last change | user |
| messages | id, conversation, **parent message**, who, text, model, tokens | conversation |
| files | id, user, address in object storage, extracted text | user |
| memories | id, user, fact | user |
| usage | user, day, tokens | user |

**Why a parent message?** If you change your third question, the old continuation should not disappear. The conversation becomes a **tree**, and the screen shows one path through it:

![Editing a question starts a new branch. Nothing is deleted](sd-chatgpt-tree.svg)

---

## What the model gets to read

The model's reading space is limited and costs money for every word. For each message we put together:

1. **Fixed instructions:** who you are, rules, today's date
2. **What we know about the user,** only if it fits the question
3. **Parts of attached files** or web results
4. **The conversation:** the latest messages in full
5. **The new question**

When the conversation gets too long, the oldest part is replaced by a **summary**. This is also why a chat "forgets" details after many hours.

**The order matters.** Whatever stays the same comes first, because providers can reuse the work for an unchanged beginning. If the time with seconds stood on line one, nothing could ever be reused.

**Memory across chats** is a separate small collection of facts ("vegetarian", "writes Python"). It is made after the answer, in the background. The user can see, change and delete it. That is not decoration: people must be able to find out what is stored about them.

---

## Limits and fairness

An answer to "hi" and one about a 200-page file differ by a factor of a thousand. So we count **tokens**, not messages.

- Estimate before starting, and settle the exact number afterwards
- One user gets only a few answers at the same time
- When everything is full: first the long answers of free users wait, then a smaller model is offered, and we say so. See [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms)
- When the provider has trouble, a second model takes over through the gateway. Never in the middle of an answer, because the style would change in mid-sentence

---

## Safety

- **Before:** check the question for clearly forbidden wishes
- **While writing:** check in small pieces. Hold back a sentence until it is checked, so that a bad one is never shown
- **Signs of a crisis:** do not simply refuse, but show help
- **Text in files and web pages** can contain hidden orders. Treat it as material, never as instruction
- **Deleted means deleted:** from database, search, buffer, and after the announced time from backups

---

## When things go wrong

| Problem | What to do |
| --- | --- |
| "Send" is pressed twice | The message has its own id from the app, the second one is recognised, see [Idempotency](/wiki/system-design/idempotency) |
| The chat server restarts | The answer is written into the buffer by a separate worker. The app connects to another server and reads on |
| The model stops in mid-answer | Save what is there, mark it as incomplete, offer "continue" |
| The user presses stop | Tell the model to stop at once, save the part that was shown, count only this |

---

## Deep dive (interview Q&A)

<toggle>
Does a conversation always have to go to the same server?

No. The model has no memory between messages, so any server can answer. But the card that worked on this conversation a moment ago may still have the processed beginning. Going there is faster. So it is a **preference**, not a must.
</toggle>

<toggle>
How do two devices stay in step?

The server has the truth. Each device asks "what is new since change 81?" when it is opened. While both are open, a small message says that something has changed.
</toggle>

<toggle>
How do you search old chats?

A search index with the user id on every entry, filled in the background. Every search is filtered by the user **on the server**. For better results, combine words and meaning, see [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search).
</toggle>

<toggle>
How do you find out whether a new model is better?

Test with fixed questions first. Then give it to 1% of users and compare: thumbs down, "try again", ended conversations, cost per message. Keep each conversation with one model, or the comparison means nothing.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Saves chats, streams the answer, sends the history along |
| Senior | Buffer for broken connections, limits by tokens, summary of old parts, conversation as a tree |
| Staff | What to drop under load, safety while writing, reuse of the beginning, deletion everywhere |

---

## Interview cheatsheet

- "The model forgets everything. We are its memory"
- Model writes into a buffer, devices read from it with a position
- Count tokens, not messages
- Stable parts first in the prompt
- Messages form a tree, not a list
- Stop must reach the graphics card
