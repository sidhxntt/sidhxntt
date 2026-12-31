---
title: "Design LeetCode"
slug: "design-leetcode"
section: "Real Use Cases"
group: ""
order: 4002
icon: "🐬"
cover: "#f6d048"
coverPosition: "40%"
---

<callout icon="🏎️" color="blue_bg">
**An online judge lets strangers run programs on its own machines, so it needs a very good cage.**

- Accept at once, run in a queue
- Time, memory, processes and network are limited, and the solution stays outside
- Contests are known beforehand, so start the machines earlier
</callout>

<table-of-contents />

---

## In plain words

A driving examiner lets **complete strangers** drive his car, one after another. He needs a closed area, a second brake pedal and a full tank. And on the day of the big exam, 10,000 want to drive at the same time.

An online judge for programming tasks does the same: it runs **other people's programs on its own machines**. Any of them could have an endless loop, eat all the memory, or try to steal the solutions of the others. That is the heart of this task. The rest is a normal website.

---

## What we are building

<columns>
<column>
### It must

1. Show tasks
2. Accept a solution, run it, and judge it
3. Contests with a live ranking
</column>
<column>
### And it should be

- **Safe:** no program can break out or see others
- **Fair:** the same time measurement for all
- **Quick:** a result within a few seconds
- **Ready for the rush:** 10,000 people start at the same second
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> finding copied solutions, discussion pages, the editor in the browser.
</callout>

---

## Rough numbers

A contest: 10,000 people, 20 attempts each, 2 hours, 20 test cases per attempt.

- 200,000 attempts in 7,200 seconds: 28 a second on average, at the end perhaps 150
- Each runs for about 2 seconds, with everything around it
- 150 x 2 = **300 places** on which something is running at the same time. With 8 per machine: about 40 machines

**Without a contest** five are enough. So machines should come and go. And as the contest stands in the calendar, they are started **ten minutes beforehand** and not when the queue is already long.

---

## The way of a solution

![Accept at once, run at leisure in a cage](sd-leetcode-design.svg)

1. The app sends the program. The service stores it, puts a job into the queue, and answers at once: "attempt 812, waiting"
2. A free worker takes the job and runs it in a cage
3. The result is stored
4. The app asks every second: "812?" (Simple, and with 10,000 people no problem at all. More elegant: the server reports it by itself, see [Push vs Pull](/wiki/system-design/push-vs-pull).)

**Why a queue?** Because at the end of the contest everyone submits at once. Without it, the workers would collapse. With it, it takes ten seconds longer.

---

## The cage

Layer by layer, because each one can have a hole:

| Danger | Protection |
| --- | --- |
| Endless loop | Time limit, for computing time **and** for real time |
| Eats memory | Fixed limit |
| Starts a thousand copies of itself | Limit for processes |
| Writes the disk full | Files only in a small temporary folder |
| Prints gigabytes | Cut off the output |
| Sends the test cases home | **No network** |
| Reads other people's solutions | Its own file system, its own user |
| Finds a hole in the kernel | Container alone is not enough: gVisor or a tiny virtual machine (Firecracker) |

The first four can be tried out with nothing but the operating system:

```python
import resource
import subprocess
import sys


def limits():
    resource.setrlimit(resource.RLIMIT_CPU, (1, 1))                      # 1 second of computing time
    resource.setrlimit(resource.RLIMIT_AS, (256 << 20, 256 << 20))       # 256 MB of memory
    resource.setrlimit(resource.RLIMIT_FSIZE, (1 << 20, 1 << 20))        # files up to 1 MB


def judge(program, tests):
    for n, (given, wanted) in enumerate(tests, 1):
        try:
            r = subprocess.run([sys.executable, "-I", "-c", program], input=given, capture_output=True,
                               text=True, timeout=3, preexec_fn=limits, env={})
        except subprocess.TimeoutExpired:
            return f"too slow (test {n})"
        if r.returncode < 0:
            return f"too slow (test {n})"                                # stopped by the system
        if "MemoryError" in r.stderr:
            return f"too much memory (test {n})"
        if r.returncode:
            return f"crashed (test {n}): {r.stderr.strip().splitlines()[-1]}"
        if r.stdout.split() != wanted.split():
            return f"wrong (test {n}): expected {wanted}, got {r.stdout.strip()}"
    return "accepted"


tests = [("1 2", "3"), ("10 -4", "6"), ("0 0", "0")]
for name, program in {
    "right": "a, b = map(int, input().split()); print(a + b)",
    "wrong": "a, b = map(int, input().split()); print(abs(a) + abs(b))",
    "endless": "while True: pass",
    "greedy": "x = 'a' * (1 << 30)",
    "broken": "print(1 / 0)",
}.items():
    print(f"{name:<8}", judge(program, tests))
```

```txt
right    accepted
wrong    wrong (test 2): expected 6, got 14
endless  too slow (test 1)
greedy   too much memory (test 1)
broken   crashed (test 1): ZeroDivisionError: division by zero
```

**This is not a safe cage,** only the first layer. This program could still read files and use the network. In a real system all of it runs in a container without network, without rights, with a read-only file system, and for strangers in a tiny virtual machine of its own:

```bash
docker run --rm --network none --read-only --cap-drop ALL --pids-limit 64 \
       --memory 256m --cpus 1 --user 65534 --tmpfs /tmp:size=16m  judge-python
```

(Not run here.)

**The right answers never go into the cage.** Only the input goes in, and comparing is done outside. Otherwise a program could simply read the solution.

### Quick, nevertheless

Starting a fresh cage takes time. So a few **empty ones are kept ready** for each language. After use they are thrown away, never used again for somebody else.

### Fair

If a neighbour on the machine is using everything, my program runs more slowly. So give fixed processor cores, do not overload the machine, and count **computing time**, not real time. If somebody is just over the limit, run it a second time.

---

## The live ranking

Points, and with equal points the one who was faster. A sorted set in Redis keeps this in order. But it sorts by **one** number. So pack both into one:

```python
START, END = 0, 7200                                 # seconds


def rank_value(points, last_correct):                # more points first, then earlier
    return points * 10_000 + (END - last_correct)


people = {"Asha": (12, 3100), "Ravi": (12, 2800), "Meera": (15, 7000), "Dev": (7, 600)}
for place, (name, (p, t)) in enumerate(sorted(people.items(), key=lambda kv: -rank_value(*kv[1])), 1):
    print(place, name, f"{p} points, after {t} s", "->", rank_value(p, t))
```

```txt
1 Meera 15 points, after 7000 s -> 150200
2 Ravi 12 points, after 2800 s -> 124400
3 Asha 12 points, after 3100 s -> 124100
4 Dev 7 points, after 600 s -> 76600
```

```txt
ZADD contest:51 124400 ravi          # new value
ZREVRANGE contest:51 0 49 WITHSCORES # the top 50
ZREVRANK contest:51 ravi             # my place
```

With 10,000 people each of these takes well under a millisecond. **The truth is in the database** (every attempt with time). If Redis fails, the ranking is calculated anew from there.

All look at the same first page. So keep it for one second in the cache, and 10,000 requests become one.

---

## When something fails

| Failure | What happens |
| --- | --- |
| A worker dies in the middle | The job was not ticked off, and another runs it. It is harmless twice |
| The queue gets long | Honestly show "place 340", first a few test cases for everybody, the rest later |
| A program breaks the worker every time | After three attempts put aside, otherwise it knocks out one after another |
| Redis is away | Ranking pauses, submitting continues |

---

## Deep dive (interview Q&A)

<toggle>
How do you save machines at the rush?

During the contest run only some of the test cases, for example 5 of 40, and give a preliminary result. Afterwards all of them. Some well-known contests do this. And stop at the first wrong test case.
</toggle>

<toggle>
How do you compare results that are not exactly equal?

Decimal numbers with a tolerance, sets without order, several right answers with a small **checking program** for this task. It also runs in a cage, because somebody writes that too.
</toggle>

<toggle>
Container or virtual machine?

A container shares the kernel with all others. An error in it, and somebody gets out. For colleagues that is acceptable, for strangers from the internet I would not do it. Firecracker machines start in well under a second and have their own kernel. AWS runs other people's functions that way.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Queue, workers, time and memory limits, sorted set |
| Senior | Layers of protection, answers outside, machines started beforehand, equal points |
| Staff | Own kernel, fair measuring, preliminary judging, cost |

---

## Interview cheatsheet

- Accept at once, run in the queue
- Cage: time, memory, processes, files, no network, own kernel
- Solutions never go in
- Contest is known beforehand: start machines earlier
- Ranking in Redis, truth in the database
