---
title: "Clocks and Time in Computers"
slug: "clocks-and-time-in-computers"
section: "Computer Systems"
group: "Computer Basics"
order: 1007
icon: "🕰️"
cover: "https://images.unsplash.com/photo-1582189587033-17c59adf24ae"
coverPosition: "50%"
---

<callout icon="🕰️" color="yellow_bg">
<b>Every computer has its own clock, and no two of them agree exactly.</b> Software that forgets this breaks in strange ways.

- The <b>wall clock</b> tells you the date and can jump backwards. The <b>monotonic clock</b> only moves forward. Use the second one to measure how long something took
- Clocks on different machines differ by milliseconds even when they are kept in step
- So a time stamp cannot prove which of two events on different machines came first
</callout>


<table-of-contents />

---

## In plain words

Look around your home. The oven, your watch, the phone and the wall clock probably show slightly different times. Now imagine settling a family argument about who came home first using two different clocks that disagree by a minute.

That is the situation inside every company with more than one server.

A <b>stopwatch</b> is different. It does not know the date, but it is perfect for "how long did that take?", and nobody can set it back while it is running.

Where the comparison stops: household clocks drift by minutes. Servers drift by milliseconds. But computers do millions of things in a millisecond, so for them it is the same problem.

---

## How a computer keeps time

A small quartz crystal vibrates at a known speed, and the computer counts the vibrations. Cheap crystals are not exact. Heat, age and manufacturing make each one run a little fast or slow. This is <b>drift</b>.

```py
drift = 50e-6                         # 50 parts per million, a plausible figure for an ordinary crystal
print(f"one hour:  {drift * 3600 * 1000:.0f} ms")
print(f"one day:   {drift * 86400:.1f} s")
print(f"one month: {drift * 86400 * 30 / 60:.1f} minutes")
```

Output:

```text
one hour:  180 ms
one day:   4.3 s
one month: 2.2 minutes
```

### NTP: asking someone who knows

<b>NTP</b> (Network Time Protocol) keeps clocks close together. A machine asks a time server "what time is it?", measures how long the question took, and assumes the trip was equally long in both directions.

![Flow diagram: Your server, Time server](diagram:flow-98d67acea693.svg)

If the two directions are not equally long, the guess is off by up to half the trip. Inside a data centre NTP usually gets machines within about a millisecond. Over the public internet expect tens of milliseconds.

A small error is fixed gently by running the clock slightly faster or slower for a while. A big error may be fixed with a jump, and that jump can go <b>backwards</b>.

---

## Two clocks for two questions

| | Wall clock (real time) | Monotonic clock |
| --- | --- | --- |
| Answers | What date and time is it? | How much time has passed? |
| Can go backwards? | Yes, when corrected or set by hand | No |
| Means something on another machine? | Roughly | No, it often counts from the last restart |
| Use it for | Logs, "created at", calendars | Timeouts, measuring speed, retry delays |
| Linux name | `CLOCK_REALTIME` | `CLOCK_MONOTONIC` |
| Python | `time.time()` | `time.monotonic()`, `time.perf_counter()` |

### Worked example: a duration that goes wrong

Here the wall clock is corrected by two seconds while a job runs. The correction is simulated, since setting the real clock would upset the machine.

```py
import time

class WallClock:                       # a stand-in for the system clock
    offset = 0.0
    def now(self): return time.time() + self.offset

wall = WallClock()
w0, m0 = wall.now(), time.monotonic()
time.sleep(0.2)                        # the job
wall.offset -= 2.0                     # NTP steps the clock back
print(f"wall clock says   {wall.now() - w0:+.2f} s")
print(f"monotonic says    {time.monotonic() - m0:+.2f} s")
```

Output:

```text
wall clock says   -1.80 s
monotonic says    +0.20 s
```

A negative duration looks silly, but it has caused real outages. A timeout computed from the wall clock may fire at once, or never.

---

## Writing time down

- <b>Unix time</b> counts seconds since 1 January 1970 in UTC. It is one number, the same everywhere on Earth.
- <b>UTC</b> is the world's reference time, with no daylight saving.
- <b>ISO 8601</b> is the readable form: `2026-03-29T01:30:00Z`, where `Z` means UTC.

```py
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

t = datetime(2026, 3, 29, 1, 30, tzinfo=timezone.utc)
print(int(t.timestamp()))
for z in ("Asia/Kolkata", "Europe/London", "America/New_York"):
    print(f"{z:<18}", t.astimezone(ZoneInfo(z)).isoformat())
```

Output:

```text
1774747800
Asia/Kolkata       2026-03-29T07:00:00+05:30
Europe/London      2026-03-29T02:30:00+01:00
America/New_York   2026-03-28T21:30:00-04:00
```

The rule that saves you: <b>store UTC, show local time.</b> There is one exception. For a future appointment ("9 a.m. in London next June") store the local time and the zone name, because governments change the rules.

### Leap seconds

The Earth does not turn at a perfectly steady speed, so a second has been added to UTC now and then. Unix time pretends this never happens. Large providers spread the extra second over many hours so that no clock shows anything odd. Systems that ignored it have crashed. The scientific bodies in charge have decided to stop adding them by 2035.

---

## Why time stamps cannot order events

![The later write carries the earlier time stamp](cs-clock-skew-order.svg)

Server B's clock is 50 ms behind. A customer changes an address on A and then again on B. The second change is newer, but its time stamp is older. A system that keeps "the latest time stamp" throws the newer one away.

### Count instead of measuring

You often do not need the time. You need the <b>order</b>. A <b>logical clock</b> is just a counter with two rules:

1. Add one before every event, and attach the number to every message you send.
2. When a message arrives, set your counter to the larger of the two, then add one.

```py
class Node:
    def __init__(self, name): self.name, self.t = name, 0
    def event(self, what): self.t += 1; print(f"{self.name}{self.t}: {what}"); return self.t
    def receive(self, stamp, what): self.t = max(self.t, stamp); return self.event(what)

a, b = Node("A"), Node("B")
a.event("customer signs up")
m = a.event("send 'new customer' to B")
b.receive(m, "B gets the message")
b.event("B sends the welcome email")
```

Output:

```text
A1: customer signs up
A2: send 'new customer' to B
B3: B gets the message
B4: B sends the welcome email
```

If one event caused another, it always has the smaller number. This is a <b>Lamport clock</b>. It does not work the other way round: a smaller number alone does not prove what caused what. A <b>vector clock</b> keeps one counter per machine and can tell you when two events were truly independent.

---

## Common mistakes

- Measuring durations with `time.time()`. Use the monotonic clock.
- Sending a monotonic value to another machine. It means nothing there.
- Storing local time without a zone. Twice a year an hour repeats or disappears.
- Trusting "last write wins" when the writes come from different machines.
- Using the time as a unique id. Two events can land in the same millisecond.

---

## Deep dive (interview Q&A)

<toggle>
How would you measure how long a request took?

Read a monotonic clock before and after on the same machine and subtract. Never subtract time stamps from two machines without allowing for the difference between their clocks.
</toggle>

<toggle>
Can two servers have exactly the same time?

No. You can only keep the difference small and know how big it might be. Some databases, Google's Spanner being the famous one, make the uncertainty explicit and wait it out before confirming a write.
</toggle>

<toggle>
What does a Lamport clock give you that a wall clock does not?

A guarantee: if A led to B, A's number is smaller. A wall clock gives a rough date but no guarantee between machines.
</toggle>

<toggle>
A lock expires after 10 seconds. What can go wrong?

The holder can pause, for example for garbage collection, for longer than that. It still believes it owns the lock because it did not notice time passing. The protected resource has to check too.
</toggle>

---

## Interview cheatsheet

- Wall clock for dates, monotonic clock for durations.
- NTP keeps servers within about a millisecond in a data centre, not at zero.
- Store UTC, show local.
- "I would not order events by time stamps from different machines. I would use a counter, a version or one owner."
- Lamport clock: count, attach, take the maximum, add one.

## Where this leads

- [Introduction to Distributed Systems](/wiki/system-design/introduction-to-distributed-systems): the lack of a shared clock is one of its starting problems
- [Unique ID Generators](/wiki/system-design/unique-id-generators): ids that contain a time must handle a clock that steps back
- [Stream Processing](/wiki/system-design/stream-processing): the time an event happened and the time it arrived are different things

Sources: [clock_gettime manual](https://man7.org/linux/man-pages/man2/clock_gettime.2.html). The code was run in Python 3.
