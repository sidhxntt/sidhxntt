---
title: "Google Maps System Design"
slug: "google-maps-system-design"
section: "Real Use Cases"
group: ""
order: 4020
icon: "📍"
cover: "https://images.unsplash.com/photo-1579546928937-641f7ac9bced"
coverPosition: "50%"
---

<callout icon="🧭" color="blue_bg">
**A good taxi driver knows the shortest way and where the traffic jam is. Here is how a computer learns both.**

- Crossings are points, roads are lines, time is the weight
- Long journeys need shortcuts calculated beforehand
- The users themselves report the traffic
</callout>

<table-of-contents />

---

## In plain words

A good taxi driver knows three things: **what the town looks like**, **which way is shortest**, and **where there is a traffic jam at the moment**. The first hardly ever changes. The second can be worked out. The third is different every minute, and he only knows it because his colleagues report it on the radio.

A map service has exactly these three parts, and in the third **the users are the colleagues on the radio**.

- Drawing the map: [Designing a Map Rendering Service](/wiki/system-design/designing-a-map-rendering-service)
- Finding places: [Design Yelp](/wiki/system-design/design-yelp) and [Geospatial Search Introduction](/wiki/system-design/geospatial-search-introduction)
- **Here:** finding the way, and knowing the traffic

---

## What we are building

<columns>
<column>
### It must

1. Route from A to B, quickest and shortest
2. Realistic arrival time
3. Show traffic
4. Accompany the journey, and suggest a better way
</column>
<column>
### And it should be

- **Route in under 200 ms,** even across a continent
- **Traffic at most a few minutes old**
- Works in a tunnel, too
- **Careful** with people's movements
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> buses and trains, walking inside buildings, where the map data comes from.
</callout>

---

## Rough numbers

- 100 million people a day, say 3 routes each: 300 million, **3,500 a second**, at peak 10,000
- 10 million travelling at the same time, one position every 5 seconds: **2 million a second**
- The road network: about 50 million crossings and 120 million pieces of road for a continent. At 50 bytes: 8 GB. **Fits into memory**

---

## The road network as a graph

Crossings are points, roads are lines with a **weight**: for the shortest route the length, for the quickest the time. One-way streets are lines with only one direction. "No left turn" is a rule between two lines.

### Finding the way

**Dijkstra:** spread out from the start like water, always continuing at the nearest point, until the destination is wet. Always right. But for Hamburg to Munich, the water also flows to Denmark.

**A\*** (A star): the same, but the water flows more towards the destination. For each point you add how far it is **at least** to the destination (as the crow flies).

```python
import heapq
import math
import random

random.seed(21)
N = 120                                                            # a town with 120 x 120 crossings
roads = {}
for x in range(N):
    for y in range(N):
        for dx, dy in ((1, 0), (0, 1)):
            if x + dx < N and y + dy < N:
                minutes = 1.0 if (x if dy else y) % 20 == 0 else random.uniform(2, 5)     # every 20th is a fast road
                roads.setdefault((x, y), {})[x + dx, y + dy] = minutes
                roads.setdefault((x + dx, y + dy), {})[x, y] = minutes


def route(start, goal, guess):
    best, came, line, looked = {start: 0}, {}, [(guess(start, goal), start)], 0
    done = set()
    while line:
        _, here = heapq.heappop(line)
        if here in done:
            continue
        done.add(here)
        looked += 1
        if here == goal:
            return best[goal], looked
        for there, minutes in roads[here].items():
            t = best[here] + minutes
            if t < best.get(there, math.inf):
                best[there] = t
                heapq.heappush(line, (t + guess(there, goal), there))


blind = lambda a, b: 0
direct = lambda a, b: abs(a[0] - b[0]) + abs(a[1] - b[1])          # nobody can be faster than 1 minute per block
for name, guess in (("Dijkstra", blind), ("A*", direct)):
    minutes, looked = route((30, 35), (85, 70), guess)
    print(f"{name:<9} {minutes:.1f} minutes, looked at {looked:,} of {N * N:,} crossings")
```

```txt
Dijkstra  116.8 minutes, looked at 10,102 of 14,400 crossings
A*        116.8 minutes, looked at 1,777 of 14,400 crossings
```

Both find the same quickest way. A\* looks at much fewer points. But for 1,000 km that is still millions.

### Thinking beforehand

How does a person drive from Hamburg to Munich? Out of town to the motorway, 700 km without thinking, and into town at the end. **Nobody considers the side streets of Hanover.** Computers can learn this:

![For a long journey only the ends are looked at closely](sd-gmaps-levels.svg)

- **Contraction hierarchies:** calculate shortcuts beforehand: "from slip road 12 to slip road 97: 340 km, 3 h 10". When asked, only a few hundred points are looked at. A millisecond
- **Dividing into cells:** for each area calculate beforehand how quickly you get from each exit to each other one. If there is a traffic jam, only **this one cell** is calculated anew, in seconds. That is why this is better suited for live traffic (known as *customizable route planning*)

**My choice:** cells in several sizes, everything in memory, the whole network of a continent on each machine. Then every machine can answer every question, and more load means more machines.

---

## Traffic

![Flow diagram: Phones: position, every few seconds, Log, Put it on the road, Speed per piece of road, last 5 minutes, Routes, Colours on the map](diagram:flow-c220236b78f4.svg)

**Putting it on the road** (*map matching*) is trickier than it sounds. GPS is wrong by 5 to 30 metres. Is he on the motorway or on the road beside it? So do not look at the single point, but at the track: which sequence of roads fits best?

**Calculating the speed:** median per piece of road over the last few minutes. The median, because one car stopping for petrol should not make a traffic jam. If there are fewer than about five cars, take the usual value.

**Usual values** from history: this road, Tuesday, 8 o'clock. If you leave now and are in Stuttgart in three hours, it is **not** today's traffic at this moment that counts there, but what is usual in three hours. That is the secret of good arrival times: *near: live. Far: history.* In between it is mixed.

---

## Arrival time

Adding up the pieces gives a first value. A learned model corrects it: rain, school holidays, traffic lights, how this driver usually drives. And check it all the time: we know afterwards when he **really** arrived. There is hardly a better teacher.

---

## During the journey

- The phone has the route and the map for it **stored**, and also runs in a tunnel
- It says "turn left" itself. No server is needed for that
- Now and then it asks: "is my route still good?" The server compares with the live table
- Suggest a new way only if it saves **clearly** (say 3 minutes). Nobody likes a co-driver who changes his mind every minute
- Left the route? Calculate anew at once

**And do not send everyone the same diversion.** If 5,000 cars are directed through the same village, the jam is there. So distribute a little.

---

## Protecting people

Movement data is among the most sensitive there is: it shows where someone lives, works, and which doctor he goes to.

- A new random number for each journey instead of the name
- Cut off beginning and end, about the first and last few hundred metres
- Delete the single tracks after a short time, and only keep averages
- Show no speed if there were too few cars

---

## When something fails

| Failure | What happens |
| --- | --- |
| Live traffic | Usual values. Routes are a bit worse, but there |
| A route machine | Any other can do the same |
| No network in the car | Route and map are stored |
| Wrong data ("road closed") | Compare: if cars are still driving there, it is not closed |

---

## Deep dive (interview Q&A)

<toggle>
Why not a graph database such as Neo4j?

It is good for "friends of friends" with changing questions. Here there is one single question, 10,000 times a second, over millions of points, in milliseconds. For this you write the graph tightly packed into memory and use a specialised method. In the interview I would mention it and then explain why not.
</toggle>

<toggle>
A new road is opened. How does it get in?

Map data is a chain of its own: collected, checked, and once a day or week built into a new network. The new network is loaded on a few machines beside the old one, compared with test routes, and then switched over step by step. Closures come through a quicker path, as a very high weight on this piece of road.
</toggle>

<toggle>
How do you show three different routes?

Not the second- and third-quickest, because they differ only in one side street. You want really different ones: calculate the best, make its roads artificially more expensive, calculate again. And only offer it if it is at most about a quarter longer.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Graph with weights, Dijkstra and A*, traffic from positions |
| Senior | Thinking beforehand, only one cell anew, putting on the road, near live and far history |
| Staff | Privacy, distributing diversions, introducing new networks, measuring arrival times |

---

## Interview cheatsheet

- Crossings are points, roads are lines, time is the weight
- A* looks towards the destination, long distances need preparation
- The network fits into memory: every machine can do everything
- Traffic: put on the road, median, usual values when there is little
- Three minutes better, otherwise stay on the route
