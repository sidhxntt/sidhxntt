---
title: "Geohash"
slug: "geohash"
section: "Domain Knowledge"
group: "Geospatial Search"
order: 3011
icon: "👾"
cover: "https://images.unsplash.com/photo-1501854140801-50d01698950b"
coverPosition: "50%"
---

<callout icon="🔤" color="green_bg">
**A geohash is a word for a place on earth. The same beginning means close together.**

- Made by halving the world again and again
- Works in every database, because it is only text
- Two people two metres apart can still have quite different words
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Binary, Bits and Bytes](/wiki/computer-science/binary-bits-and-bytes)

## In plain words

"Guess where I am." You ask only yes-or-no questions:

- Eastern half of the world? *Yes.*
- Northern half? *Yes.*
- Of that, the eastern half again? *No.*
- ...

After 30 questions you know the place to within a kilometre. Now write down the answers as a word: `ttnfv2`. That is a **geohash**.

The nice thing: whoever begins with the same answers stands in the same area. **The same beginning means close together.** And finding words with the same beginning is something every database can do, like looking up all names starting with "Mill" in a telephone book.

---

## Step by step

1. World: longitude from -180 to 180, latitude from -90 to 90
2. Halve the **longitude**. Right half: 1, left half: 0
3. Halve the **latitude**. Upper: 1, lower: 0
4. Continue taking turns
5. Every 5 answers become one letter (32 possible characters: digits and letters, without a, i, l, o, so that nothing gets confused)

![Each question halves the area, once from the side and once from above](sd-geohash-halves.svg)

```python
LETTERS = "0123456789bcdefghjkmnpqrstuvwxyz"


def encode(lat, lng, length):
    lats, lngs, bits, east_west = [-90.0, 90.0], [-180.0, 180.0], [], True
    while len(bits) < length * 5:
        rng, value = (lngs, lng) if east_west else (lats, lat)
        middle = sum(rng) / 2
        bits.append(value >= middle)
        rng[0 if value >= middle else 1] = middle          # keep the half where the point is
        east_west = not east_west
    return "".join(LETTERS[int("".join("1" if b else "0" for b in bits[i:i + 5]), 2)]
                   for i in range(0, len(bits), 5))


for name, lat, lng in [("India Gate", 28.6129, 77.2295), ("300 m further", 28.6129, 77.2326),
                       ("Red Fort", 28.6562, 77.2410), ("Eiffel Tower", 48.8584, 2.2945)]:
    print(f"{name:<14}", encode(lat, lng, 8))
print("two people, 2 m apart:", encode(51.5, -0.00001, 8), encode(51.5, 0.00001, 8))
```

```txt
India Gate     ttnfv2uf
300 m further  ttnfv2z4
Red Fort       ttngj8tn
Eiffel Tower   u09tunqu
two people, 2 m apart: gcpuzzrc u10hbp21
```

Look at the last line. **Two people standing two metres apart have nothing in common in their words,** because between them runs the very first dividing line, longitude 0. This is the great weakness, more on that in a moment.

---

## How large are the boxes?

| Letters | At the equator (wide x high) | For |
| --- | --- | --- |
| 4 | 39 km x 20 km | Region |
| 5 | 4.9 km x 4.9 km | Part of a town |
| 6 | 1.2 km x 0.6 km | Neighbourhood |
| 7 | 153 m x 153 m | Block |
| 8 | 38 m x 19 m | Building |
| 9 | 4.8 m x 4.8 m | Parking space |

**Further north they get narrower,** because the lines of longitude come together at the pole. The same box with six letters:

| | Wide | Area |
| --- | --- | --- |
| Quito (equator) | 1.22 km | 0.75 km² |
| Delhi | 1.07 km | 0.66 km² |
| Oslo | 0.61 km | 0.38 km² |
| Tromsø (Arctic) | 0.43 km | 0.26 km² |

So "nine boxes are enough for 1 km" holds in Quito, but not in Tromsø.

---

## Searching

**1) Choose the length.** The box should be a little larger than your radius.

**2) Own box plus the eight around it.** This solves the problem with the dividing line. Libraries have a function `neighbors` for it.

**3) Fetch all of them.** A normal index on the column is enough:

```sql
SELECT id, lat, lng FROM places
WHERE geohash LIKE 'ttnfv%' OR geohash LIKE 'ttnfy%' ...;   -- nine beginnings
```

**4) Measure exactly** and throw out what lies too far away in the corners.

In PostgreSQL an index for `LIKE 'abc%'` must be made with `text_pattern_ops`, unless the database uses the simple "C" sorting. Otherwise it is not used, and you wonder why it is slow.

---

## In real databases

**Redis** has it built in. It keeps the geohash as a number in a sorted set and takes care of the neighbours itself:

```txt
GEOADD drivers 77.2295 28.6129 driver:42
GEOSEARCH drivers FROMLONLAT 77.23 28.61 BYRADIUS 2 km ASC COUNT 10
```

(In older texts you find `GEORADIUS`. It is considered outdated. And note: longitude comes first here.)

**DynamoDB:** the beginning (five letters) as the partition key, the full word as the sorting key.

**PostgreSQL and Elasticsearch** have better ones of their own (GiST, BKD tree). You only need geohash there if you want to **group**: "how many orders per box?"

---

## When to take it

**Good:** simple, works in every database, no additional library, good for things that move (only one field changes), easy to read in a log.

**Less good:** far north or south, very uneven density (in the city centre 5,000 places in one box, in the country none), exact statistics on areas.

---

## Common mistakes

- Only searching the own box
- Thinking "different beginning means far apart". It does not. Only the reverse is true: same beginning means close together
- Storing it with a length of 12 and always comparing in full. The search needs the beginning
- Using it to **hide** a position. A geohash can be calculated back to coordinates. It is not encryption

---

## Deep dive (interview Q&A)

<toggle>
Why base 32 and not simply the bits?

It is shorter and can be read, typed and sent as text. The database does not care. As a number (as in Redis) it takes less space, and the search goes from-to instead of "begins with". The principle is the same.
</toggle>

<toggle>
One box contains 50,000 places. What do you do?

A longer word for this area, so smaller boxes, and look into more of them. Some store two lengths and choose depending on how busy it is. If that happens in many places, a quadtree fits better, because it divides by itself where it is crowded.
</toggle>

<toggle>
Radius 5 km, but my boxes are 150 m wide. Is that a problem?

You would have to ask more than 3,000 boxes. So choose the length by the radius: for 5 km, boxes with 5 letters, nine of them. A few too many places come along, and the exact measuring throws them out.
</toggle>

---

## Interview cheatsheet

- Halve, by turns, answers as letters
- Same beginning means close. The reverse is not true
- Own box + 8 neighbours, then measure exactly
- Length depending on the radius
- Weak in the far north and with uneven density
- Redis has it built in
