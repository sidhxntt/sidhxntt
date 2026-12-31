---
title: "Types of Computing Environments"
slug: "types-of-computing-environments"
section: "Cloud & DevOps"
group: "Cloud Basics"
order: 6001
icon: "🏢"
cover: "https://images.unsplash.com/photo-1571845615528-6d8d60c459ef"
coverPosition: "50%"
---

<callout icon="🏠" color="blue_bg">
<b>A computing environment answers one question: where does the program run, and who shares the machine?</b>

- The history swings like a pendulum: central (mainframe) → on your desk (PC) → central again (cloud) → partly back to you (edge)
- <b>Distributed:</b> several computers, one task. <b>Grid:</b> the same with computers that belong to different people
- Today almost every system is a mixture. Your phone, a cell tower, a data centre and a watch work on one app
</callout>


<table-of-contents />

---

## In plain words

Who bakes the bread?

- <b>Mainframe:</b> one enormous bakery for the whole city. Very reliable, very expensive. Everybody queues.
- <b>Personal computer:</b> everybody has an oven of their own. Independent, but the oven is cold for 23 hours a day.
- <b>Client and server:</b> the shop on the corner sells, the bakery bakes. You only order.
- <b>Cloud:</b> you rent ovens by the minute. One today, a hundred before Christmas.
- <b>Grid:</b> a thousand households lend their ovens at night for one large order.
- <b>Edge:</b> the rolls are finished in the shop itself, because they have to be warm. The dough still comes from the factory.
- <b>Embedded:</b> the toaster. It can do exactly one thing.

No model has ever completely replaced the previous one. The large bakery still exists.

Where the comparison stops: a roll takes hours to come from another continent. A request takes a tenth of a second. That is why so much could move into the cloud at all, and why the last tenth still matters in some cases.

---

## All kinds at a glance

![From your pocket to the data centre](cs-computing-map.svg)

| Kind | Idea | Today for example | Weakness |
| --- | --- | --- | --- |
| <b>Mainframe</b> | One extremely reliable machine for huge numbers of bookings | Banks, airlines, insurance | Expensive, few specialists |
| <b>Personal</b> | Everything on one device | Laptop, video editing | Broken = everything gone |
| <b>Time-sharing</b> | Many users or programs take turns on one computer | Every modern system: [Types of Operating Systems](/wiki/computer-science/types-of-operating-systems) | Under load everybody gets slower |
| <b>Client-server</b> | One asks, one answers | Practically every app: [How Computers Talk: Network Basics](/wiki/computer-science/how-computers-talk-network-basics) | The server is the bottleneck |
| <b>Distributed</b> | Several computers appear as one | Google Search, Cassandra, Spark | Parts fail, clocks differ |
| <b>Grid</b> | Computers of different owners on one problem | CERN's research network | Unequal machines, trust |
| <b>Cluster</b> | Many equal computers in one room | [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce) | |
| <b>Cloud</b> | Rent computers over the internet | [Cloud Computing](/wiki/computer-science/cloud-computing) | Dependence, costs |
| <b>Mobile</b> | Small, battery, moves about | Phone, watch | Network comes and goes |
| <b>Embedded</b> | Built into a device, one task | Brakes, washing machine, pacemaker | Hard to update |
| <b>Edge</b> | Calculate where the data arise | Cameras, cars, CDN | Many places to look after |

---

## The three that are often mixed up

| | Cluster | Grid | Cloud |
| --- | --- | --- | --- |
| Belongs to | One organisation | Many | A provider |
| Machines | Same | Mixed | Do not concern you |
| Purpose | Speed or reliability | One huge calculation | Anything you like |
| You pay | Purchase | You contribute something | Per use |

---

## Why divide at all?

Because one machine has limits. But dividing only helps for the part that <b>can</b> be divided:

```py
def speedup(divisible, machines): return 1 / ((1 - divisible) + divisible / machines)
print("machines:      ", *(f"{m:>7}" for m in (2, 10, 100, 10_000)))
for p in (.5, .9, .99): print(f"{p:.0%} divisible", *(f"{speedup(p, m):>6.1f}x" for m in (2, 10, 100, 10_000)))
```

Output:

```text
machines:             2      10     100   10000
50% divisible    1.3x    1.8x    2.0x    2.0x
90% divisible    1.8x    5.3x    9.2x   10.0x
99% divisible    2.0x    9.2x   50.3x   99.0x
```

If half of the work has to be done one after another, even ten thousand computers are not even twice as fast. This is <b>Amdahl's law</b>. It is the reason why you first look at the work and only then buy computers.

---

## Edge: why not everything in the cloud?

Three reasons: <b>time</b>, <b>amount of data</b>, and <b>no network</b>.

```py
light = 200_000                                                          # km per second in glass
for name, km in (("same city", 50), ("same continent", 1500), ("other side of the world", 15000)): print(f"{name:<25} there and back at least {2 * km / light * 1000:6.1f} ms")
print(f"\na car at 120 km/h drives in 100 ms: {120 / 3.6 * .1:.1f} m")
cams, mbit = 200, 4
print(f"{cams} cameras x {mbit} Mbit/s, all day to the cloud: {cams * mbit / 8 * 86400 / 1e6:.1f} TB per day")
print(f"only the 0.5% in which something happens:    {cams * mbit / 8 * 86400 / 1e6 * .005 * 1000:.0f} GB per day")
```

Output:

```text
same city                 there and back at least    0.5 ms
same continent            there and back at least   15.0 ms
other side of the world   there and back at least  150.0 ms

a car at 120 km/h drives in 100 ms: 3.3 m
200 cameras x 4 Mbit/s, all day to the cloud: 8.6 TB per day
only the 0.5% in which something happens:    43 GB per day
```

So the car brakes <b>itself</b> and sends the statistics later. The camera recognises on the spot whether somebody is there, and only sends these seconds.

| | Decide at the edge | Decide in the cloud |
| --- | --- | --- |
| Speed | Milliseconds | Tens to hundreds of milliseconds |
| Overview | Only one's own data | All devices together |
| Update | Thousands of devices | One place |
| Good for | Braking, sorting out, privacy | Learning, comparing, storing |

Typical division: <b>train</b> the model in the cloud, <b>use</b> it at the edge.

---

## Worked example: a parcel service

- <b>Scanner in the driver's hand</b> (mobile): has to work in the cellar too, so it stores first and sends later.
- <b>Sorting belt</b> (embedded + edge): 50 ms to decide where the parcel goes. No time for the cloud.
- <b>Tracking website</b> (cloud, client-server): at Christmas ten times as many visitors.
- <b>Route planning at night</b> (distributed): a million addresses, divided among a hundred computers.
- <b>Invoicing</b> (perhaps a mainframe): has been running since 1988 without an error. Nobody touches it.

Five environments, one company. The art is not in choosing <b>one</b>, but in cutting at the right places.

---

## Common mistakes

- <b>"The cloud replaces everything."</b> It is somebody else's computer. The laws of physics apply there as well.
- <b>Confusing grid and cloud.</b> With the grid you share, with the cloud you rent.
- <b>Building a distributed system because it sounds modern.</b> One strong computer is often faster, and always simpler.
- <b>Forgetting that devices go offline.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between distributed and grid computing?

Distributed computing is the general term for several computers on one task. A grid is a special case with loosely connected machines of different owners and different kinds.
</toggle>

<toggle>
What is edge computing?

Processing close to where data arise, to save time and bandwidth and to keep working without a connection.
</toggle>

<toggle>
What does Amdahl's law say?

The part of the work that cannot be divided limits the possible gain, no matter how many machines you add.
</toggle>

<toggle>
What is an embedded system?

A computer that is part of a device and has a fixed task, usually with little memory and strict time limits.
</toggle>

<toggle>
Why do mainframes still exist?

Because of extreme reliability, very many transactions, and decades of tested software whose replacement would be risky.
</toggle>

---

## Interview cheatsheet

- Where does it run, who shares it?
- Cluster = same owner. Grid = many. Cloud = rented.
- Edge: time, amount, offline.
- Amdahl: the undivided rest wins.

## Where this leads

- [Cloud Computing](/wiki/computer-science/cloud-computing): renting instead of buying
- [Types of Operating Systems](/wiki/computer-science/types-of-operating-systems): the same question within one computer
- [Clusters and MapReduce](/wiki/computer-science/clusters-and-mapreduce): dividing work in practice
- [Introduction to Distributed Systems](/wiki/system-design/introduction-to-distributed-systems): what goes wrong when several computers work together

Sources: own calculations in Python 3.13. The speeds and data rates in the examples are rounded assumptions.
