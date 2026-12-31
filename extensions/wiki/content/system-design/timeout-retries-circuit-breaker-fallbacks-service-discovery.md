---
title: "Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery"
slug: "timeout-retries-circuit-breaker-fallbacks-service-discovery"
section: "Fundamentals"
group: "Micro-service Synchronous Communication"
order: 2015
icon: "🪤"
cover: "https://images.unsplash.com/photo-1592561199818-6b69d3d1d6e2"
coverPosition: "50%"
---

<callout icon="🧯" color="red_bg">
**Five habits that stop one broken service from pulling down the healthy ones.**

- Hang up in time, try again politely, stop asking when it is clearly down
- Show something useful in the meantime, and know who is working today
- A timeout means "I do not know", not "it failed"
</callout>

<table-of-contents />

---

## In plain words

You call a plumber.

- He does not pick up. You do not stand at the phone until evening. After 30 seconds you hang up. **Timeout**
- Perhaps he was on a ladder. You try again in five minutes. **Retry**
- After five attempts you stop for today. He is clearly not there, and you have other things to do. **Circuit breaker**
- Meanwhile you put a bucket under the leak. **Fallback**
- And next time you look into the directory for a plumber who is working today. **Service discovery**

Sensible people do this without thinking. Programs do not. If you do not tell them, they wait at the phone forever.

---

## 1) Timeout: hang up in time

**What happens without one:** the database hangs. The stock service waits for it. The order service waits for the stock service. Each waiting request holds a worker. After a minute all workers are waiting, and three services are down because of one lock.

![Without a time limit, waiting requests use up all workers](sd-resilience-pool.svg)

### How long?

Look at how long it normally takes, and choose a little more than the slow cases. If 99 of 100 answers arrive within 200 ms, then 400 to 500 ms is a good limit. Too short, and you give up on healthy answers. Too long, and it does not protect you.

| Call to | Typical limit |
| --- | --- |
| Cache | 20 to 50 ms |
| Own service | 200 ms to 1 s |
| Database | 1 to 5 s |
| Another company | 5 to 10 s |

These are starting points. Measure your own.

### In code

```py
requests.get(url, timeout=(1, 2))          # 1 s to connect, 2 s for the answer. Without it: no limit!
```

```go
ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
defer cancel()
reply, err := client.GetStock(ctx, &pb.StockRequest{ItemId: 123})
```

```java
props.setProperty("connectTimeout", "2");   // PostgreSQL JDBC, in seconds
props.setProperty("socketTimeout", "5");
```

**Pass the remaining time on.** If the user waits at most 2 seconds and 1.5 are gone, the next service should know that it has only half a second.

<callout icon="❓" color="yellow_bg">
<b>A timeout does not mean "it failed".</b> It means "I do not know". The payment may have gone through, and only the answer was lost.
</callout>

---

## 2) Retry: try again, but politely

Many failures last only a moment: a lost packet, a service that restarts. A second try often works.

### What may be repeated?

| Yes | No |
| --- | --- |
| Network errors, timeouts | 400: the request is wrong and stays wrong |
| 503, 429 (after waiting) | 401, 403, 404 |
| Reading, or changes that are safe to repeat | Creating and paying, unless with a unique key, see [Idempotency](/wiki/system-design/idempotency) |

### Wait longer each time, and not all at the same moment

If a thousand clients fail together and all come back after exactly one second, they knock the service over again. So wait 1, 2, 4, 8 seconds (*exponential backoff*), and add **randomness** (*jitter*):

```python
import random
from collections import Counter

random.seed(2)


def busiest_moment(jitter, clients=1000):
    hits = Counter()
    for _ in range(clients):                 # all fail at time 0
        t = 0.0
        for attempt in range(4):
            wait = 2 ** attempt
            t += random.uniform(0, wait) if jitter else wait
            hits[int(t * 10)] += 1           # count per tenth of a second
    return max(hits.values())


print("fixed waits 1, 2, 4, 8 s :", busiest_moment(False), "requests in one tenth of a second")
print("random waits up to that  :", busiest_moment(True))
```

```txt
fixed waits 1, 2, 4, 8 s : 1000 requests in one tenth of a second
random waits up to that  : 158
```

### Know when to stop

- At most 2 or 3 tries, and a limit for the total time
- Retry in **one layer only**. Three layers with 3 extra tries each make 4 × 4 × 4 = 64 calls out of one
- A budget: retries may add at most 10% to the traffic

---

## 3) Circuit breaker: stop asking

In your home, the breaker cuts the power before the wire burns. Here it cuts the calls before your service is worn out by a dead one.

![Flow diagram: *](diagram:flow-f60282c44a5f.svg)

- **Closed:** everything flows, failures are counted. (As with electricity: closed means connected)
- **Open:** calls are refused at once, without trying. No waiting, and the sick service gets rest
- **Half-open:** after a pause one careful test

```python
class Breaker:
    def __init__(self, limit=5, wait=30):
        self.limit, self.wait = limit, wait
        self.fails, self.opened_at, self.state = 0, None, "closed"

    def call(self, work, now):
        if self.state == "open":
            if now - self.opened_at < self.wait:
                return "skipped"                       # do not even try
            self.state = "half-open"                   # one careful test
        try:
            result = work()
        except ConnectionError:
            self.fails += 1
            if self.state == "half-open" or self.fails >= self.limit:
                self.state, self.opened_at = "open", now
            return "failed"
        self.fails, self.state = 0, "closed"
        return result


def service(now):                                       # broken between second 10 and 60
    if 10 <= now < 60:
        raise ConnectionError
    return "ok"


breaker, log = Breaker(), []
for now in range(100):
    log.append((now, breaker.call(lambda: service(now), now), breaker.state))

for result in ("ok", "failed", "skipped"):
    print(f"{result:8}", sum(r == result for _, r, _ in log))
last = None
for now, _, state in log:
    if state != last:
        print(f"second {now:>2}: {state}")
        last = state
```

```txt
ok       36
failed   6
skipped  58
second  0: closed
second 14: open
second 74: closed
```

The service was broken for 50 seconds, and only **6** calls suffered. The others got an answer at once. The price: it was healthy again at 60, and we noticed at 74.

**What you can set:** how many failures (for example half of the last 100 calls, not only a fixed number), how long to pause, how many test calls. Write down each change of state. A breaker that opens often is telling you something.

---

## 4) Fallback: show something useful

| Missing | Show in its place |
| --- | --- |
| Personal recommendations | The best sellers |
| Exact delivery time | "2 to 4 days" |
| Reviews | Leave the section out |
| Current price | The last known one, **with the time**. For paying: no fallback |
| Profile picture | A letter in a circle |

A fallback must be **true and simple**. "In stock" as a default for an unknown stock is a lie that costs money. And it must not need the broken service, or another service that is now overrun by everyone's fallbacks.

---

## 5) Service discovery: who is there today?

Servers come and go. An address written into the settings is wrong tomorrow. So there is a **directory**: each server signs in when it starts, sends a sign of life every few seconds, and is removed when it goes silent.

![Flow diagram: Stock 1, Stock 2, Order service](diagram:flow-4f27d943e633.svg)

| Way | How | Good | Bad |
| --- | --- | --- | --- |
| **The caller looks** | Asks the directory, chooses one itself | No extra step | Every program needs this logic |
| **Somebody in between looks** | A load balancer with a fixed name | Callers stay simple | One more station on the way |
| **The platform does it** | In Kubernetes you call `http://stock`, and it finds a healthy copy | Nothing to build | Only inside the platform |

### How do we know that one is healthy?

- **Simple check:** does it answer at all?
- **Deep check:** can it reach its database? Careful: if the database is slow, **all** copies report sick at once, and suddenly nobody is left. Use deep checks for alarms, simple ones for removing servers
- **From real traffic:** too many errors from this copy lately

---

## All together

```txt
find a healthy copy
  -> call with a time limit
     -> on a short failure: once or twice more, with a random pause
        -> on many failures: open the breaker
           -> while open: fallback at once
```

Two more helpers:

- **Bulkhead:** as in a ship, separate rooms. Calls to the recommendation service get at most 10 workers. If it hangs, 90 are still free for selling
- **Load shifting:** what can wait goes into quiet hours or into a queue

**Do not write this in each service.** Good libraries exist (Resilience4j for Java, Polly for .NET, Tenacity for Python retries), and a service mesh can do much of it outside your code.

---

## Common mistakes

- Libraries whose default is "wait forever"
- Repeating a payment without a unique key
- Retry inside retry inside retry
- One breaker for all services together
- A fallback that nobody has ever tried

---

## Deep dive (interview Q&A)

<toggle>
Which comes first, retry or breaker?

The breaker looks at each single attempt, and the retry sits around it. If the breaker is open, the retry should stop at once and not wait and try three more times.
</toggle>

<toggle>
Does each server have its own breaker?

Usually yes, in its own memory. Simple, and no extra service. Each server learns separately, which costs a few more failed calls. A shared one reacts faster, but would itself be something that can fail.
</toggle>

<toggle>
How do you test all this?

Break things on purpose. Add 3 seconds of delay to the stock service in the test system, switch it off, let it answer with errors, and watch whether the order page stays usable.
</toggle>

---

## Interview cheatsheet

- Every call gets a time limit, a bit above the normal slow case
- Timeout means "unknown", not "failed"
- Repeat only what is safe, with growing random pauses, in one layer
- Breaker: closed flows, open refuses, half-open tests
- Fallback: true, simple, tested
- Simple health checks for removing servers, deep ones for alarms
