---
title: "Graphs: BFS and DFS"
slug: "graphs-bfs-and-dfs"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2016
icon: "🕸️"
cover: "https://images.unsplash.com/photo-1594047752131-1ec0a6dfa4fc"
coverPosition: "50%"
---

<callout icon="🕸️" color="blue_bg">
<b>A graph is a set of things and the connections between them. Many problems become simple once you draw them that way.</b>

- Things are <b>nodes</b>, connections are <b>edges</b>. Edges can have a direction and a weight
- <b>Breadth-first search</b> spreads out evenly and finds the shortest route in steps
- <b>Depth-first search</b> follows one path to its end and then backs up. Good for circles, order and exploring everything
</callout>


<table-of-contents />

---

## In plain words

Think of a metro map. Stations are nodes, tracks are edges. The map does not show the true distances or streets. It keeps only what matters: what is connected to what.

Now you drop your keys somewhere in the metro. Two ways to search:

- <b>Breadth-first:</b> check all stations one stop away, then all two stops away, and so on. Like ripples in water.
- <b>Depth-first:</b> ride one line to its end, come back to the last junction, try the next branch. Like exploring a maze with one hand on the wall.

Where the comparison stops: you would recognise a station you have already visited. A program walks in circles for ever unless you make it write down where it has been.

---

## The words

| Word | Meaning | Example |
| --- | --- | --- |
| Directed | The edge has an arrow | "Asha follows Ben" |
| Undirected | Goes both ways | "Asha and Ben are friends" |
| Weighted | The edge has a number | Kilometres, cost |
| Degree | Number of edges at a node | Number of friends |
| Cycle | A path that comes back to its start | A follows B follows C follows A |
| DAG | Directed, without cycles | Steps of a build: this before that |
| Connected | Every node can be reached from every other | |

A tree is a special graph: connected and without cycles. A linked list is an even more special one.

---

## How to store it

![The same graph in two forms](cs-graph-storage.svg)

| | Adjacency list | Adjacency matrix |
| --- | --- | --- |
| Idea | For each node, a list of its neighbours | A table with a 1 where there is an edge |
| Memory | Nodes + edges | Nodes × nodes |
| "Who are the neighbours?" | Quick | Go through a whole row |
| "Are A and B connected?" | Look through a list | Instant |
| Choose it for | Almost everything: real graphs have few edges per node | Small, dense graphs |

A social network with a billion people and 300 friends each needs about 300 billion entries as a list. As a table it would need a billion billion.

---

## Breadth-first search (BFS)

Use a queue. Take the oldest, look at its neighbours, put the new ones at the back. Because everything one step away is finished before anything two steps away, the first time you reach a node is by a <b>shortest route</b>, counted in steps.

```py
from collections import deque
metro = {"Airport": ["Museum"], "Museum": ["Airport", "Market", "Park"], "Market": ["Museum", "Station"],
         "Park": ["Museum", "Station", "Zoo"], "Station": ["Market", "Park", "Harbour"], "Zoo": ["Park"], "Harbour": ["Station"]}

def shortest(graph, start, goal):
    came_from, queue = {start: None}, deque([start])
    while queue:
        here = queue.popleft()
        if here == goal:
            path = []
            while here: path.append(here); here = came_from[here]
            return path[::-1]
        for nxt in graph[here]:
            if nxt not in came_from:            # also our note of where we have been
                came_from[nxt] = here; queue.append(nxt)

print(" -> ".join(shortest(metro, "Airport", "Harbour")))
```

Output:

```text
Airport -> Museum -> Market -> Station -> Harbour
```

Note where a node is marked as seen: when it is <b>put into</b> the queue, not when it is taken out. Otherwise the same node is queued many times.

---

## Depth-first search (DFS)

Go as deep as you can, then step back. With recursion the call stack does the stepping back for you.

### Is there a circle?

Give each node one of three states: not visited, being visited, finished. If you run into a node that is <b>being visited</b>, you have come back to your own path: a circle.

```py
def find_cycle(graph):
    state, path = {}, []
    def visit(n):
        state[n] = "open"; path.append(n)
        for m in graph.get(n, []):
            if state.get(m) == "open": return path[path.index(m):] + [m]
            if m not in state and (c := visit(m)): return c
        state[n] = "done"; path.pop()
    for n in graph:
        if n not in state and (c := visit(n)): return " -> ".join(c)
    return "no circle"
print(find_cycle({"app": ["db", "auth"], "auth": ["db"], "db": []}))
print(find_cycle({"app": ["auth"], "auth": ["users"], "users": ["app"]}))
```

Output:

```text
no circle
app -> auth -> users -> app
```

The same check finds deadlocks: draw an arrow from everyone who waits to the one they wait for: [Deadlocks](/wiki/computer-science/deadlocks).

---

## Topological sort: what comes first?

You have tasks, and some must be done before others. Find an order that respects every arrow. It exists exactly when there is no circle.

The method (Kahn's): count how many things each task still waits for. Do everything that waits for nothing. Cross it off for the others. Repeat.

```py
from collections import deque
def order(needs):                                    # task -> what it needs first
    waiting = {t: len(n) for t, n in needs.items()}
    unlocks = {t: [u for u, n in needs.items() if t in n] for t in needs}
    ready, done = deque(sorted(t for t, w in waiting.items() if w == 0)), []
    while ready:
        t = ready.popleft(); done.append(t)
        for u in unlocks[t]:
            waiting[u] -= 1
            if waiting[u] == 0: ready.append(u)
    return done if len(done) == len(needs) else "impossible, there is a circle"

print(order({"load raw": [], "clean": ["load raw"], "load rates": [], "convert": ["clean", "load rates"], "report": ["convert"]}))
print(order({"a": ["b"], "b": ["a"]}))
```

Output:

```text
['load rates', 'load raw', 'clean', 'convert', 'report']
impossible, there is a circle
```

Build tools, package managers, spreadsheets and data pipelines all do this.

---

## Costs

Both searches look at every node once and at every edge once (twice if undirected): O(nodes + edges). BFS may need a lot of memory for wide graphs, because the queue holds a whole ring. DFS needs memory for the longest path.

| Question | Tool |
| --- | --- |
| Fewest steps from A to B | BFS |
| Cheapest route with weights | Dijkstra: [Shortest Paths and Spanning Trees](/wiki/computer-science/shortest-paths-and-spanning-trees) |
| Can I get there at all? | Either |
| Is there a circle? | DFS |
| In which order? | Topological sort |
| Which groups are connected? | Either, starting again from every unvisited node, or [Tries and Union-Find](/wiki/computer-science/tries-and-union-find) |

### Grids are graphs too

A map of squares is a graph in which every square is connected to its four neighbours. "How many islands are there?" is counting connected groups:

```py
def islands(rows):
    land = {(r, c) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == "#"}; count = 0
    while land:
        count += 1; stack = [land.pop()]
        while stack:
            r, c = stack.pop()
            for n in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if n in land: land.remove(n); stack.append(n)
    return count
print(islands(["##..#", "#...#", "...#.", ".#..."]))
```

Output:

```text
4
```

---

## Common mistakes

- Forgetting to remember visited nodes, and going round for ever.
- Using BFS for the cheapest route when edges have different weights. Fewest steps is not cheapest.
- Deep recursion on a long chain. Use your own stack.
- Forgetting that a graph may consist of several separate pieces.

---

## Deep dive (interview Q&A)

<toggle>
When BFS and when DFS?

BFS for the fewest steps or for everything near. DFS for circles, ordering, and when you must explore whole paths.
</toggle>

<toggle>
Why does BFS find the shortest path without weights?

It finishes all nodes at distance d before any at distance d + 1. The first arrival cannot be beaten.
</toggle>

<toggle>
How would you find friends of friends?

BFS that stops after two levels, leaving out the person and their direct friends.
</toggle>

<toggle>
How do you detect a circle in a directed graph?

DFS with three states, or a topological sort that does not manage to use every node.
</toggle>

---

## Interview cheatsheet

- Adjacency list unless the graph is small and dense.
- BFS: queue, fewest steps. DFS: stack or recursion, circles and order.
- Mark a node when you queue it.
- O(nodes + edges).
- "Depends on", "before", "requires": topological sort.

## Where this leads

- [Design a Web Crawler](/wiki/system-design/design-a-web-crawler): BFS over billions of pages
- [Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow): a pipeline is a DAG
- [Google Maps System Design](/wiki/system-design/google-maps-system-design): the road network as a weighted graph

Sources: [Python collections](https://docs.python.org/3/library/collections.html). All programs were run in Python 3.
