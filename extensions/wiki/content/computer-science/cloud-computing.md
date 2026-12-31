---
title: "Cloud Computing"
slug: "cloud-computing"
section: "Cloud & DevOps"
group: "Cloud Basics"
order: 6002
icon: "☁️"
cover: "https://images.unsplash.com/photo-1693813543601-2152971ef956"
coverPosition: "50%"
---

<callout icon="☁️" color="blue_bg">
<b>Cloud computing means: rent computers by the second instead of buying them. The rest follows from that.</b>

- <b>Five characteristics:</b> help yourself, over the network, shared, quickly more or less, pay what the meter shows
- <b>Scalable</b> = can become larger. <b>Elastic</b> = becomes larger <b>and smaller</b> by itself
- The provider looks after the building, <b>you</b> look after your doors: shared responsibility
</callout>


<table-of-contents />

---

## In plain words

Around 1900 every factory had its own steam engine. A machinist, a coal cellar, a chimney. Then came the power grid. Suddenly you put a plug in the wall and paid by the meter.

Computers have followed the same path:

- <b>Before:</b> order a server, wait six weeks, set it up, repair it, and replace it after five years.
- <b>Today:</b> one command, one minute, one computer. Another command, and it is gone.

What matters is not that it is cheaper. (Often it is <b>not</b>.) What matters is that a <b>mistake costs little</b>. Guessed too large? Switch it off. Idea does not work? Pay 3 euros and forget it.

Where the comparison stops: electricity is the same everywhere. You can change the supplier tomorrow. Cloud services are <b>not</b> the same everywhere. Whoever uses many special services stays tied to them.

---

## The five characteristics

This is the definition of the American standards institute NIST, and it is asked about in many interviews:

| Characteristic | In plain words |
| --- | --- |
| <b>On-demand self-service</b> | You click, nobody has to approve it by hand |
| <b>Broad network access</b> | Over the network, from any device |
| <b>Resource pooling</b> | Many customers share large machines, without seeing each other |
| <b>Rapid elasticity</b> | Quickly more, quickly less |
| <b>Measured service</b> | There is a meter, and you pay what it shows |

If one is missing, it is just a rented server. That is fine too, but it is not a cloud.

---

## Growing: up, out, and back again

![Own servers for the peak, or following demand](cs-elasticity.svg)

- <b>Vertical</b> (scale up): a stronger computer. Simple, but there is a largest one, and usually a restart is needed.
- <b>Horizontal</b> (scale out): more computers. Practically without limit, but the program has to be able to cope: [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful).
- <b>Elastic:</b> the number follows demand, down as well as up.

```py
import math
load = [20, 15, 12, 10, 10, 15, 30, 60, 90, 100, 105, 110, 120, 115, 110, 105, 110, 130, 160, 200, 220, 180, 100, 50]     # requests per second, per hour
per, price = 25, .10                                                                 # one server manages 25/s, costs 10 cents an hour
peak = math.ceil(max(load) / per); fixed = peak * 24 * price
elastic = sum(max(2, math.ceil(l * 1.2 / per)) for l in load) * price                # 20% reserve, at least 2
print(f"for the peak: {peak} servers all day  = {fixed:5.2f} a day, used {sum(load) / (peak * per * 24):.0%}")
print(f"elastic:      2 to {max(max(2, math.ceil(l * 1.2 / per)) for l in load)} servers      = {elastic:5.2f} a day, used {sum(load) / (elastic / price * per):.0%}")
steady = [110] * 24; f2 = math.ceil(110 / per) * 24 * price
print(f"with an even load of 110/s: {math.ceil(110 / per)} servers all day = {f2:.2f}. Nothing to switch off, so elasticity brings nothing")
```

Output:

```text
for the peak: 9 servers all day  = 21.60 a day, used 40%
elastic:      2 to 11 servers      = 12.20 a day, used 71%
with an even load of 110/s: 5 servers all day = 12.00. Nothing to switch off, so elasticity brings nothing
```

---

## What does it cost, honestly?

| You pay for | Watch out |
| --- | --- |
| <b>Computing time</b> | Also when the computer does nothing |
| <b>Storage</b> | Also for things that everybody has forgotten |
| <b>Data going out</b> | Coming in is usually free, going out is not. The most frequent surprise |
| <b>Requests</b> | Fractions of a cent each, but there are millions |
| <b>Convenience</b> | Managed databases cost more than a bare server |

Four habits that save more than any trick:

1. <b>Set up a budget alarm</b>, on the first day.
2. <b>Label everything</b> (tags): who, what, for how long?
3. <b>Switch off test systems</b> at night and at weekends. That is almost two thirds of the hours.
4. <b>Commit yourself</b> to one or three years only for what really always runs.

```py
hours = 24 * 7; work = 12 * 5
print(f"a test system only on workdays from 8 to 20: {work} of {hours} hours, {1 - work / hours:.0%} saved")
```

Output:

```text
a test system only on workdays from 8 to 20: 60 of 168 hours, 64% saved
```

When is owning cheaper? With an <b>even, large, predictable</b> load and people who can look after it. Some companies have gone back for exactly this reason.

---

## Who is responsible for what?

The provider: building, power, hardware, network, virtualisation. You: <b>what you put into it and who is allowed in</b>. The more of the service is ready-made, the more they take on: [Cloud Models: Public, Private, IaaS, PaaS and SaaS](/wiki/computer-science/cloud-models-public-private-iaas-paas-and-saas).

Almost all known "cloud break-ins" were not break-ins at the provider. They were open storage, forgotten keys, and rights that were too broad. In all three cases the customer left the door open.

---

## Advantages and disadvantages

| For | Against |
| --- | --- |
| Start in minutes | Running costs that nobody stops |
| Worldwide locations | <b>Lock-in:</b> special services exist only here |
| Failures are planned for | If the provider has a fault, you can only wait |
| Services you could never build yourself | Less control and insight |
| | Laws: where may the data lie? |

Against lock-in: use open standards for the core (PostgreSQL, containers, Kafka). Take special services deliberately, where they really save you time. Do not try to run on three clouds at once. Usually that costs more than it brings.

---

## What is it made of?

![From the building to your application](cs-cloud-layers.svg)

- <b>Front:</b> what you see. Console, command line, API. <b>Everything</b> goes through the API, the website too.
- <b>Behind:</b> an enormous number of computers, a network, and a program that decides which customer goes where.
- What makes it possible: [Virtualisation](/wiki/computer-science/virtualisation).

An earlier idea is <b>SOA</b> (service-oriented architecture): divide company software into services with clear interfaces. The cloud took it over, and microservices are its grandchildren: [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture).

---

## Common mistakes

- <b>"The cloud is cheaper."</b> It is <b>more flexible</b>. Cheaper only if you use the flexibility.
- <b>Moving old servers one to one.</b> ("Lift and shift") Then you pay the price of the cloud without its advantages. As a first step fine, as the goal not.
- <b>Leaving test systems running.</b>
- <b>"The provider makes the backups."</b> Rarely by itself, and never against your own mistakes: [Backup and Recovery](/wiki/computer-science/backup-and-recovery).
- <b>Confusing scalable with elastic.</b>

---

## Deep dive (interview Q&A)

<toggle>
What are the five characteristics of cloud computing?

Self-service on demand, access over the network, pooled resources, rapid elasticity and measured usage.
</toggle>

<toggle>
What is the difference between scalability and elasticity?

Scalability is the ability to grow. Elasticity means that this happens automatically and in both directions according to demand.
</toggle>

<toggle>
What is the difference between vertical and horizontal scaling?

Vertical: a stronger machine. Horizontal: more machines, among which the load is distributed.
</toggle>

<toggle>
What is vendor lock-in?

Changing the provider is so expensive that it hardly comes into question, because you use its special services and data formats.
</toggle>

<toggle>
What does shared responsibility mean?

The provider secures the cloud itself, the customer secures what they run in it: data, access and settings.
</toggle>

<toggle>
When is the cloud not the right choice?

With an even, large load, very strict legal requirements, special hardware, or if there is no reliable connection.
</toggle>

---

## Interview cheatsheet

- Rent, by the second.
- Elastic = back down as well.
- Outgoing data costs money.
- Budget alarm on day one.
- Provider: building. You: doors.

## Where this leads

- [Cloud Models: Public, Private, IaaS, PaaS and SaaS](/wiki/computer-science/cloud-models-public-private-iaas-paas-and-saas): how much of it do you want to do yourself?
- [Virtualisation](/wiki/computer-science/virtualisation): the technology behind it
- [AWS: Regions, Zones and the Big Picture](/wiki/computer-science/aws-regions-zones-and-the-big-picture): the largest provider
- [How to Scale a System](/wiki/system-design/how-to-scale-a-system): using elasticity properly

Sources: the five characteristics follow the definition of NIST (SP 800-145). Own calculations in Python 3.13, the prices in them are made up.
