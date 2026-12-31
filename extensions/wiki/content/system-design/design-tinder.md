---
title: "Design Tinder"
slug: "design-tinder"
section: "Real Use Cases"
group: ""
order: 4014
icon: "📱"
cover: "https://images.unsplash.com/photo-1638742385167-96fc60e12f59"
coverPosition: "50%"
---

<callout icon="💌" color="blue_bg">
**A discreet friend who only introduces two people when both have said yes.**

- Both swipe in the same second: exactly one match, thanks to one row per pair
- Nobody sees a face twice: a small filter remembers 50,000 swipes
- The next cards are ready before they are needed
</callout>

<table-of-contents />

---

## In plain words

At a party a friend goes from one to the other and whispers: "Would you like to get to know her?" He never tells anybody about a one-sided yes. Only when **both** have said yes does he bring them together.

Two things make this friend good: he does not introduce anyone to somebody he has already declined. And if both say yes **at the same second**, he notices it, exactly once.

Technically, the second is the interesting place: two people press at the same moment, and a match must be created. Not zero, not two.

---

## What we are building

<columns>
<column>
### It must

1. Profile, wishes, location
2. A stack of suitable people nearby
3. Yes or no
4. Both yes: tell both
</column>
<column>
### And it should be

- **The next card is always there,** no waiting
- **Exactly one match** per pair, never forgotten
- **Discreet:** a one-sided yes stays secret
- Ready for the evening, two or three times the average
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> chat (see [Design WhatsApp](/wiki/system-design/design-whatsapp)), learning whom somebody likes, detecting false profiles. (The last is a whole department in real life.)
</callout>

---

## Rough numbers

75 million people a day.

- Fetching the stack: 5 times each: 375 million a day, 4,300 a second, in the evening 12,000
- Swiping: 50 each would be 3.75 billion a day: **43,000 a second**, in the evening over 100,000
- Matches: perhaps 30 million a day

(Many texts assume far fewer swipes. Ask! With 50 million a day it would be 600 a second, and the design becomes much simpler.)

So writing is a lot here. Each swipe is tiny: who, whom, yes or no, when: 30 bytes.

---

## The stack

![From many nearby to fifty cards](sd-tinder-stack.svg)

1. **Near:** boxes on the map, own and neighbours ([Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction))
2. **Suitable, in both directions:** I am looking for 25 to 35, and she is looking for my age, too
3. **Not yet seen**
4. **Order:** recently active first, a little variety
5. Keep 50 cards ready

**When?** Not only when he is waiting. If there are only ten left, the next fifty are made in the background. And the phone loads the pictures of the next three cards beforehand. So it feels immediate.

### Not yet seen: the expensive part

Someone who has swiped 50,000 times must not see any of them again. Sending 50,000 ids along with every search would be absurd. A [Bloom Filters](/wiki/system-design/bloom-filters) per person: 50,000 entries at 1% error are **60 KB**. "Certainly not seen": card into the stack. "Perhaps seen": leave it out.

The error means here: one in a hundred is **never** shown to him, although he did not know them. Nobody notices. The other way round (somebody rejected appears again) would be annoying, and exactly that cannot happen.

---

## The swipe: both at the same second

The obvious way:

```txt
1. store my yes
2. has the other one said yes, too?  -> match
```

If both do this at the same time and each asks **before** the other has stored, both see "no". **A match is lost, for ever**, because neither will ever swipe again.

The remedy: everything that concerns **one pair** happens one after another. For that both must meet at the same place. So give the pair a common name, the smaller number first: Asha (7) and Ravi (3) are always `3:7`, no matter who swipes.

```python
import threading
from collections import defaultdict


class Matcher:
    def __init__(self):
        self.pairs, self.matches = {}, []
        self.locks = defaultdict(threading.Lock)               # one per pair, in reality a row lock or a partition

    def swipe(self, me, other, yes):
        a, b = sorted((me, other))
        with self.locks[a, b]:                                 # both people meet here
            row = self.pairs.setdefault((a, b), {})
            if me in row:
                return "already swiped"                        # sent twice, no harm
            row[me] = yes
            if yes and row.get(other):
                self.matches.append((a, b))
                return "MATCH"
            return "ok"


m, results = Matcher(), []
people = [(2 * i, 2 * i + 1) for i in range(2000)]             # 2,000 pairs, all like each other
start = threading.Barrier(2)


def side(k):
    start.wait()
    for pair in people:
        results.append(m.swipe(pair[k], pair[1 - k], True))


threads = [threading.Thread(target=side, args=(k,)) for k in (0, 1)]
[t.start() for t in threads], [t.join() for t in threads]
print("pairs:", len(people), "| matches:", len(m.matches), "| different:", len(set(m.matches)))
print("sent again:", m.swipe(0, 1, True))
```

```txt
pairs: 2000 | matches: 2000 | different: 2000
sent again: already swiped
```

**In a real database:** one row per pair, `(3, 7, answer_3, answer_7)`, and both halves change **the same row**. The row lock makes sure of the order:

```sql
INSERT INTO pairs (a, b, yes_b) VALUES (3, 7, true)
ON CONFLICT (a, b) DO UPDATE SET yes_b = true
RETURNING yes_a AND yes_b AS match;
```

One single statement. Whoever comes second sees both answers. In addition a unique key on the matches as a safety net.

**Dividing by the name of the pair.** So both swipes land on the same machine, and no transaction across machines is needed.

---

## It is a match!

![Flow diagram: Swipe service, Note: match 3:7, Worker, App open: at once over the open line, App closed: push message](diagram:flow-06f613d24acd.svg)

Whoever is just swiping gets it as the answer to his swipe. The other gets a message. If the message is lost, it does not matter: the next time he opens it, the match is in the list.

---

## Where does what lie?

| Data | Where | Why |
| --- | --- | --- |
| Profiles | Normal database | Small, seldom changed |
| Pictures | Object storage + CDN | Large |
| Position and wishes | Search engine or grid in memory | For the stack |
| Swipes | Divided by pair, for writing a lot | 100,000 a second |
| "Seen" filter | Cache, with a copy in storage | 60 KB per person |

"Whom have I swiped?" is a different question from "what is with this pair?". So the swipes are additionally written by person, a moment later. From this the filter can be rebuilt at any time.

---

## Discretion

- "Somebody likes you" without a name is allowed, but the server must then **not** send the name along to the app. Somebody will look
- **Never the exact position.** From "2.3 km away", asked from three places, anyone's home can be calculated. This has really happened. So round, add a little chance, and calculate the distance from the box, not from the point

---

## When something fails

| Failure | What happens |
| --- | --- |
| Making the stack | There are still cards in the phone. Then an older stack |
| Storing swipes | The phone collects them and sends them later. Each has a number |
| Messages | Match is in the list |

---

## Deep dive (interview Q&A)

<toggle>
In a small village there are only 40 suitable people.

After a day he has seen them all. Enlarge the radius and tell him. Or show those rejected months ago again. For this the filter needs an expiry: one per quarter, and the oldest is thrown away.
</toggle>

<toggle>
Some profiles are liked by everyone. Is that a problem?

For the pairs no, every pair is a row of its own. For fairness yes: they get thousands of yes, the others none. So do not simply sort by popularity, but give everyone some visibility.
</toggle>

<toggle>
Undo the last swipe?

Allow it within a few seconds: the app only sends it when the next one comes. After that it is a real change of the row. If there was already a match, it has to be dissolved on both sides.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Stack in steps, swipes, match, message |
| Senior | Race at the match and one row per pair, Bloom filter with the direction of the error |
| Staff | Stack ahead of time, division by two questions, protection of the position |

---

## Interview cheatsheet

- Name of the pair: the smaller number first
- One row, one statement, exactly one match
- Seen: Bloom filter, error harms nobody
- Keep cards ready before they are needed
- Never give away the position
