---
title: "Observability"
slug: "observability"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2060
icon: "🔭"
cover: "/wiki/covers/nasa-space-shuttle-challenger.jpg"
coverPosition: "50%"
---

<callout icon="🔭" color="pink_bg">
**Being able to see from outside what is going on inside, even with a problem nobody has ever seen before.**

- Metrics say that something is wrong, traces say where, logs say why
- Wake people for what customers feel, not for a busy processor
- One number ends the argument between "faster" and "safer"
</callout>

<table-of-contents />

---

## In plain words

Your car has a speedometer, a fuel gauge and a few warning lamps. They tell you *that* something is wrong. The garage has a list of everywhere you drove today and how long each stretch took. That tells you *where*. And there is the logbook: "14:02, oil pressure too low at 4,100 revolutions". That tells you *why*.

A computer system needs all three:

- **Metrics:** the gauges. Numbers over time
- **Traces:** the route of one single request through all services
- **Logs:** the notebook of single events

**Monitoring** means watching gauges you have set up because you know the danger. **Observability** means more: that you can find the cause even of a problem **nobody thought of beforehand**, without adding new code first.

---

## The three signals compared

![Metrics say that, traces say where, logs say why](sd-obs-three.svg)

| | Metrics | Traces | Logs |
| --- | --- | --- | --- |
| Looks like | `checkout_errors = 14` | Request → prices → database, with times | One line with details |
| Good for | Curves, alarms | Finding the slow stop | The exact error |
| Amount | Tiny, always the same | Medium, so keep only some | Gigantic |
| Trap | Too many labels | Keeping all of them | Personal data gets in |

**The trap with the labels.** For each combination of labels, a separate curve is stored. 20 pages x 5 error codes = 100 curves. Nice. Add the customer number as a label and you have 100 x 1 million. Your monitoring collapses and the bill explodes. Customer numbers belong into logs and traces, never into metrics.

**The thread that ties it all together:** each request gets a number at the entrance, the *trace id*. All services pass it on and write it into **every** log line. Then one click takes you from the peak in the curve to a slow request, and from there to its log lines.

```txt
{"time":"14:02:11","level":"error","service":"prices","trace":"9f2c81","order":812,"msg":"query took 5210 ms"}
```

Write logs like this one, as fields and not as sentences. Then the computer can search: all lines with `service = prices` and `trace = 9f2c81`.

---

## How the data gets there

Two words that often get mixed up: **instrumentation** is building the measuring points into the program. **Telemetry** is the data they send out.

![Flow diagram: Services with measuring points, Collector: bundle, clean, select, Alarm, Person on duty, Dashboards](diagram:flow-39cb662add0a.svg)

Nobody has to invent the measuring points. **OpenTelemetry** is an open standard with ready-made libraries. Much is recorded automatically: incoming calls, database queries. The advantage of a standard: you can change the tool behind it without touching the services.

The collector in the middle does three useful things: it **bundles**, it **removes** what must not be stored (passwords, card numbers), and it **selects** which traces are worth keeping.

How to build the store and the alarm yourself is on [Design Real-time Monitoring System (APM) - Data Engineering](/wiki/system-design/design-real-time-monitoring-system-apm-data-engineering).

---

## What should I measure?

You can measure a thousand things. Begin with these.

**For each service, three curves (RED):**

- **R**ate: how many requests?
- **E**rrors: what share went wrong?
- **D**uration: how long did they take?

**For each machine, disk or queue (USE):**

- **U**tilisation: how busy is it?
- **S**aturation: how much is waiting in front of it?
- **E**rrors

**For data pipelines:** how fresh is the newest row, did about the usual amount arrive, how far behind is the reader, how many checks failed?

**And one number from the business:** orders per minute. If this curve falls while all others are green, the others are lying.

### Why the average lies

```python
import random

random.seed(4)
ms = [random.gauss(50, 8) for _ in range(9_850)] + [random.gauss(5_000, 400) for _ in range(150)]
random.shuffle(ms)


def p(values, share):
    return sorted(values)[int(len(values) * share)]


print(f"average {sum(ms) / len(ms):.0f} ms, p50 {p(ms, .50):.0f}, p95 {p(ms, .95):.0f}, p99 {p(ms, .99):.0f}")

quiet = [random.gauss(50, 8) for _ in range(1_000)]                 # server A: few requests, all fine
print(f"average of the two p99: {(p(quiet, .99) + p(ms, .99)) / 2:.0f} ms, true p99 of both: {p(quiet + ms, .99):.0f} ms")
```

```txt
average 124 ms, p50 50, p95 65, p99 4847
average of the two p99: 2458 ms, true p99 of both: 4786 ms
```

The average looks acceptable. But 150 of 10,000 people waited five seconds! That is only visible in **p99**: "99 of 100 were faster than this". The background is on [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread).

The second line shows a common mistake: percentiles of several servers must **not** be averaged. You have to add up the counters behind them and calculate anew.

---

## How reliable is reliable enough?

100% is impossible and nobody would pay for it. So you agree on a number. Four terms go with it:

| Term | In plain words | Example |
| --- | --- | --- |
| **SLI** | What we measure | Share of checkouts that work and take less than half a second |
| **SLO** | What we aim for | 99.9% within 30 days |
| **SLA** | What we promise customers, with a penalty | 99.5%, otherwise money back |
| **Error budget** | What may go wrong | 0.1% of 30 days = 43 minutes |

The budget is the clever part. It ends the eternal argument between "faster" and "safer":

- **Budget left?** Publish boldly, that is what it is there for
- **Budget used up?** No new features until it is stable again

Measure from the **user's point of view**. He does not care whether a server is at 90%. He cares whether he can pay.

---

## When should the phone ring at night?

Not at "CPU above 80%". Perhaps nobody notices anything. Rather: **the budget is melting too fast.**

![The steeper the line, the sooner somebody has to get up](sd-obs-burn.svg)

*Burn rate 1* means: at the end of 30 days the budget is exactly used up. *Burn rate 14.4* means: gone after two days. Google suggests these values for an aim of 99.9%:

| What to do | Looked at over | And also over | Speed | Budget gone by then |
| --- | --- | --- | --- | --- |
| Wake somebody | 1 hour | 5 minutes | 14.4 | 2% |
| Wake somebody | 6 hours | 30 minutes | 6 | 5% |
| Write a ticket | 3 days | 6 hours | 1 | 10% |

Both periods must be exceeded. The long one prevents a hiccup from waking anybody. The short one makes the alarm **stop** soon after the repair.

**A good alarm** is urgent, somebody can do something about it, and it contains a link to instructions. If an alarm has been ignored twice, repair it or delete it. Whoever is woken for nothing ten times sleeps through the eleventh.

---

## A night in real life

<callout icon="🚨" color="red_bg">
<b>14:02.</b> The phone rings: the budget of the checkout is burning 14 times too fast.
</callout>

1. **Is it real, how bad?** 99 of 100 checkouts used to be done in 0.3 seconds, now in 6. Only checkout, but in all regions
2. **What has changed?** On the dashboard a line: prices service, new version, 13:58
3. **First stop the damage.** Old version back. 14:09: everything normal again
4. **Now, in peace: where was the time lost?** A slow trace shows 40 database queries in one request
5. **Why?** The log lines with this number: one query per item in the basket
6. **Never again.** One query for all items, a test that counts queries, and next time try the new version on one in a hundred first

The order is what matters: **stop the bleeding first, look for the cause afterwards.** Many do it the other way round and lose half an hour.

And afterwards you write a page about it, **without blaming anybody**. Not "Ravi forgot ...", but "our tests did not notice that ...". Otherwise next time nobody will say what really happened.

---

## Common mistakes

- **200 curves on one screen** and nobody knows which one matters. Four at the top, the rest one click below
- **Alarms on causes** (memory, CPU) instead of effects
- **Logging everything "just in case".** Often logs cost more than the servers they come from. Set an expiry: 14 days quickly searchable, after that cheap storage
- **Passwords and card numbers in logs.** They stay there for years, and many people can read them
- **Monitoring runs on the machines it monitors**

---

## Deep dive (interview Q&A)

<toggle>
You cannot keep every trace. Which ones do you keep?

**Decide at the beginning:** roll the dice, keep one in a hundred. Cheap, but precisely the rare error is mostly lost.

**Decide at the end:** wait until the request is finished, then keep all errors, all slow ones, and one percent of the normal ones. Better, but the collector has to remember everything until then, and all parts of a trace must arrive at the same collector.
</toggle>

<toggle>
How does the number get from one service to the next?

As a line in the header of each request: `traceparent`, a common standard. It contains the trace number and the number of the step before. With queues you must put it into the message yourself, otherwise the trail ends there. That is the most frequent gap.
</toggle>

<toggle>
Who watches the watcher?

Run it separately from everything else. And let it send a sign of life every minute to an outside service. If the sign of life **does not come**, that service calls. An alarm for silence.
</toggle>

<toggle>
Your aim is 99.9%, but you depend on a service that only manages 99.5%.

Then you cannot keep it, as long as every request needs this service. Either make it dispensable (cache, reduced version, do it later), or ask two providers, or honestly lower the aim. See [High Availability](/wiki/system-design/high-availability).
</toggle>

<toggle>
How does this work without touching the program?

Measuring points can be put in from outside: a small helper beside each service sees all calls, or the operating system itself reports them (eBPF). Good for a first overview. But "this order had 40 items" only your own code knows.
</toggle>

---

## Interview cheatsheet

- Metrics: that. Traces: where. Logs: why. One number connects them
- RED for services, USE for machines, one number from the business
- Percentiles, never averages, and never average percentiles
- SLO and budget: 99.9% = 43 minutes a month, 99.99% = 4
- Alarm on what users feel. First repair, then investigate
- End every design with: "I would watch these three curves"

Source: [Google SRE Workbook, Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)
