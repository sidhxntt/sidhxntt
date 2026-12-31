---
title: "Design Twitter"
slug: "design-twitter"
section: "Real Use Cases"
group: ""
order: 4017
icon: "🕰️"
cover: "https://images.unsplash.com/photo-1646038572815-43fe759e459b"
coverPosition: "50%"
---

<callout icon="🐦" color="blue_bg">
**Deliver every card to every follower, or hang it on your own door? For ordinary people the first, for stars the second.**

- The letterboxes contain only numbers, not texts
- Deliver only to people who are active
- Letterboxes can always be made anew
</callout>

<table-of-contents />

---

## In plain words

Imagine that everybody writes on postcards. There are two kinds of post office:

- **Delivering:** you write a card, and the postman puts a copy into the letterbox of each of your followers. They only have to open the box. But if you have 100 million followers, the postman is on the road for a week
- **Collecting:** you hang your card on your own door. Whoever wants to know what is new walks round to the 500 people he follows and reads at each door

The first is great for reading, the second for writing. Twitter's timeline is the question **who gets which kind of post**. The answer is: both, depending on the sender.

---

## What we are building

<columns>
<column>
### It must

1. Write a short text
2. Follow and unfollow
3. Show the timeline: from those you follow, plus suggestions
</column>
<column>
### And it should be

- **Timeline in under 200 ms**
- 300 million people a day
- A new post is with everyone after a few seconds
- Nothing gets lost
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> private messages, advertising, search in detail, trends (see [Design Spotify Top-K Songs](/wiki/system-design/design-spotify-top-k-songs)).
</callout>

---

## Rough numbers

- Writing: 300 million a day: **3,500 a second**
- Opening the timeline: 10 times each: 3 billion a day, **35,000 a second**, at peak 100,000
- Text: 300 million x 280 bytes = 84 GB a day. Small! Pictures and films are the large part, and they go into object storage

And the number that decides everything: with 200 followers on average, delivering means **700,000 entries a second** into letterboxes. That is possible. But a star with 100 million followers creates 100 million entries **with one post**.

---

## Delivering or collecting?

![Ordinary people are delivered, stars are collected](sd-twitter-mix.svg)

| | Delivering (fan-out on write) | Collecting (fan-out on read) |
| --- | --- | --- |
| Opening | Read one list: 5 ms | Ask 500 people, merge |
| Writing | As many entries as followers | One entry |
| Good for | People with few followers | Stars |
| Bad for | Stars, and readers who never come | People who follow a great many |

**The mixture:**

- Under about 100,000 followers: deliver
- Above it: do not deliver. When opening, the newest posts of the few stars you follow are fetched and merged
- **Only deliver to active people.** Who has not been here for 30 days gets nothing. If he returns, his list is made anew

```python
import heapq
from collections import defaultdict, deque


class Twitter:
    STAR = 1000                                                    # from this number of followers on: do not deliver

    def __init__(self):
        self.followers, self.following = defaultdict(set), defaultdict(set)
        self.own, self.box = defaultdict(lambda: deque(maxlen=800)), defaultdict(lambda: deque(maxlen=800))
        self.clock = self.deliveries = 0

    def follow(self, me, other):
        self.followers[other].add(me)
        self.following[me].add(other)

    def post(self, me, text):
        self.clock += 1
        self.own[me].appendleft((self.clock, me, text))
        if len(self.followers[me]) < self.STAR:
            for f in self.followers[me]:
                self.box[f].appendleft((self.clock, me, text))
                self.deliveries += 1

    def timeline(self, me, n=5):
        stars = [self.own[o] for o in self.following[me] if len(self.followers[o]) >= self.STAR]
        self.lists_read = 1 + len(stars)
        merged = heapq.merge(self.box[me], *stars, key=lambda t: -t[0])
        seen, out = set(), []
        for t in merged:
            if t[0] not in seen and t[1] in self.following[me]:    # unfollowed people disappear here
                seen.add(t[0])
                out.append(f"{t[1]}: {t[2]}")
            if len(out) == n:
                break
        return out


tw = Twitter()
for i in range(5000):
    tw.follow(f"fan{i}", "Star")
for friend in ("Ravi", "Meera", "Star"):
    tw.follow("Asha", friend)
tw.post("Ravi", "good morning")
tw.post("Star", "new album!")
tw.post("Meera", "tea?")
print("deliveries for three posts:", tw.deliveries, "instead of 5,003")
print(tw.timeline("Asha"), "| lists read:", tw.lists_read)
tw.following["Asha"].discard("Ravi")
print("after unfollowing:", tw.timeline("Asha"))
```

```txt
deliveries for three posts: 2 instead of 5,003
['Meera: tea?', 'Star: new album!', 'Ravi: good morning'] | lists read: 2
after unfollowing: ['Meera: tea?', 'Star: new album!']
```

---

## What lies in the letterbox?

Only **numbers**: id of the post and of the author, 16 bytes. Not the text. Then a changed or deleted post is right everywhere, and the box is small: 800 entries x 16 bytes = 13 KB per person. For 300 million active people: 4 TB, a few dozen machines with Redis.

When opening: read the numbers, fetch the 20 posts and authors in one go from the cache, check (blocked? deleted?), send.

If a letterbox machine fails: nothing is lost, only convenient things. The box is made anew from the posts.

---

## The way of a post

![Flow diagram: Asha writes, Post service, Queue, Deliverers, Search, trends, messages](diagram:flow-958924207548.svg)

1. Store it, answer "done". Asha sees it at once in her own profile
2. Deliverers fetch the followers in portions of 1,000 and fill the boxes. Active ones first
3. If one crashes, the portion is delivered again. The number of the post recognises doubles

The id contains the time ([Unique ID Generators](/wiki/system-design/unique-id-generators)), so the numbers can be sorted without looking anything up.

---

## Storage

| | Divided by | Why |
| --- | --- | --- |
| Posts | Author | "All from Ravi, newest first" is one place |
| Followers | Both ways: "whom do I follow" and "who follows me" as two tables | Both are asked |
| Boxes | Reader | Opening asks one machine |

Everything is written much, read simply by key and in order of time: Cassandra or a divided SQL database.

**Caching a star's post:** a million people read it at the same time. Copies on many machines, plus one second in the memory of each server.

---

## Not only by time

Most people today see a **ranked** timeline. The same steps as with every search ([The Two-Stage Processing Pattern](/wiki/system-design/the-two-stage-processing-pattern)):

1. **Candidates:** 500 from the box and the stars, plus 500 from strangers (what do people similar to me like?)
2. **Ranking:** a model estimates: will he read it, answer it, or hide it?
3. **Rules:** not three in a row from the same person, nothing already seen, nothing blocked

And always offer a switch "newest first".

---

## Follow and unfollow

- **Follow:** put the last 20 posts of that person in the box, otherwise it looks empty
- **Unfollow:** do not search through the box. Filter when opening, as in the code. After some time they disappear by themselves

---

## When something fails

| Failure | What happens |
| --- | --- |
| Deliverers hang behind | Timelines are some minutes old. Writing and reading continue |
| Letterboxes away | Collect instead, slower. Popular people from the cache |
| Post database | Reading from copies. Writing accepts into the queue and says "is being sent" |

---

## Deep dive (interview Q&A)

<toggle>
Where exactly do you set the limit for a star?

Calculate: delivering costs one entry per active follower. Not delivering costs every reader one more list. With 100,000 followers of whom 10,000 are active, delivering is still cheap. It is a setting, not a law, and the best limit is measured. It may also differ depending on how often somebody posts.
</toggle>

<toggle>
Two stars post at the same moment as a world championship ends.

Nothing special for the boxes, because stars are not delivered. The caches with their latest posts are hit hard. So keep these in the memory of every server, renewed once a second. And writing peaks go into the queue.
</toggle>

<toggle>
How do you delete a post that is in 80,000 boxes?

Mark the post as deleted. When opening, the texts are fetched anyway, and it falls out there. That is exactly why only numbers are in the boxes.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Delivering and collecting explained, cache, simple tables |
| Senior | Mixture with reasons and numbers, only ids, only active people, unfollowing |
| Staff | Ranked timeline, cost, failure of the deliverers, choosing the limit by measuring |

---

## Interview cheatsheet

- Letterbox or door: deliver for the many, collect for the stars
- Only numbers in the box, at most 800
- Only for active people
- Filter when opening: unfollowed, deleted, blocked
- Boxes can always be made anew
