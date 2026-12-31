---
title: "Designing a Map Rendering Service"
slug: "designing-a-map-rendering-service"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3016
icon: "🛶"
cover: "/wiki/covers/nasa-fingerprints-of-water-on-the-sand.jpg"
coverPosition: "60%"
---

<callout icon="🧩" color="green_bg">
**A digital map is an atlas with trillions of small pages, and your phone only fetches the few that fit on the screen.**

- Each level has four times as many tiles as the one before
- The phone calculates the address itself, so nothing is searched
- Drawing instructions instead of pictures: smaller and always sharp
</callout>

<table-of-contents />

---

## In plain words

An atlas does not have one page on which everything is. It has a page with the world, one with each continent, and one with each town. You open the page you need.

A digital map is an atlas with trillions of tiny pages, called **tiles**. The phone always fetches only the 10 to 20 that fit on the screen at the moment. If you move the map, a few more come. If you zoom in, you change to finer pages.

This page is about **drawing** the map. How a **route** is found is explained in [Google Maps System Design](/wiki/system-design/google-maps-system-design).

---

## The pyramid of tiles

![From one level to the next each tile becomes four](sd-maprender-pyramid.svg)

- **Level 0:** the whole world on **one** tile
- **Level 1:** 4 tiles
- **Level n:** 4 to the power of n tiles

| Level | Tiles | One tile shows about |
| --- | --- | --- |
| 0 | 1 | The world |
| 5 | 1,024 | A country |
| 10 | 1 million | A city |
| 15 | 1 billion | A few streets |
| 20 | 1.1 trillion | A house |

Every tile has an address of three numbers: **level, column, row**. From a place on earth it can simply be calculated:

```python
from math import asinh, atan, cos, degrees, pi, radians, sinh, tan


def tile(lat, lng, z):                          # which page of the atlas?
    n = 2 ** z
    x = (lng + 180) / 360 * n
    y = (1 - asinh(tan(radians(lat))) / pi) / 2 * n
    return z, int(x), int(y)


def corner(z, x, y):                            # and back: the top left corner
    n = 2 ** z
    return round(degrees(atan(sinh(pi * (1 - 2 * y / n)))), 4), round(x / n * 360 - 180, 4)


gate = (28.6129, 77.2295)                       # India Gate
for z in (0, 5, 10, 15):
    t = tile(*gate, z)
    width = 40075 / 2 ** z * cos(radians(gate[0]))
    print(f"level {z:>2}: /{t[0]}/{t[1]}/{t[2]}.pbf   starts at {corner(*t)}, {width:,.1f} km wide here")

w, h = 390, 844                                 # a phone screen, tiles of 256 points
print("tiles for one screen:", (w // 256 + 2) * (h // 256 + 2), "at most")
```

```txt
level  0: /0/0/0.pbf   starts at (85.0511, -180.0), 35,180.8 km wide here
level  5: /5/22/13.pbf   starts at (31.9522, 67.5), 1,099.4 km wide here
level 10: /10/731/427.pbf   starts at (28.6135, 76.9922), 34.4 km wide here
level 15: /15/23413/13664.pbf   starts at (28.6135, 77.2229), 1.1 km wide here
tiles for one screen: 15 at most
```

**Nothing has to be asked.** The phone calculates the address and fetches the file. No search, no database in between. That is why maps are so fast.

(The flat projection behind it is called *Web Mercator*. It keeps angles, so street corners look right, but it enlarges everything towards the poles. Beyond 85 degrees it simply ends.)

---

## Picture or drawing instructions?

**Raster tiles:** finished pictures (PNG). The phone only shows them. But they are large, blurred when you turn or zoom, and a dark version needs a second set.

**Vector tiles:** a list of instructions. "Street from here to here, name: Janpath, type: main road." The phone draws it itself with its graphics chip.

| | Pictures | Instructions |
| --- | --- | --- |
| Size | Larger | Usually several times smaller |
| Night mode, other language | New set needed | Only a different style |
| Turning, tilting, zooming smoothly | Ugly | Sharp |
| Work on the phone | None | Yes, costs battery |
| For | Satellite pictures, terrain | Nearly all street maps today |

---

## How the tiles are made

![Flow diagram: Raw data: streets, houses, rivers, Clean, join, Simplify for each level, Cut into tiles, CDN, Phone](diagram:flow-a9a4f68c74fc.svg)

**Simplifying is the art.** On the page with the world you do not want 60 million streets. For each level it is decided what appears: on 5 only motorways, on 12 main roads, on 16 also footpaths. And lines are drawn with fewer points: a coast with 100,000 bends becomes one with 200.

**Labels are difficult.** They must not overlap, should not jump when moving, and belong to several tiles at the same time. With vector tiles the phone decides that while drawing.

---

## Do I have to make them all beforehand?

One trillion tiles on level 20? Most of them show water, and nobody ever looks at them. So a mixture (you know it from [Pre-Computing Pattern](/wiki/system-design/pre-computing-pattern)):

- **Levels 0 to about 14: beforehand.** With vector tiles this is often enough, because the phone can enlarge level 14 up to 20 without losing sharpness
- **Finer ones: on request,** and then keep them
- **Empty ones** (water): one and the same file for all

---

## Getting them to people

Tiles are ideal for a CDN: everyone sees the same, and they change seldom. More than nine out of ten requests never reach your server.

**When a new street is built:** only the affected tiles are made anew, on every level the few that contain it. So that nobody sees the old one, the version stands in the address: `/v2026-12-31/15/23413/13664.pbf`. A new version is simply a new address, and nothing has to be deleted. See [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing).

**On the phone:** keep the last ones, so that the map also works in the underground. And fetch the tiles **around** the screen beforehand, then nothing is grey when you move.

---

## What lies on top

Map and additional information are separate layers:

- **Traffic:** changes every minute. Its own small tiles with a short expiry
- **Restaurants, stops:** also as tiles, or on request
- **My position, the route:** drawn by the phone

If you put everything into one tile, you would have to renew all of them every minute.

**Many points at once** (10,000 flats for sale): do not send all. Group them on the server by box, "37 here", and only show single ones when zoomed in. See [Choosing a Spatial Index](/wiki/system-design/choosing-a-spatial-index).

---

## Rough numbers

100 million people a day, 50 tiles each: 5 billion tiles a day, on average about 58,000 a second. With 20 KB each around 1.2 GB per second. With 95% from the CDN, about 3,000 a second remain for you, and that is manageable.

---

## Common mistakes

- Everything in one layer
- Making all levels beforehand
- Deleting tiles instead of putting the version into the address
- Measuring distances on the flat map. In Oslo everything looks twice as large as at the equator

---

## Deep dive (interview Q&A)

<toggle>
How does zooming look smooth when there are only whole levels?

The phone stretches the tiles of the level it has until the next one is there, and then exchanges them. With vector tiles lines stay sharp while stretching. Names fade in and out instead of suddenly appearing.
</toggle>

<toggle>
The government orders a border to be shown differently depending on the country. What do you do?

Maps really have this problem. The border is not cut into the general tiles, but lies in a small layer of its own, of which there are several versions. Which one is shown is decided by the country of the user.
</toggle>

---

## Interview cheatsheet

- Pyramid of tiles, 4 to the power of n, address = level, column, row
- The phone calculates the address: no search
- Vector: small, sharp, one set for all styles
- Coarse levels beforehand, fine ones on request
- CDN with the version in the address, traffic as its own layer
