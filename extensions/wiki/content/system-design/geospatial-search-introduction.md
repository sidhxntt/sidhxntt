---
title: "Geospatial Search Introduction"
slug: "geospatial-search-introduction"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3010
icon: "🌏"
cover: "https://images.unsplash.com/photo-1451187580459-43490279c0fa"
coverPosition: "50%"
---

<callout icon="🍕" color="green_bg">
**To find pizza nearby, nobody measures the distance to every pizzeria in the country. You look at the squares around you on the map.**

- A normal index only gives a strip around the earth
- Find roughly by boxes, then measure exactly
- Always look into the neighbouring boxes as well
</callout>

<table-of-contents />

---

## In plain words

You stand in a strange town and want pizza. Which way of searching is sensible?

- **Ask every pizzeria in the country how far away it is,** and then take the nearest. Correct, but absurd
- **Take a map with squares,** look into your square and the ones around it, and measure only those few

Computers do the second. The whole topic of **geospatial search** is: *how do I find the right squares quickly?* The pages after this one show different ways of drawing the squares.

---

## Why a normal index is not enough

A place consists of two numbers: **latitude** (north-south) and **longitude** (east-west). A normal index sorts by **one** thing, like a telephone book.

If you search with an index on latitude, you get a **strip** around the whole earth. Madrid, New York and Beijing lie in nearly the same strip.

I tried it with 3 million places around Delhi. How many are in a square of about 1 km?

![One sorted column gives a strip, a spatial index gives the square](sd-geointro-strip.svg)

| PostgreSQL 16 | Rows looked at | Found | Time |
| --- | --- | --- | --- |
| No index | 3,000,000 | 442 | 168 ms |
| Index on latitude | 37,083 | 442 | 27 ms |
| Spatial index (GiST) | 442 | 442 | **0.3 ms** |

The normal index helps a little, but it still looks at 84 wrong places for each right one. The spatial one goes straight there. And "the ten nearest" took 0.05 ms.

---

## The recipe is always the same

![Flow diagram: Where am I, and how far?, Which squares does it touch?, Fetch the places in them, Measure exactly, drop the corners, Sort, filter: open now](diagram:flow-b30630f9535e.svg)

A rough step first, then an exact one. (You know it from [The Two-Stage Processing Pattern](/wiki/system-design/the-two-stage-processing-pattern).) The third step is necessary because a circle never fits exactly into squares.

### Measuring on a ball

The earth is round, so school geometry is not enough. One degree of longitude is 111 km at the equator, 98 km in Delhi, and 56 km in Oslo. The usual formula is called **haversine**:

```python
from math import asin, cos, radians, sin, sqrt


def km(lat1, lng1, lat2, lng2):
    lat1, lng1, lat2, lng2 = map(radians, (lat1, lng1, lat2, lng2))
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(a))


def wrong(lat1, lng1, lat2, lng2):                    # treats degrees as if they were all equal
    return 111.2 * sqrt((lat2 - lat1) ** 2 + (lng2 - lng1) ** 2)


for name, *p in [("India Gate - Red Fort", 28.6129, 77.2295, 28.6562, 77.2410),
                 ("Oslo - Stockholm", 59.913, 10.752, 59.329, 18.069)]:
    print(f"{name:<22} right: {km(*p):6.1f} km   school geometry: {wrong(*p):6.1f} km")
```

```txt
India Gate - Red Fort  right:    4.9 km   school geometry:    5.0 km
Oslo - Stockholm       right:  416.3 km   school geometry:  816.2 km
```

In the far north, school geometry is wrong by nearly double.

(And this is "as the crow flies". The way by road is another matter, see [Google Maps System Design](/wiki/system-design/google-maps-system-design).)

---

## Two families

**1) Cut the world into fixed boxes** (*grid*). Each place gets the number of its box, and this number can be put into any normal database. Finding = "all with box number 4711".

**2) Cut as finely as necessary** (*tree*). Where there are many places, small boxes, and in the desert one large one.

| | Idea | Page |
| --- | --- | --- |
| **Geohash** | Boxes with a name such as `ttnfv`. The longer, the smaller | [Geohash](/wiki/system-design/geohash) |
| **Quadtree** | Split into four until each box is small enough | [QuadTrees](/wiki/system-design/quadtrees) |
| **H3** | Hexagons. All neighbours equally far away | [H3 Hexagonal Hierarchical Spatial Index](/wiki/system-design/h3-hexagonal-hierarchical-spatial-index) |
| **S2** | A cube around the globe, with one clever line through all boxes | [Google's S2 Library](/wiki/system-design/googles-s2-library) |
| **R-tree** | Rectangles around groups of places. That is what is inside PostGIS and GiST | |

Behind geohash and S2 there is a trick that turns two directions into one line: [Space-Filling Curves and Hilbert’s Curve](/wiki/system-design/space-filling-curves-and-hilberts-curve). And if you only want to know what to take: [Choosing a Spatial Index](/wiki/system-design/choosing-a-spatial-index).

---

## The trap that everyone falls into once

You stand right at the edge of your box. The pizzeria is 20 metres away, but in the **next** box. If you only look into your own, you will not find it.

**So always look into the neighbouring boxes as well.** With squares there are nine in total, with hexagons seven.

---

## Things that move

Pizzerias stay where they are. Drivers do not: 100,000 drivers, each reports every 4 seconds, that is 25,000 changes a second.

- Do not write each position into the main database. Keep the current one in memory, for example in Redis (`GEOADD`, `GEOSEARCH`)
- Give it an expiry. A driver who has not reported for 30 seconds is not there
- Prefer fixed boxes to trees, because changing a box number is cheap, and rebuilding a tree is not

Everything about it: [Design Uber](/wiki/system-design/design-uber).

---

## Common mistakes

- Swapping latitude and longitude. Some interfaces want one order, others the other. A pizzeria in the sea is a sure sign
- Forgetting the neighbouring boxes
- Forgetting that after 180 degrees east comes 180 degrees west
- First the 20 nearest, then filtering "open now". Two remain. Fetch more, or filter before

---

## Deep dive (interview Q&A)

<toggle>
"The nearest ten" instead of "within 2 km". What changes?

You do not know beforehand how far you must look. Begin with your own box and its neighbours. Fewer than ten? Go one ring further. Careful: if you have ten, there may still be a nearer one in the next ring. So go one ring beyond. Trees can do that by themselves, by looking at the nearest branch first.
</toggle>

<toggle>
How do I distribute it over many machines?

By region: large boxes as the key. But Mumbai has more work than a stretch of desert, so give busy boxes a machine of their own, or divide them further. A request at the edge asks two machines.
</toggle>

<toggle>
How do I find out in which delivery zone a customer is?

The other way round: the areas are stored and one point is asked. Cover each zone with boxes and store "box to zone". Look up the box of the customer, and only at the edges calculate exactly whether the point is inside the outline.
</toggle>

---

## Interview cheatsheet

- Two directions, one sorted index: only gives a strip
- Boxes, then measure exactly
- Always the neighbours as well
- Grid for things that move, tree for uneven density
- Say the numbers: how many places, how many changes a second

Measurements: own run on PostgreSQL 16
