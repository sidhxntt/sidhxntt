---
title: "QuadTrees"
slug: "quadtrees"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3012
icon: "📅"
cover: "https://images.unsplash.com/photo-1604357209793-fca5dca89f97"
coverPosition: "51.71%"
---

<callout icon="🗺️" color="green_bg">
**A quadtree cuts the map finely where it is crowded and leaves it coarse where nothing is.**

- Too many places in a square: divide it into four
- When searching, whole branches are skipped at once
- Good for reading, bad for things that move
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Trees, Search Trees and B-Trees](/wiki/computer-science/trees-search-trees-and-b-trees)

## In plain words

A postman's district is not the same size everywhere. In the city centre it is three streets, in the country twenty villages. It is cut so that **everyone has about the same number of letters.**

A **quadtree** does that with a map. One large square. If there are too many places in it, it is divided into four. If one of these is still too full, it is divided into four again. In the desert it stays large.

---

## Building it

![Crowded areas are divided again and again, empty ones never](sd-quadtree-map.svg)

1. Begin with one square for everything
2. Put a place in the square that it belongs to
3. More than, say, 50 in it? Divide into four, and distribute the 50
4. Go on

Every square knows its four children: north-west, north-east, south-west, south-east. That is the **tree**, and *quad* stands for four.

---

## Searching in it

Question: "What is inside this rectangle?" Start at the top:

- Square does not touch the rectangle: **forget it, with everything inside**
- It touches it: look at its four children
- No more children: check each place in it

The first point is the whole secret. With one comparison, a whole continent is ruled out.

```python
import random


class Quad:
    def __init__(self, x, y, size, room=50):
        self.box, self.room, self.points, self.children = (x, y, size), room, [], None

    def add(self, p):
        if self.children:
            return self._child(p).add(p)
        self.points.append(p)
        if len(self.points) > self.room and self.box[2] > 1e-6:         # too full: split into four
            x, y, s = self.box
            h = s / 2
            self.children = [Quad(x + dx * h, y + dy * h, h, self.room) for dy in (0, 1) for dx in (0, 1)]
            points, self.points = self.points, []
            for q in points:
                self._child(q).add(q)

    def _child(self, p):
        x, y, s = self.box
        return self.children[(p[0] >= x + s / 2) + 2 * (p[1] >= y + s / 2)]

    def find(self, x1, y1, x2, y2, stats):
        x, y, s = self.box
        stats["squares"] += 1
        if x > x2 or x + s < x1 or y > y2 or y + s < y1:
            return []                                                    # skip it with everything inside
        if self.children:
            return [p for c in self.children for p in c.find(x1, y1, x2, y2, stats)]
        stats["places"] += len(self.points)
        return [p for p in self.points if x1 <= p[0] <= x2 and y1 <= p[1] <= y2]

    def leaves(self):
        return [self] if not self.children else [l for c in self.children for l in c.leaves()]


random.seed(5)
city = [(random.gauss(300, 12), random.gauss(700, 12)) for _ in range(90_000)]      # 90% in the city
country = [(random.uniform(0, 1000), random.uniform(0, 1000)) for _ in range(10_000)]
tree = Quad(0, 0, 1000)
for p in city + country:
    tree.add(p)

stats = {"squares": 0, "places": 0}
found = tree.find(300, 700, 302, 702, stats)
check = [p for p in city + country if 300 <= p[0] <= 302 and 700 <= p[1] <= 702]
print(f"found {len(found)}, correct: {sorted(found) == sorted(check)}")
print(f"looked at {stats['squares']} squares and {stats['places']} places, instead of {len(city + country):,}")

sizes = [l.box[2] for l in tree.leaves()]
print(f"{len(sizes):,} end squares, the smallest {min(sizes):.2f} km wide, the largest {max(sizes):.0f} km")
```

```txt
found 407, correct: True
looked at 93 squares and 584 places, instead of 100,000
4,471 end squares, the smallest 0.49 km wide, the largest 62 km
```

The same tree has squares of half a kilometre and others that are more than a hundred times as wide. With a **fixed** grid you would have to decide: fine enough for the city (then millions of empty boxes in the country), or coarse (then thousands in one box in the centre).

### Within a radius, or the nearest

- **Radius:** first the rectangle around the circle, then measure exactly
- **The ten nearest:** always continue with the square that is **closest** at the moment. As soon as the next square is further away than the tenth place found, you are finished. Trees do this elegantly

---

## Choosing the capacity

- **Small** (10): little to check at the end, but a deep tree with a lot of administration
- **Large** (500): a flat tree, but a lot to check

50 to 100 is a common compromise.

And a **limit for the depth**: if 200 people live in the same tower block, they all have the same coordinates. Without a limit the tree would divide for ever.

---

## Changing

- **Adding** is cheap, and dividing happens seldom
- **Removing** leaves nearly empty squares. When four siblings together have become small enough, they are merged into one again
- **Things that move** are bad: a driver leaves one square and appears in another, 25,000 times a second, and everywhere there is dividing and merging. For this a fixed grid is better, see [Geohash](/wiki/system-design/geohash) and [H3 Hexagonal Hierarchical Spatial Index](/wiki/system-design/h3-hexagonal-hierarchical-spatial-index)

A common way out: build the tree **anew** in memory every few minutes, and exchange it as a whole. Reading then needs no locks.

---

## How large does it get?

100 million places, 100 per square on average half full: about 2 million end squares, plus a third as many above. If only the numbers of the places lie in the tree (8 bytes each), that is around 1 GB. It fits into the memory of **one** machine, and that is why it is so fast.

---

## Relatives

- **R-tree:** not fixed quarters, but rectangles that fit tightly round groups of places, and may overlap. Can store areas and lines as well, not only points. It is what is in PostGIS, SQLite and many others. In practice you usually use this, and not a home-made quadtree
- **k-d tree:** always divides into two, once left and right, once top and bottom, in the middle of the **points**
- **BKD tree:** a k-d tree for disks. In Elasticsearch
- **Octree:** the same in 3D, with eight children. In games

---

## Common mistakes

- No depth limit
- Writing one yourself, although PostGIS is available
- Using it for constantly moving things
- Forgetting that the "squares" on a globe become narrower towards the pole if you simply use degrees

---

## Deep dive (interview Q&A)

<toggle>
How do I distribute a quadtree over several machines?

Cut at a certain level: each larger square belongs to one machine, the full ones alone and several empty ones together. A small table at the front knows which belongs where. Copies of each for safety.
</toggle>

<toggle>
What happens when a machine restarts?

The tree is only in memory. It is rebuilt from the database, which takes minutes with 100 million places. So start the machines one after another, never all at once, and only let requests in when the tree is ready.
</toggle>

---

## Interview cheatsheet

- Too full: divide into four. Dense gets fine, empty stays coarse
- Searching: skip whole branches
- Capacity 50 to 100, and a depth limit
- Good for reading and "the nearest ten", bad for things that move
- In practice an R-tree in PostGIS
