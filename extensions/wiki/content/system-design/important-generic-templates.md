---
title: "Important Generic Templates"
slug: "important-generic-templates"
section: "Primer"
group: ""
order: 1003
icon: "🌬️"
cover: "https://images.unsplash.com/photo-1635776062764-e025521e3df3"
coverPosition: "50%"
---

<callout icon="🍲" color="purple_bg">
**Six basic recipes. Almost every task you will be given is one of them, or two mixed together.**

- Short links, chat, shop, feed, video, taxi
- For each: numbers, data, calls, and the one hard thing
- An empty form at the end, for practising
</callout>

<table-of-contents />

---

## In plain words

A good cook does not know a thousand recipes. She knows perhaps six basic ones: a curry, a dough, a soup, a rice dish. Everything else is a variation. Whoever can make one curry can make fifty.

It is the same with system design tasks. "Design Airbnb" sounds new, but it is *things nearby* plus *book only once*. "Design Instagram" is *a feed* plus *large files*.

This page contains six basic recipes, always in the same order: **what kind of system, how large, which data, which calls, and the one hard thing.** Each fits on one screen. Use it to repeat. The long versions are linked.

![Where is the difficulty? The six lie in very different corners](sd-tpl-families.svg)

---

## How to use a recipe

1. Recognise the family: is it about **reading**, **writing**, **large files**, **places** or **money**?
2. Take the numbers and replace them with those of your task
3. Take over the data and calls, delete what does not fit
4. Spend most of your time on the **hard thing**. That is what the question was asked for

| If the task is ... | Begin with |
| --- | --- |
| Pastebin, coupon codes, QR codes | Short links |
| Slack, Messenger, comments in a live stream | Chat |
| Zepto, Airbnb, cinema tickets | Shop |
| Instagram, LinkedIn, news | Feed |
| YouTube, Spotify, Dropbox | Video |
| Swiggy, Tinder, Yelp, delivery tracking | Taxi |

---

## The numbers of all six at once

Always the same calculation, only with other values. So we let the computer do it, once for all. "Peak" here means three times the average.

```python
DAY = 86_400
systems = {
    # name:       (writes a day, reads a day, bytes per row, files a day, bytes per file, bytes sent per read)
    "Short links": (100e6 / 30,  10e9 / 30,   500,  0,      0,      500),
    "Chat":        (50e6 * 40,   50e6 * 40,   100,  100e6,  100e3,  5.1e3),
    "Shop":        (3e6,         10e6,        1000, 1e6,    100e3,  1e6),
    "Feed":        (1e9,         200e6 * 10,  300,  100e6,  200e3,  500e3),
    "Video":       (5e6,         1e9,         1000, 5e6,    100e6,  100e6),
    "Taxi":        (1e6 * DAY / 5, 1e9,       100,  0,      0,      2e3),
}


def size(b):
    if not b:
        return "-"
    for unit in ("B", "KB", "MB", "GB", "TB", "PB", "EB"):
        if b < 1000:
            return f"{b:.0f} {unit}" if b >= 10 else f"{b:.1f} {unit}"
        b /= 1000


print(f"{'':<12}{'writes/s':>10}{'reads/s':>10}{'peak/s':>10}{'rows, 10 y':>12}{'files, 10 y':>13}{'sent per s':>12}")
for name, (w, r, row, files, fsize, sent) in systems.items():
    print(f"{name:<12}{w / DAY:>10,.0f}{r / DAY:>10,.0f}{3 * (w + r) / DAY:>10,.0f}"
          f"{size(w * row * 3650):>12}{size(files * fsize * 3650):>13}{size(r * sent / DAY):>12}")
```

```txt
              writes/s   reads/s    peak/s  rows, 10 y  files, 10 y  sent per s
Short links         39     3,858    11,690      6.1 TB            -      1.9 MB
Chat            23,148    23,148   138,889      730 TB        36 PB      118 MB
Shop                35       116       451       11 TB       365 TB      116 MB
Feed            11,574    23,148   104,167      1.1 PB        73 PB       12 GB
Video               58    11,574    34,896       18 TB       1.8 EB      1.2 TB
Taxi           200,000    11,574   634,722      6.3 PB            -       23 MB
```

What strikes you:

- **Short links** are tiny. The whole world fits on a few disks
- **Chat** writes as much as it reads. That is rare
- **Shop** has hardly any load. It is difficult for a completely different reason: money and stock
- **Feed** hides its true size. One post becomes hundreds of entries in other people's lists
- **Video** has few requests, but each one is a truck. Watch the last column
- **Taxi** would swallow 6 PB if you kept every position. So you do **not** keep every one in the expensive place

All input values are assumptions of the kind you make in an interview. Say them aloud, then nobody will argue with you.

---

## Recipe 1: short links

**Kind:** read a hundred times, written once. **Family:** Pastebin, coupon codes, invitation links.

**Must:** make a short link from a long one, forward. **Perhaps:** expiry, own name, statistics.

![Flow diagram: LINK : creates
  LINK {
    string code PK
    string target
    int person_id FK
    datetime expires_at
, 
    int id PK
    string email
](diagram:flow-4e4abaf70c6f.svg)

```txt
POST /links        {target, expires_at?}   ->  201 {code}
GET  /{code}                               ->  302 to the target, 404 unknown, 410 expired
```

Creating needs a login. **Forwarding must not**, because anyone may click on it.

**The hard thing:** a unique short code without asking the database each time. Number → letters, with numbers reserved in blocks.

**Cache:** a few links get most of the clicks. The most popular fifth of a day's links fits into the memory of one machine. → [Design URL Shortener](/wiki/system-design/design-url-shortener), [Design Pastebin](/wiki/system-design/design-pastebin)

---

## Recipe 2: chat

**Kind:** as much writing as reading, and everybody constantly connected. **Family:** Slack, support chat, notifications in games.

**Must:** one to one, groups, pictures. **Perhaps:** ticks, "last seen", push message.

![Flow diagram: MEMBER : is
  CHAT ||--o{ MEMBER : has
  CHAT ||--o{ MESSAGE : contains
  MEMBER {
    int chat_id PK
    int person_id PK
    int read_up_to
, 
    int chat_id PK
    int number PK
    int sender_id
    string text
    string file_key
](diagram:flow-2e09bb36a1b5.svg)

One to one is simply a chat with two members. So you do not need two sets of tables!

```txt
GET  /chats                                 my chats, latest first
GET  /chats/{id}/messages?before=812        older ones
WebSocket  send    {chat, own_number, text} ->  {number}
WebSocket  receive {chat, number, sender, text}
WebSocket  read    {chat, up_to}
```

**The hard thing:** getting it to exactly the machine to which the recipient is connected, in the right order, and nothing lost if he is offline.

**Look at the table above:** text is a small fraction, pictures are nearly everything. Pictures go directly into storage, only the name travels through the chat. → [Design WhatsApp](/wiki/system-design/design-whatsapp)

---

## Recipe 3: shop

**Kind:** many look, few buy, and buying must be right. **Family:** Amazon, Flipkart, Zepto, hotel and cinema booking.

This recipe has no long page of its own, so here is more of it.

**Must:** look through and search goods, basket, order and pay, sellers maintain their goods. **Perhaps:** reviews, recommendations, notification about delivery.

![The shop window may be a bit old. The till must be exact](sd-tpl-shop.svg)

### Two halves

| | Shop window | Till |
| --- | --- | --- |
| Who | Everybody who looks | The few who buy |
| May be out of date? | Yes, a minute does not matter | Never |
| Works with | Search index, cache, CDN | Relational database, transactions |
| If it fails | Annoying | Expensive |

That is the most important thought. If you mix the two, you make either looking slow or buying wrong.

![Flow diagram: 
    int order_id PK
    int product_id PK
    int amount
    int price_then
, 
    int product_id PK
    int free
    int reserved
](diagram:flow-215d5fc205ec.svg)

Notice `price_then`. The price is **copied into the order**. If the product costs more tomorrow, the old bill must not change.

```txt
GET   /products?q=kettle&after=...      from the search index
GET   /products/{id}                    from the cache
PUT   /basket/items/{product}           {amount}
POST  /orders        Idempotency-Key    {address, basket_version}  ->  202 {order}
GET   /orders/{id}                      where is it?
PUT   /seller/products/{id}             for sellers
```

### What happens when buying?

1. Look up the price **again**. Never believe the price the browser sends
2. **Reserve** the goods, with expiry: only if enough are free, in one step
3. Order with state "waiting for payment"
4. Have the payment provider charge, with the order number against doubles
5. Successful: order fixed, reservation becomes sale. Failed or time over: give the goods back
6. Everything else (e-mail, warehouse, statistics) through the queue

```sql
UPDATE stock SET free = free - 2, reserved = reserved + 2
WHERE product_id = 77 AND free >= 2;
-- 0 rows: sold out. No negative stock, no matter how many click at once
```

If warehouse, order and payment are different services, this is a chain of steps with a way back: [Saga Pattern](/wiki/system-design/saga-pattern). Payment in depth: [Design a Payment System](/wiki/system-design/design-a-payment-system). If everybody wants the same product at 12 sharp: [Design a Flash Sale (Inventory System)](/wiki/system-design/design-a-flash-sale-inventory-system).

### Where does the basket live?

For people without a login in the browser, for others on the server, so that it is on the phone as well. A basket **promises nothing**: neither price nor stock. That is only decided at the till. On merging two baskets after login: keep everything, rather one too many than one lost.

### And the shop window?

The product changes in the database. A message goes out. Workers renew search index and cache. So a new price is visible after a few seconds. "Only 3 left" on the page is a hint and may be wrong.

---

## Recipe 4: feed

**Kind:** looks like reading, but each write splashes. **Family:** Twitter, Instagram, LinkedIn, activity in a sports app.

**Must:** post, follow, see the feed, search. **Perhaps:** like, share, statistics.

![Flow diagram: POST : writes
  PERSON ||--o{ FOLLOW : follows
  POST ||--o{ REACTION : gets
  FOLLOW {
    int follower PK
    int followed PK
, 
    int id PK
    int author
    string text
    string file_key
    int repeats_post
](diagram:flow-03ee32d73904.svg)

A shared post is a post that points to another one. No separate table.

```txt
POST /posts               {text, file_key?}
PUT  /follows/{person}    DELETE /follows/{person}
GET  /feed?after=...      list of posts, already mixed
```

**The hard thing:** distribute when writing or collect when reading? Do the calculation: 12,000 posts a second x 200 followers = 2.4 million entries a second. Possible. But one star with 50 million followers alone needs 20 seconds of this capacity. So distribute for most and fetch for the few. → [Design Twitter](/wiki/system-design/design-twitter), [Design Instagram](/wiki/system-design/design-instagram)

---

## Recipe 5: video

**Kind:** few requests, gigantic amounts. **Family:** YouTube, Netflix, Spotify. Dropbox is the first half of it: uploading in pieces, without playing.

**Must:** upload, watch, search, comment. **Perhaps:** continue watching, blocked in some countries, statistics.

![Flow diagram: COMMENT : gets
  PERSON ||--o{ PROGRESS : watches
  VERSION {
    int video_id PK
    string quality PK
    string folder
, 
    int person_id PK
    int video_id PK
    int second
](diagram:flow-0af7180a079b.svg)

```txt
POST /uploads              ->  {upload_id, addresses for each piece}
POST /uploads/{id}/done    ->  202, processing begins
GET  /videos/{id}          ->  title, state, address of the playlist
PUT  /videos/{id}/progress {second}
```

The video itself **never goes through your service**: up directly into storage, down through the CDN.

**The hard thing:** the assembly line after the upload, and the last column of the table above.

1. **Cut**, preferably where the picture changes. Then each piece can be worked on separately
2. **Check** for forbidden content. What a program cannot decide goes to a person
3. **Convert** into several sizes and formats, hundreds of pieces at the same time
4. **Put it out**, close to people

Each step takes its work from a queue. If a piece fails, only this piece is repeated.

**Blocked in some countries:** rights are stored per video and country. The country comes from the network address and is checked **when handing out the playlist**. It is not watertight (VPN), and you should say so.

**What to recommend?** Signals such as watched to the end, stopped after a minute, time of day, device, searches. All of it goes into the log and is evaluated separately. → [YouTube System Design](/wiki/system-design/youtube-system-design), [System Design Netflix](/wiki/system-design/system-design-netflix), [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system), [Design Dropbox](/wiki/system-design/design-dropbox)

---

## Recipe 6: taxi

**Kind:** a flood of small messages and one strict decision. **Family:** Uber, Ola, Swiggy, and everything with "near me".

**Must:** passengers see cars and prices, order, follow. Drivers accept or refuse, start, finish. **Perhaps:** ratings, payment, price by demand.

![Flow diagram: TRIP : orders
  DRIVER ||--o{ TRIP : drives
  DRIVER ||--|| CAR : has
  TRIP ||--o| PAYMENT : has
  TRIP ||--o| RATING : gets
  TRIP {
    int id PK
    string state
    string from_box
    int price
    int driver_id
](diagram:flow-347c02e1a8d2.svg)

The current position is **missing here on purpose**. It lives in memory.

```txt
POST /quotes                {from, to, kind}     ->  price, valid for 5 minutes
POST /trips                 {quote_id}
POST /trips/{id}/accept     /refuse  /start  /finish  /cancel
POST /trips/{id}/rating     {stars, text?}
WebSocket  driver: position every 5 s     passenger: position of his driver
```

**The hidden load:** 1 billion actions a day are 12,000 a second. But a million drivers with one message every 5 seconds are 200,000! Whoever only counts the clicks designs the wrong system.

**The hard thing:** finding the nearest drivers quickly (boxes instead of comparing all distances), and never giving one driver to two passengers (one conditional step). → [Design Uber](/wiki/system-design/design-uber), [Geohash](/wiki/system-design/geohash), [H3 Hexagonal Hierarchical Spatial Index](/wiki/system-design/h3-hexagonal-hierarchical-spatial-index)

---

## Mixing recipes

| Task | Is made of |
| --- | --- |
| Airbnb | Taxi (nearby) + shop (book only once) |
| Swiggy | Shop (order) + taxi (deliver) |
| Tinder | Taxi (nearby) + chat |
| Twitch | Video (live) + chat |
| Google Docs | Chat (open line, order) + something new: merging changes |
| Auction | Shop (money) + chat (live) |

When something is left over that fits no recipe, you have found the **hard thing**. Give it your time.

---

## The empty form

Copy it and fill it in when practising. Five minutes, not more.

```txt
Task:
Family:               reading / writing / files / places / money
Three functions:      1.            2.            3.
Left out:
Two properties:       1.            2.
Numbers:              writes/s      reads/s       peak x3       10 years      sent/s
Things:               ... and who has the final say
Calls:
May be out of date:                               Must be exact:
The hard thing:
Two solutions for it: A             B             I take ... because ...
If ... fails, then:
```

---

## Common mistakes

- **Reciting the recipe.** The task is "Slack", and you talk about end-to-end encryption, because it was in the WhatsApp recipe
- **Calculating averages only.** At eight in the evening it is three times as much
- **Letting files through the service.** Always straight into storage
- **Trusting what the client says:** price, person, position
- **Numbers without a consequence.** Every calculation should end with "and therefore"

---

## Interview cheatsheet

- Links: unique code · Chat: right machine, right order · Shop: window and till
- Feed: distribute or collect · Video: assembly line and CDN · Taxi: positions and one winner
- Recognise the family, exchange the numbers, time for the hard thing
- New tasks are mostly two recipes together
