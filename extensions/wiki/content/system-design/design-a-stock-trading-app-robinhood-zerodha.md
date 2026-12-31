---
title: "Design a Stock Trading App (Robinhood, Zerodha)"
slug: "design-a-stock-trading-app-robinhood-zerodha"
section: "Real Use Cases"
group: ""
order: 4036
icon: "📈"
cover: "https://images.unsplash.com/photo-1572314961011-aece24e1cc48"
coverPosition: "50%"
---

<callout icon="📈" color="blue_bg">
**Goal:** Show live prices to millions, and pass their orders to the exchange exactly once.

- Prices are a flood where losing one is fine
- Orders are a trickle where losing one is a disaster
- So build two systems that do not disturb each other
</callout>

<table-of-contents />

---

## In plain words

A trading app looks like the stock market, but it is not the market. It is more like a **travel agent**. You tell the agent what you want, the agent passes it to the airline, and the airline decides. The agent shows you prices, holds your money and keeps your papers in order.

Here the airline is the **exchange**, such as NSE or Nasdaq. Our app has three jobs that are completely different from each other:

1. **Show prices** that change many times a second to millions of people. Losing one price does no harm, a newer one is coming
2. **Pass on orders.** Losing one is a disaster, and sending one twice is worse
3. **Keep the books:** who owns which shares and how much money

The mistake to avoid is building all three the same way.

---

## What we are building

<columns>
<column>
### It must

1. Show live prices and simple charts
2. Place and cancel orders: *market* (buy now at any price) and *limit* (buy only at 100 or lower)
3. Show the status of each order
4. Show what I own and what it is worth
</column>
<column>
### And it should be

- **Orders exactly once.** Never lost, never doubled
- **Prices within a second**
- **Able to survive the opening bell,** when everyone comes at once
- **Traceable:** the law requires a full history
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> the exchange itself. Matching buyers with sellers is another problem, shown shortly at the end. This page describes a system and gives no advice on investing.
</callout>

---

## Rough numbers

| Part | Assumption | Result |
| --- | --- | --- |
| Prices in | 10,000 shares, 5 changes a second each at busy times | 50,000 a second |
| Prices out | 5 million people online, 10 shares on the screen, 1 update a second | **50 million values a second**, in 5 million small bundles |
| Orders | 10 million a day, half of them in the first and last half hour | about 1,400 a second in those hours |

The two halves need opposite treatment: prices are a flood where loss is allowed, and orders are a trickle where nothing may be lost.

---

## Part 1: prices

![Flow diagram: Exchange feed, Feed handler reads and cleans, Log, split by share, Chart builder 1-minute candles, Push servers, Phones](diagram:flow-4ae1192f7f26.svg)

**Send only what is on the screen.** The app tells the push server which ten shares are visible. Scrolling changes the list.

**Send only the newest.** If a share changed 20 times in a second, the phone gets the last value. This is called *conflation*, and it is the reason 50,000 changes a second do not turn into chaos.

**One subscription per server.** A push server with 50,000 phones that all watch the same share asks for that share once. It is the tree from [Design Live Comments](/wiki/system-design/design-live-comments).

**Charts** are not drawn from single trades. A *candle* holds four numbers for one minute: first price, highest, lowest, last. A whole day is 375 to 390 candles, which loads at once.

---

## Part 2: orders

The user presses **Buy** in a lift. The connection breaks. Did it work? The app tries again. Without care, the person now owns twice as much.

![Save first, then send. Every step carries the same order id](sd-stock-order-path.svg)

The rules that make it safe:

1. **The app invents the order id,** before sending. A second try carries the same id, and the server answers with the first result, see [Idempotency](/wiki/system-design/idempotency)
2. **Hold the money first.** Free cash goes down and "reserved" goes up, in one transaction. So two quick orders cannot spend the same money
3. **Save before sending** to the exchange. After a crash we know what might have been sent
4. **Never guess.** If the exchange does not answer, the order is not "failed", it is `UNKNOWN`. We ask the exchange about our id. The page [Design a Payment System](/wiki/system-design/design-a-payment-system) uses the same rule

![Flow diagram: *](diagram:flow-8ff1bf19a128.svg)

**Cancelling is a wish, too.** While your cancel travels, the exchange may complete the order. So the app shows "cancelling" until the exchange has spoken.

**Partly filled** is normal: you wanted 100 shares, and only 60 were for sale at your price.

---

## Part 3: who owns what

What you own is the result of all trades. So we store the **trades**, one row per event, never changed, and calculate the rest:

| Trade | Shares | Cash |
| --- | --- | --- |
| Deposit |  | +10,000 |
| Buy 60 at 100 | +60 | −6,000 |
| Buy 40 at 101 | +40 | −4,040 |
| Sell 50 at 110 | −50 | +5,500 |
| **Now** | **50 shares** | **5,460** |

A ready-made `positions` table exists for speed, updated in the same transaction. At night it is compared with the trades and with the records of the exchange. Every difference is looked at by a person. The idea behind it is [Event Sourcing vs CRUD](/wiki/system-design/event-sourcing-vs-crud).

**What it is worth right now** is shares × latest price. Prices change all the time, so the phone does this multiplication itself. The server does not recalculate five million portfolios every second.

---

## 9:15 in the morning

The market opens, and everyone arrives within the same minute. Auto scaling is too slow for that.

- **Start the extra servers before** the bell. The time is known
- **Keep orders and prices apart,** on different servers. If prices are slow, orders must not notice
- **Prepare the caches** before the opening: share lists, yesterday's closing prices, the user's own positions
- **Shed the unimportant:** news and suggestions go first, orders go last, see [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms)

---

## When things go wrong

| Problem | What to do |
| --- | --- |
| Price feed stops | Show the time of the last price and mark it as old. An old price that looks new is worse than none |
| Order database fails | Accept no new orders, and say so clearly. A clear no is better than a maybe |
| Connection to the exchange breaks | Use the second line. Before resending, ask about every order still marked `SENT` or `UNKNOWN` |
| A message from the exchange comes twice | Each trade has an id from the exchange. A unique constraint ignores the second one |

---

## Bonus: how the exchange matches

For one share there is an **order book**: buyers sorted from the highest price down, sellers from the lowest price up. If the best buyer pays at least what the best seller asks, a trade happens. At the same price, whoever came first is served first.

```python
import heapq


class OrderBook:
    def __init__(self):
        self.buy, self.sell, self.n = [], [], 0      # two heaps: best price on top

    def add(self, side, who, qty, price):
        self.n += 1                                  # arrival number, decides ties
        mine, other = (self.buy, self.sell) if side == "buy" else (self.sell, self.buy)
        sign = -1 if side == "buy" else 1            # heaps keep the smallest on top
        while qty and other:
            key, n, name, have = other[0]
            best = abs(key)
            if (side == "buy" and best > price) or (side == "sell" and best < price):
                break                                # prices do not meet
            take = min(qty, have)
            print(f"  {take} shares at {best}: {who} with {name}")
            qty -= take
            if have == take:
                heapq.heappop(other)
            else:
                other[0] = (key, n, name, have - take)
        if qty:
            heapq.heappush(mine, (sign * price, self.n, who, qty))


book = OrderBook()
book.add("sell", "Asha", 60, 100)
book.add("sell", "Ravi", 60, 101)
book.add("sell", "Meera", 60, 100)
print("Dev buys 130, paying up to 101:")
book.add("buy", "Dev", 130, 101)
print("left for sale:", [(abs(k), name, q) for k, _, name, q in sorted(book.sell)])
```

```txt
Dev buys 130, paying up to 101:
  60 shares at 100: Dev with Asha
  60 shares at 100: Dev with Meera
  10 shares at 101: Dev with Ravi
left for sale: [(101, 'Ravi', 50)]
```

Asha is served before Meera because she came first at the same price. An exchange runs this in memory, **one thread per share**, and writes every order to a log first. One thread sounds slow, but with no waiting for locks it is very fast, and it always gives the same result for the same input. That is important when a second machine must be able to take over.

---

## Deep dive (interview Q&A)

<toggle>
Why SQL for orders and money?

We need several changes to succeed or fail together: reserve money, create the order, write the history. 1,400 orders a second is easy for a SQL database split by user. Speed is not the problem here, correctness is.
</toggle>

<toggle>
How do you save the price history cheaply?

Keep every single change for a few days only. Keep one-minute candles for a year or two, and daily candles forever. Each step makes the data many times smaller, and nobody looks at single seconds from 2019 on a phone.
</toggle>

<toggle>
How does the user learn that the order was filled?

Over the open connection if the app is open, and by push notification if it is not. The message says only "something changed", and the app then loads the order. So a lost or repeated message does no harm.
</toggle>

<toggle>
How do you prevent a user from selling shares they do not have?

The same way as money: selling reserves the shares in the transaction that creates the order. Free shares can never go below zero.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Separates prices from orders, live updates, order states |
| Senior | Order id from the app, reserved money, `UNKNOWN` state, newest-price-only updates |
| Staff | Opening rush, daily comparison with the exchange, failover rules, audit |

---

## Interview cheatsheet

- "Prices may be lost, orders may not. Two systems"
- Send only visible shares, only the newest value, at most once a second
- Id from the app, reserve money, save, then send
- No answer means unknown, never failed
- Trades are the truth, positions are a calculated copy
