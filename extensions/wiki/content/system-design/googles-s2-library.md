---
title: "Google's S2 Library"
slug: "googles-s2-library"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3015
icon: "🍖"
cover: "/wiki/covers/nasa-the-blue-marble.jpg"
coverPosition: "50%"
---

<callout icon="🧊" color="green_bg">
**S2 puts the globe into a cube, divides its sides again and again, and gives every place on earth one number.**

- "Is it inside this area?" becomes "is the number between these two?"
- No seam at the date line, no shrinking at the poles
- Strong with outlines such as delivery zones
</callout>

<table-of-contents />

---

## In plain words

Peel an orange and try to press the skin flat on the table. It tears. **A ball cannot be made flat without cheating somewhere.** On ordinary world maps, Greenland is therefore as large as Africa, although Africa is fourteen times larger.

**S2** cheats more cleverly:

1. Put the globe into a cardboard **box** and project it onto the six sides
2. Divide each side into four, each of these into four again, and so on
3. Lay **one thread** through all the little boxes of a side and number them

Now every place on earth has one single number, from the pole to the equator, and there is no seam at the date line. Google wrote S2 and made it available to everyone.

---

## The three building blocks

![From the ball to a number](sd-s2-steps.svg)

### 1) The cube

Each of the six sides only shows a sixth of the earth, so nothing is distorted very much. A correction additionally makes the boxes more even.

### 2) Dividing into four, 30 times

| Level | About how large | |
| --- | --- | --- |
| 0 | A whole side, 85 million km² | 6 of them |
| 10 | 81 km² | City |
| 13 | 1.3 km² | Neighbourhood |
| 15 | 0.08 km² | A few blocks |
| 20 | 77 m² | A house |
| 30 | Under 1 cm² | A fingertip |

### 3) The Hilbert curve

The boxes are numbered so that numbers next to each other are also places next to each other. Why this thread is better than others: [Space-Filling Curves and Hilbert’s Curve](/wiki/system-design/space-filling-curves-and-hilberts-curve).

---

## The really clever part: the number contains all levels

A small box inside a large one has a number that lies **within the range** of the large one. So "is it inside?" is only a comparison of numbers. Real output of the library:

```python
import s2sphere as s2

place = s2.CellId.from_lat_lng(s2.LatLng.from_degrees(28.6129, 77.2295))        # India Gate
box = place.parent(13)

print("the exact place, level", place.level(), "->", place.id())
print("its box on level 13        ->", box.id(), "short:", box.to_token())
print("this box goes from           ", box.range_min().id())
print("              to             ", box.range_max().id())
print("is the place inside?         ", box.range_min().id() <= place.id() <= box.range_max().id())
```

```txt
the exact place, level 30 -> 4110909988659279437
its box on level 13        -> 4110909994403102720 short: 390ce2dc
this box goes from            4110909977223233537
              to              4110910011582971903
is the place inside?          True
```

So you store **only** the exact number, once, with a normal index. And you can search on every level:

```sql
SELECT * FROM places WHERE s2 BETWEEN 4110909977223233537 AND 4110910011582971903;
```

---

## Searching: a circle becomes a few boxes

"Everything within 2 km." S2 looks for a mixture of large and small boxes that covers the circle. You say how many there may be:

```python
import s2sphere as s2

centre = s2.LatLng.from_degrees(28.6129, 77.2295)
circle = s2.Cap.from_axis_angle(centre.to_point(), s2.Angle.from_radians(2 / 6371.0))      # 2 km

for most in (4, 8, 30):
    cover = s2.RegionCoverer()
    cover.max_cells, cover.min_level, cover.max_level = most, 8, 18
    boxes = cover.get_covering(circle)
    area = sum(s2.Cell(b).exact_area() for b in boxes) * 6371.0 ** 2
    print(f"at most {most:>2} boxes: {len(boxes):>2} used, levels {min(b.level() for b in boxes)} to "
          f"{max(b.level() for b in boxes)}, they cover {area:5.1f} km² (the circle: {circle.area() * 6371.0 ** 2:.1f})")
```

```txt
at most  4 boxes:  4 used, levels 11 to 14, they cover  69.1 km² (the circle: 12.6)
at most  8 boxes:  8 used, levels 11 to 14, they cover  30.8 km² (the circle: 12.6)
at most 30 boxes: 24 used, levels 12 to 17, they cover  17.1 km² (the circle: 12.6)
```

Few boxes: few questions to the database, but more that does not belong to it. Many boxes: the opposite. Eight to twenty are usual. Then, as always, measure exactly.

The same works for any **outline**: a delivery zone, a district, a country.

---

## Compared with geohash

| | Geohash | S2 |
| --- | --- | --- |
| Shape | On a flat world map | On a cube around the ball |
| Size at the equator and in the north | 0.75 and 0.26 km² (6 letters, Quito and Tromsø) | 1.29 and 1.48 km² (level 13) |
| Date line, poles | A seam | No problem |
| Levels | 12, each 32 times finer | 31, each 4 times finer |
| Library | A few lines | Needed |

**Not all S2 boxes are the same size either.** Among 20,000 random ones on level 13, they went from 0.78 to 1.59 km², so a factor of two. But that is the limit everywhere on earth, while geohash boxes at the pole shrink to nothing.

---

## When to take it

**Good:** the whole world, areas with outlines, a database that can only do numbers (from-to), the poles, the date line. Google uses it, and MongoDB uses it for its `2dsphere` index.

**Less good:** statistics by area with neighbours, because squares have two kinds of neighbours ([H3 Hexagonal Hierarchical Spatial Index](/wiki/system-design/h3-hexagonal-hierarchical-spatial-index) is better). And for one city, all of this is too much.

---

## Common mistakes

- Storing the number as a signed number and being surprised by the sorting. The numbers use all 64 bits
- In JavaScript as a normal number: it loses the last digits
- Too many boxes in a covering: 500 from-to questions are slower than eight and a little too much

---

## Deep dive (interview Q&A)

<toggle>
How do I find neighbours in S2?

There are functions for it: 4 at the edges, 8 with the corners, also across the edges of the cube. But usually you do not need them. You describe the circle and let S2 make a covering.
</toggle>

<toggle>
How do I store areas instead of points?

Cover each area with boxes and write each box into a table: box, area. Then for a place: ask for its box **and all its larger ones** (only up to 31 numbers, because each larger one can be calculated). All areas that have one of them are candidates. Then check exactly.
</toggle>

---

## Interview cheatsheet

- Ball, cube, four parts again and again, one thread
- One 64-bit number, from-to instead of nine boxes
- Covering: a mixture of large and small boxes
- No seam, no shrinking at the pole
- Strong with outlines and worldwide

Numbers: calculated with the library s2sphere
