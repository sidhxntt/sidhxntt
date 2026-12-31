---
title: "Shortest Paths and Spanning Trees"
slug: "shortest-paths-and-spanning-trees"
section: "Programming & Algorithms"
group: "Algorithms"
order: 2019
icon: "🗺️"
cover: "https://images.unsplash.com/photo-1693492634808-d5f95f08e96b"
coverPosition: "50%"
---

<callout icon="🗺️" color="green_bg">
<b>The shortest path from A to B, and the cheapest network that connects everybody: two different questions that are often confused.</b>

- <b>All edges cost the same:</b> BFS. <b>Different costs:</b> Dijkstra. <b>Negative costs:</b> Bellman-Ford
- <b>Dijkstra:</b> always deal with the nearest place next. Then its distance is final
- <b>Spanning tree:</b> sort all edges by price, take each one that does not close a circle
</callout>


<table-of-contents />

---

## In plain words

You pour water onto a table with channels cut into it. The water flows through all channels at the same speed. It reaches the nearest places first, then those further away. When the water reaches a place for the <b>first time</b>, it has come by the shortest way. Later water from other channels comes too late.

That is <b>Dijkstra's algorithm</b>. The priority queue in it answers the question: where will the water arrive next?

And the <b>spanning tree</b>? Another task: you want to connect ten villages with electricity and use as little cable as possible. It does not matter how long the way is from one village to another. Only the <b>total length</b> of cable counts.

Where the comparison stops: water flows only where it is going downhill. Dijkstra works in every direction, but breaks if a channel had a "negative length".

---

## Which algorithm when?

![Flow diagram: Do all edges cost the same?, BFS, Are there negative costs?, Do you know the target, and can you estimate the distance?, Dijkstra, A*, Bellman-Ford, Floyd-Warshall](diagram:flow-fce001662c85.svg)

| Algorithm | Costs | Time | Finds |
|---|---|---|---|
| BFS | All equal | O(V + E) | From one to all |
| <b>Dijkstra</b> | Not negative | O((V + E) log V) | From one to all |
| A* | Not negative | Often much less | From one to one |
| Bellman-Ford | Any | O(V · E) | From one to all, <b>detects negative circles</b> |
| Floyd-Warshall | Any | O(V³) | From all to all |

V = number of places (vertices), E = number of connections (edges). BFS is on the page [Graphs: BFS and DFS](/wiki/computer-science/graphs-bfs-and-dfs).

---

## Dijkstra

![Distances from A. Green: the ways that were used](cs-dijkstra-graph.svg)

```py
import heapq
roads = {"A": {"B": 4, "C": 1}, "B": {"D": 1}, "C": {"B": 2, "D": 5}, "D": {"E": 3}, "E": {}}

def dijkstra(graph, start):
    distance, before = {start: 0}, {}
    queue, done = [(0, start)], set()
    while queue:
        d, place = heapq.heappop(queue)              # the nearest place not dealt with yet
        if place in done: continue                   # an old entry: we already found a better one
        done.add(place); print(f"  {place} final with {d}")
        for next_place, cost in graph[place].items():
            new = d + cost
            if new < distance.get(next_place, float("inf")):
                distance[next_place], before[next_place] = new, place
                heapq.heappush(queue, (new, next_place))
    return distance, before

distance, before = dijkstra(roads, "A")
way = ["E"]
while way[-1] in before: way.append(before[way[-1]])
print("distances:", distance); print("way to E:", " -> ".join(reversed(way)))
```

Output:

```text
  A final with 0
  C final with 1
  B final with 3
  D final with 4
  E final with 7
distances: {'A': 0, 'B': 3, 'C': 1, 'D': 4, 'E': 7}
way to E: A -> C -> B -> D -> E
```

Look at B: the direct way costs 4, via C only 3. When Dijkstra deals with C, the better value is entered. The old entry (4, B) is still in the queue and is skipped later.

<b>Why is it right?</b> The place with the smallest distance cannot be reached more cheaply by a detour, because every detour goes via places that are <b>further away</b>, and no road costs less than nothing.

### And that is why it fails with negative costs

```py
import heapq
g = {"A": {"B": 2, "C": 5}, "B": {"D": 1}, "C": {"B": -4}, "D": {}}
def dijkstra(graph, start):
    dist, queue, done = {start: 0}, [(0, start)], set()
    while queue:
        d, u = heapq.heappop(queue)
        if u in done: continue
        done.add(u)
        for v, c in graph[u].items():
            if v not in done and d + c < dist.get(v, 1e9): dist[v] = d + c; heapq.heappush(queue, (d + c, v))
    return dist
def bellman_ford(graph, start):
    dist = {v: float("inf") for v in graph}; dist[start] = 0
    edges = [(u, v, c) for u in graph for v, c in graph[u].items()]
    for _ in range(len(graph) - 1):                       # a shortest way has at most V - 1 edges
        for u, v, c in edges: dist[v] = min(dist[v], dist[u] + c)
    if any(dist[u] + c < dist[v] for u, v, c in edges): return "negative circle: it gets cheaper for ever"
    return dist
print("Dijkstra:    ", dijkstra(g, "A")); print("Bellman-Ford:", bellman_ford(g, "A"))
g["D"] = {"C": 1}; print("with D -> C: ", bellman_ford(g, "A"))
```

Output:

```text
Dijkstra:     {'A': 0, 'B': 2, 'C': 5, 'D': 3}
Bellman-Ford: {'A': 0, 'B': 1, 'C': 5, 'D': 2}
with D -> C:  negative circle: it gets cheaper for ever
```

What are negative costs? Not with roads. But with money: a discount, a refund. And with exchange rates a negative circle means: change round in a circle and have more in the end than before.

---

## A*: with a sense of direction

Dijkstra spreads in all directions equally, even away from the target. A* adds an <b>estimate</b> of how far it still is, for example as the crow flies.

```py
import heapq
def search(size, start, goal, walls, estimate):
    dist, queue, seen = {start: 0}, [(estimate(start), 0, start)], 0
    while queue:
        _, d, p = heapq.heappop(queue)
        if d > dist[p]: continue
        seen += 1
        if p == goal: return d, seen
        for q in ((p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1)):
            if 0 <= q[0] < size and 0 <= q[1] < size and q not in walls and d + 1 < dist.get(q, 1e9):
                dist[q] = d + 1; heapq.heappush(queue, (d + 1 + estimate(q), d + 1, q))
walls = {(20, y) for y in range(5, 30)}; start, goal = (10, 20), (35, 20)
for name, h in (("Dijkstra", lambda p: 0), ("A*", lambda p: abs(p[0] - goal[0]) + abs(p[1] - goal[1]))):
    length, seen = search(40, start, goal, walls, h); print(f"{name:<9} length {length}, squares looked at: {seen}")
```

Output:

```text
Dijkstra  length 45, squares looked at: 1444
A*        length 45, squares looked at: 476
```

Same length, but fewer squares looked at. The condition: the estimate must never be <b>too high</b>. Otherwise the shortest way may be missed.

Navigation systems go much further: they calculate shortcuts for motorways in advance. [Google Maps System Design](/wiki/system-design/google-maps-system-design)

---

## All pairs: Floyd-Warshall

Three loops, one line. "Is it shorter if I go via k?"

```py
INF = float("inf"); names = "ABCD"
d = [[0, 3, INF, 7], [8, 0, 2, INF], [5, INF, 0, 1], [2, INF, INF, 0]]
for k in range(4):                          # k must be the OUTER loop
    for i in range(4):
        for j in range(4): d[i][j] = min(d[i][j], d[i][k] + d[k][j])
print("     " + "  ".join(names)); [print("  ", n, row) for n, row in zip(names, d)]
```

Output:

```text
     A  B  C  D
   A [0, 3, 5, 6]
   B [5, 0, 2, 3]
   C [3, 6, 0, 1]
   D [2, 5, 7, 0]
```

O(V³): with 400 places 64 million steps, with 10,000 a trillion. So only for small graphs.

---

## The minimum spanning tree

Connect all places as cheaply as possible. The result never contains a circle (one edge of it would be superfluous) and has exactly <b>V − 1</b> edges.

![Kruskal takes the cheapest edges that do not close a circle](cs-mst-kruskal.svg)

```py
edges = [("Pune", "Mumbai", 4), ("Pune", "Goa", 7), ("Mumbai", "Goa", 9), ("Mumbai", "Surat", 3), ("Surat", "Goa", 12), ("Goa", "Hubli", 2), ("Pune", "Hubli", 6)]
boss = {}
def find(x):
    boss.setdefault(x, x)
    while boss[x] != x: boss[x] = boss[boss[x]]; x = boss[x]
    return x
total = 0
for a, b, cost in sorted(edges, key=lambda e: e[2]):
    if find(a) == find(b): print(f"  {a} - {b} ({cost}): would close a circle"); continue
    boss[find(a)] = find(b); total += cost; print(f"  {a} - {b} ({cost}): taken")
print("total:", total)
```

Output:

```text
  Goa - Hubli (2): taken
  Mumbai - Surat (3): taken
  Pune - Mumbai (4): taken
  Pune - Hubli (6): taken
  Pune - Goa (7): would close a circle
  Mumbai - Goa (9): would close a circle
  Surat - Goa (12): would close a circle
total: 15
```

That is <b>Kruskal</b>. The check for circles comes from [Tries and Union-Find](/wiki/computer-science/tries-and-union-find).

<b>Prim</b> does it differently: begin at one place and always add the cheapest edge that leads to a <b>new</b> place. It looks almost exactly like Dijkstra, with one difference: what counts is the length of the <b>edge</b>, not the distance from the start.

| | Kruskal | Prim |
|---|---|---|
| Thinks in | Edges | Places |
| Needs | Sorting + union-find | Priority queue |
| Good with | Few edges | Many edges |

### Attention: not the same

The spanning tree does <b>not</b> contain the shortest ways. In the example, Mumbai → Goa costs 9 directly. In the tree you have to go via Pune and Hubli: 4 + 6 + 2 = 12.

---

## Common mistakes

- <b>Dijkstra with negative costs.</b>
- <b>Taking BFS although the costs differ.</b> Fewest <b>edges</b> is not the same as <b>shortest</b>.
- <b>Marking a place as finished when it is put in the queue.</b> Only when it is taken out.
- <b>Forgetting the old entries in the queue.</b> Still right, but slow.
- <b>Confusing shortest path and spanning tree.</b>

---

## Deep dive (interview Q&A)

<toggle>
How does Dijkstra's algorithm work?

It always takes the unfinished node with the smallest known distance, declares it final and improves the distances of its neighbours. A priority queue provides the next node.
</toggle>

<toggle>
Why does it not work with negative edges?

It assumes that a node taken out cannot be reached more cheaply later. A negative edge could make exactly that possible.
</toggle>

<toggle>
What is the difference between Dijkstra and A*?

A* adds an estimate of the remaining distance. If it never overestimates, the result remains optimal and fewer nodes are examined.
</toggle>

<toggle>
What is a minimum spanning tree?

A set of V − 1 edges that connects all nodes with the lowest total cost.
</toggle>

<toggle>
What is the difference between Kruskal and Prim?

Kruskal sorts all edges and takes those that do not form a cycle. Prim lets one tree grow from a starting node.
</toggle>

<toggle>
How do you detect a negative cycle?

With Bellman-Ford: if a distance still improves after V − 1 rounds.
</toggle>

---

## Interview cheatsheet

- Equal → BFS, positive → Dijkstra, negative → Bellman-Ford.
- Take out = final.
- A*: distance + estimate, never too high.
- Floyd: k outside.
- MST: V − 1 edges, not the shortest ways.

## Where this leads

- [Greedy Algorithms and Dynamic Programming](/wiki/computer-science/greedy-algorithms-and-dynamic-programming): Dijkstra and Kruskal are greedy
- [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing): how routers use these methods
- [Google Maps System Design](/wiki/system-design/google-maps-system-design): routes for the whole world
- [Design Uber](/wiki/system-design/design-uber): who is nearest?

Sources: own programs, run in Python 3.13. The running times are standard textbook values.
