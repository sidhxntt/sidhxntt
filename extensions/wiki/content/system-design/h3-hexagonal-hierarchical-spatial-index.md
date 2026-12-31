---
title: "H3 Hexagonal Hierarchical Spatial Index"
slug: "h3-hexagonal-hierarchical-spatial-index"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3013
icon: "🎈"
cover: "https://images.unsplash.com/photo-1520299607509-dcd935f9a839"
coverPosition: "50%"
---

<callout icon="🐝" color="green_bg">
**H3 covers the earth with hexagons, because all six neighbours of a hexagon are equally far away.**

- 16 sizes, each about seven times smaller than the last
- Best for counting and comparing by area
- The hexagons are not all the same size, and twelve are pentagons
</callout>

<table-of-contents />

---

## In plain words

Lay tiles on a floor, once square ones and once hexagonal ones. Now stand on one and look at your neighbours.

- **Square:** four neighbours at the sides, and four at the corners. Those at the corners are **further away** (1.4 times as far)
- **Hexagon:** six neighbours, all **equally far** away

If you want to know "how many drivers are around me?", that is a great advantage: the hexagons around you form nearly a circle. Bees build that way too, for their own reasons.

**H3** covers the whole earth with such hexagons, in 16 sizes. Uber developed it and published it in 2018.

![Squares have two kinds of neighbours, hexagons only one](sd-h3-neighbours.svg)

---

## The sizes

| Level | Edge, on average | Area, on average | For |
| --- | --- | --- | --- |
| 3 | 69 km | 12,393 km² | A large region |
| 5 | 9.9 km | 253 km² | A city |
| 7 | 1.4 km | 5.2 km² | Part of a town |
| 8 | 531 m | 0.74 km² | Neighbourhood |
| 9 | 201 m | 0.11 km² | A few blocks |
| 11 | 29 m | 2,150 m² | Building |

From one level to the next: about **seven times** smaller. (One in the middle, six around it.)

---

## Using it

These calls and results are real (Python library `h3`, version 4):

```python
import h3

gate = h3.latlng_to_cell(28.6129, 77.2295, 9)              # India Gate, level 9
print("cell:           ", gate)
print("same, level 7:  ", h3.cell_to_parent(gate, 7))
print("cells in it:    ", len(h3.cell_to_children(h3.cell_to_parent(gate, 7), 9)))
print("rings around me:", [len(h3.grid_disk(gate, k)) for k in range(4)])

here = h3.cell_to_latlng(gate)
print("to the 6 neighbours, in m:",
      sorted(round(h3.great_circle_distance(here, h3.cell_to_latlng(n), "m")) for n in h3.grid_ring(gate, 1)))

fort = h3.latlng_to_cell(28.6562, 77.2410, 9)
print("steps to the Red Fort:", h3.grid_distance(gate, fort))
```

```txt
cell:            893da1143d3ffff
same, level 7:   873da1143ffffff
cells in it:     49
rings around me: [1, 7, 19, 37]
to the 6 neighbours, in m: [348, 349, 354, 354, 364, 364]
steps to the Red Fort: 15
```

- Each cell has a **number** (64 bits, usually written in this form). You put it in an ordinary column with an ordinary index
- **Rings:** 1, 7, 19, 37 cells. The formula: 1 + 3k(k+1)
- The neighbours are nearly equally far, 348 to 364 metres. Not exactly, because a ball cannot be tiled perfectly

---

## Searching: "drivers within 1 km"

1. My cell on level 9
2. How many rings? One ring reaches about 350 m further, so 3 to 4 rings. That is 37 to 61 cells
3. Fetch all drivers whose cell is among them. A simple `IN (...)`
4. Measure exactly

![Flow diagram: My cell, Rings around it 37 cells, Drivers with these cells, Exact distance, or time by road](diagram:flow-c7b23dda7a12.svg)

---

## What it is really good at: counting by area

Every order gets the number of its cell. Then "orders per area and hour" is a plain `GROUP BY`. The areas are **always the same and comparable**, unlike postcodes, which are sometimes tiny and sometimes huge.

- **Heat maps:** where is much going on?
- **Prices by demand:** requests and drivers per cell, compared with the neighbours
- **Coarser at will:** each cell knows its parent. Level 9 for the map, level 7 for the weekly report
- **Areas:** cover a delivery zone with cells, large ones inside and small ones at the edge (*compact*)
- **Tables of travel times:** from cell to cell instead of from address to address

---

## The small print

### Hexagons do not fit exactly into larger hexagons

Seven small ones together form a shape with a jagged edge, not a hexagon. So a place at the edge can lie in a small cell whose parent does **not** contain it exactly. For statistics that is unimportant. For "exactly inside this border?" always check exactly.

### They are not all the same size

You often read that. I measured 20,000 random cells on level 7: from 3.1 to 6.2 km². So up to **twice** as large, depending on where on earth. Within one city the difference is tiny. Whoever compares Delhi with Oslo should divide by the real area (`h3.cell_area`).

| Level 7 | |
| --- | --- |
| Quito | 5.89 km² |
| Delhi | 5.36 km² |
| Oslo | 3.70 km² |

### Twelve pentagons

A ball cannot be covered with hexagons alone. Look at a football: there are pentagons in between. H3 has exactly 12 on each level, and they were placed in the oceans. You will probably never meet one, but library functions may then return five neighbours.

---

## When to take it

**Good:** counting and comparing by area, matching drivers and riders, prices by area, heat maps.

**Less good:** a simple "cafés near me" in one city. For that, PostGIS or Redis is enough, without an additional library. And exact borders.

---

## Common mistakes

- Storing only a coarse level. You can always get coarser from fine, but not finer from coarse
- Too many rings: 20 rings are 1,261 cells. Better take one level coarser
- Taking old texts with old function names. In version 4 `geo_to_h3` became `latlng_to_cell`, and `k_ring` became `grid_disk`

---

## Deep dive (interview Q&A)

<toggle>
Which level should I choose?

Two considerations. First the question: what is "one area" for you? Second the numbers: on average there should be some entries in each cell, or you only see chance. For drivers in a dense city level 9, for a whole country level 5 or 6. Try two and look at the map.
</toggle>

<toggle>
Why not simply geohash?

For finding, geohash is sufficient. For **comparing** it is worse: in Tromsø its boxes are only a third as large as in Quito, and the neighbours at the corners are further away than those at the sides. That makes patterns on a heat map that do not exist.
</toggle>

---

## Interview cheatsheet

- Hexagons: six neighbours, equally far
- 16 levels, each about 7 times smaller
- Cell number in a normal column, rings with 7, 19, 37
- Strong at counting by area
- Know the limits: jagged parents, sizes differ, 12 pentagons

Numbers: calculated with the h3 library, version 4.5.1
