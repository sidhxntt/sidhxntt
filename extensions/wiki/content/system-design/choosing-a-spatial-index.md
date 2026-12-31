---
title: "Choosing a Spatial Index"
slug: "choosing-a-spatial-index"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3017
icon: "⚗️"
cover: "/wiki/covers/nasa-orion-nebula.jpg"
coverPosition: "0%"
---

<callout icon="🚲" color="green_bg">
**Lorry, sports car or bicycle? It depends on what you are carrying and how far.** The same goes for spatial indexes.

- First use what your database already has
- Things that move: grid. Counting by area: H3. Worldwide: S2
- Fewer than about ten thousand places: no index at all
</callout>

<table-of-contents />

---

## In plain words

You want to go shopping in the next street. Do you take a lorry, a sports car, or a bicycle? The question is not which vehicle is best, but **what you are carrying and how far.**

It is the same with spatial indexes. This page does not explain them again (each has its own page), it only helps you choose.

---

## The short answer

> **You have a normal database and one city or country? Use what is built into it.** PostGIS in PostgreSQL, `GEOSEARCH` in Redis, `geo_distance` in Elasticsearch. Finished.

Most people do not need the rest of this page. You do need it if one of these applies:

- Millions of things move all the time
- You count and compare **by area**
- Worldwide, including the far north
- Your database cannot do geography at all (DynamoDB, Cassandra)

---

## What they are, in one line

| | Picture | Page |
| --- | --- | --- |
| **Geohash** | A word for each box. Same beginning, same area | [Geohash](/wiki/system-design/geohash) |
| **Quadtree** | Divided further where it is crowded | [QuadTrees](/wiki/system-design/quadtrees) |
| **R-tree** | Tight rectangles around groups. Inside PostGIS | |
| **H3** | Hexagons, all neighbours equally far | [H3 Hexagonal Hierarchical Spatial Index](/wiki/system-design/h3-hexagonal-hierarchical-spatial-index) |
| **S2** | A cube around the earth, one number per place | [Google's S2 Library](/wiki/system-design/googles-s2-library) |

---

## Compared

| | Geohash | Quadtree, R-tree | H3 | S2 |
| --- | --- | --- | --- | --- |
| Crowded city, empty country | Fixed boxes, weak | **Adapts** | Several levels help | Several levels help |
| Things that move | **Cheap** | Expensive | **Cheap** | **Cheap** |
| The nearest ten | Ring by ring | **Directly** | Ring by ring | Ring by ring |
| Counting by area | Passable | Bad, unequal boxes | **Best** | Good |
| Outlines (zones) | Weak | **R-tree: good** | Good | **Very good** |
| Works in every database | **Yes, as text** | Needs support | Yes, as a number | Yes, as a number |
| Effort | Little | None, if built in | Library | Library |

### How large do the boxes really get? Calculated

| | Quito | Delhi | Oslo | Tromsø | Largest to smallest |
| --- | --- | --- | --- | --- | --- |
| Geohash, 6 letters (km²) | 0.75 | 0.66 | 0.38 | 0.26 | Shrinks to nothing at the pole |
| H3, level 7 (km²) | 5.89 | 5.36 | 3.70 | 3.85 | About 2 times |
| S2, level 13 (km²) | 1.29 | 1.43 | 1.32 | 1.48 | About 2 times |

So neither H3 nor S2 is exactly even, as is often claimed. But both stay within a factor of two everywhere on earth.

---

## The questions, in this order

![Flow diagram: Can your database do geography?, More than about 10,000 position changes a second?, Take what is built in, Current positions in Redis, or your own grid in memory, Mainly counting by area?, H3, Worldwide, or with outlines?, S2, Geohash](diagram:flow-3538073702c1.svg)

---

## Examples

| Task | Choice | Reason |
| --- | --- | --- |
| Restaurants in one country | PostGIS | They do not move, and it is built in |
| Drivers and riders | Redis or H3 in memory | 25,000 changes a second |
| Price by demand per area | H3 | Comparing neighbours |
| Flats for sale, with an outline drawn by hand | PostGIS | Real outlines |
| Is this customer in our delivery zone? | PostGIS, or S2 when there are very many | Outlines |
| Weather, ships, whole earth | S2 or H3 | Poles, date line |
| "Friends near me" in DynamoDB | Geohash | Only text is possible |
| World of a game, in memory | Quadtree | Uneven, one machine |

---

## Doing two things at once

Nobody forces you to choose only one. Common in practice:

- **PostGIS** for the stock data and exact outlines
- **Redis** for the current positions
- **An H3 column** in the warehouse for evaluations

As the coordinates are always stored as well, you can calculate any number from them at any time. So **a later change is not a catastrophe:** add a column, fill it in the background, switch the search over.

---

## Whichever you take

1. **Store the coordinates.** The box is only an aid
2. **Own box and neighbours,** then measure exactly
3. **Filter with it:** "open now", "free". Best in the same step
4. **A limit** for the radius and the number of results
5. **Test at the edges:** date line, equator, border between two boxes, 200 places in the same spot

---

## Common mistakes

- H3 because Uber uses it, for 5,000 shops
- Building a quadtree yourself
- Testing only in one's own city
- Mixing up the order of longitude and latitude between two systems

---

## Deep dive (interview Q&A)

<toggle>
You have 200 drivers and 1,000 restaurants. Which index?

None. Calculate all distances, that takes less than a millisecond. An index is worth it from some ten thousand. Saying this in an interview shows that you calculate before you build.
</toggle>

<toggle>
How does it go on when one machine is no longer enough?

By region, with a coarse box as the key. Rides in Delhi never concern Mumbai, so this cut is natural. Copies for reading, and very busy cities on machines of their own.
</toggle>

---

## Interview cheatsheet

- First: what is built in?
- Moves: grid. Uneven and at rest: tree. Counting: H3. Worldwide with outlines: S2. Only text possible: geohash
- Always the coordinates, always the neighbours, always measure
- Under 10,000 things: just calculate

Numbers: calculated with the libraries h3 and s2sphere
