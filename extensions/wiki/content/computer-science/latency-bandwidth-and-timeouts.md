---
title: "Latency, Bandwidth and Timeouts"
slug: "latency-bandwidth-and-timeouts"
section: "Networks & Security"
group: "Network Basics"
order: 3008
icon: "🐢"
cover: "https://images.unsplash.com/photo-1665166357844-884711bff962"
coverPosition: "50%"
---

<callout icon="🐢" color="yellow_bg">
<b>Latency is how long one thing takes to arrive. Bandwidth is how much fits through at once. Buying more of one does not give you the other.</b>

- Distance sets a floor under latency. Nobody can buy a faster speed of light
- The network will fail in ways you cannot see: silence looks the same whether the other side is dead, slow, or answered and the answer got lost
- So every call needs a <b>timeout</b>, and you must know what you will do when it fires
</callout>


<table-of-contents />

---

## In plain words

A motorway from Delhi to Mumbai.

- <b>Latency</b> is how long one car needs for the trip.
- <b>Bandwidth</b> is how many lanes there are.
- <b>Throughput</b> is how many cars really arrive per hour.

Ten more lanes do not make your car arrive earlier, unless there was a traffic jam. And a lorry full of hard disks has gigantic bandwidth and terrible latency.

Now you wait for a parcel from Mumbai and nothing comes. Was it never sent? Is it stuck? Did it arrive at your neighbour's? From where you stand all three look exactly the same: <b>nothing</b>.

Where the comparison stops: you can ring the driver. A program has only the network itself to ask with, and the network is what has gone quiet.

---

## Where the time goes

| Part | What it is | Can you improve it? |
| --- | --- | --- |
| Travel time | Distance ÷ speed. Light in glass covers about 200 km per millisecond | Only by moving closer |
| Sending time | Size ÷ bandwidth | Send less, or a faster line |
| Queueing | Waiting in busy routers and servers | Less load, more capacity |
| Processing | The work itself | Better code |

```py
def best_case(km): return 2 * km / 200                     # there and back, in ms, along a straight fibre
for a, b, km in (("Bangalore", "Mumbai", 850), ("Mumbai", "Frankfurt", 6_570), ("Mumbai", "New York", 12_550)):
    print(f"{a + ' to ' + b:<22} at least {best_case(km):6.1f} ms for a round trip")
```

Output:

```text
Bangalore to Mumbai    at least    8.5 ms for a round trip
Mumbai to Frankfurt    at least   65.7 ms for a round trip
Mumbai to New York     at least  125.5 ms for a round trip
```

Real cables do not run straight and routers add their share, so expect 1.5 to 2 times these numbers.

### Round trips are what hurts

![The same page from near and from far](cs-round-trips.svg)

```py
def load(rtt_ms, round_trips, kilobytes, mbit): return rtt_ms * round_trips + kilobytes * 8 / mbit
for name, rtt in (("same city", 5), ("other continent", 200)):
    print(f"{name:<16} 100 Mbit: {load(rtt, 6, 200, 100):6.0f} ms   1000 Mbit: {load(rtt, 6, 200, 1000):6.0f} ms   half the round trips: {load(rtt, 3, 200, 100):6.0f} ms")
```

Output:

```text
same city        100 Mbit:     46 ms   1000 Mbit:     32 ms   half the round trips:     31 ms
other continent  100 Mbit:   1216 ms   1000 Mbit:   1202 ms   half the round trips:    616 ms
```

For the far-away user a line ten times thicker saves almost nothing. Cutting the round trips in half saves half the time. That is why so many techniques exist to avoid them: reused connections, bundled requests, copies close to the user.

---

## What can go wrong

You send a request and hear nothing. Here are the possibilities:

![Four stories, one symptom](cs-silence-cases.svg)

In three of the four cases asking again is harmless. In the third one the work <b>was done</b>. If the request was "take 500 from my account", asking again takes 1,000. So a request that changes something needs protection against being done twice: [Idempotency](/wiki/system-design/idempotency).

---

## Timeouts

A <b>timeout</b> is a promise to yourself: "I will wait this long and then act". Without one, a thread can wait for ever, and soon all of them do.

```py
import socket, threading, time
silent = socket.create_server(("127.0.0.1", 0))              # accepts calls and never says a word
c = socket.create_connection(silent.getsockname(), timeout=1.0)
c.sendall(b"are you there?"); c.settimeout(0.2); t = time.perf_counter()
try: c.recv(100)
except TimeoutError: print(f"gave up after {time.perf_counter() - t:.1f} s. Was it done? We do not know.")
```

Output:

```text
gave up after 0.2 s. Was it done? We do not know.
```

### Several clocks, not one

| Timeout | Guards against | Usual size |
| --- | --- | --- |
| Connect | Dead machine, firewall | Short: one or two seconds, less inside a data centre |
| Read (silence) | A server that stopped talking | A little above the slowest normal answer |
| Total | An answer that drips in byte by byte | What the user will put up with |

Check your library. Many popular HTTP clients wait <b>for ever</b> by default.

### How long?

Measure how long normal answers take and look at the slow end: the time below which 99% of all answers stay (the 99th percentile, explained in [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread)). Set the limit a bit above that. Too short, and you cancel healthy requests and make the load worse. Too long, and a sick service drags you down with it.

```py
import random
random.seed(2)
times = sorted(random.lognormvariate(3.4, 0.5) for _ in range(10_000))       # simulated answer times in ms
p = lambda q: times[int(q * len(times)) - 1]
print(f"half are under {p(.5):.0f} ms, 99% under {p(.99):.0f} ms, slowest {times[-1]:.0f} ms")
for limit in (50, 100, 200):
    print(f"timeout {limit:>3} ms would cut off {sum(t > limit for t in times) / len(times):.2%} of healthy answers")
```

Output:

```text
half are under 30 ms, 99% under 96 ms, slowest 193 ms
timeout  50 ms would cut off 15.22% of healthy answers
timeout 100 ms would cut off 0.82% of healthy answers
timeout 200 ms would cut off 0.00% of healthy answers
```

### Budgets shrink on the way down

If the user waits at most 2 seconds, service A may give B at most, say, 1.5, and B may give the database at most 1. If an inner timeout is longer than the outer one, someone keeps working on an answer nobody is waiting for any more.

---

## Trying again, politely

One more attempt often works, because many faults last only a moment. But if everyone tries again at the same time, a service that was just recovering is knocked down again.

- Wait longer after each failure: 0.1 s, 0.2 s, 0.4 s (<b>exponential backoff</b>).
- Add a random part (<b>jitter</b>), so that not everyone returns in the same instant.
- Stop after a few attempts.
- Only repeat what is safe to repeat.

The larger patterns built from this, such as circuit breakers, are explained in [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).

---

## Common mistakes

- <b>"We need more bandwidth"</b> as the answer to a slow page. Count the round trips first.
- <b>No timeout</b>, or the same 30 seconds everywhere.
- <b>Treating a timeout as "it failed".</b> The honest meaning is "unknown".
- <b>Quoting the average.</b> Users remember the slow ones.
- <b>Testing only on your own machine</b>, where the network is perfect.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between latency and bandwidth?

Latency is the delay of one piece. Bandwidth is the amount per second. You can add bandwidth with money, but latency is limited by distance.
</toggle>

<toggle>
A request timed out. Did it succeed?

Unknown. It may never have arrived, may still be running, or may have been done while the answer was lost. Design so that repeating it is safe.
</toggle>

<toggle>
How do you choose a timeout?

From measurements: slightly above the 99th percentile of normal answers, and below what the caller itself is willing to wait.
</toggle>

<toggle>
Why add jitter to retries?

Without it all clients that failed together come back together and cause the next peak.
</toggle>

<toggle>
How can a system be made quicker for users on another continent?

Bring data closer (copies, CDN), save round trips, send less. Bandwidth rarely helps.
</toggle>

---

## Interview cheatsheet

- Latency = delay, bandwidth = width, throughput = what really gets through.
- 200 km per ms in fibre, there and back.
- Count round trips before anything else.
- Timeout means "I do not know", not "no".
- Backoff, jitter, limit, and only if it is safe to repeat.

## Where this leads

- [Latency](/wiki/system-design/latency) and [Throughput](/wiki/system-design/throughput): the same words applied to whole systems
- [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery): the complete toolbox
- [CAP Theorem & PACELC](/wiki/system-design/cap-theorem-pacelc): what a network split forces you to give up

Sources: [RFC 9293 on TCP](https://www.rfc-editor.org/rfc/rfc9293.html). Travel times are calculated from distance, not measured. The other programs were run on Linux.
