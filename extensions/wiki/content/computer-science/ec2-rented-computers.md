---
title: "EC2: Rented Computers"
slug: "ec2-rented-computers"
section: "Cloud & DevOps"
group: "AWS"
order: 6008
icon: "🖥️"
cover: "https://images.unsplash.com/photo-1695116794036-dac45f34c4a5"
coverPosition: "50%"
---

<callout icon="🖥️" color="green_bg">
<b>EC2 is a rented computer: choose the size, choose the system, start it, and after a minute you can log in.</b>

- The name says it all: <code>m8g.large</code> = family m, generation 8, own processor (g), size large
- <b>Four prices for the same computer:</b> on demand, committed, spot, dedicated
- A single one is a hobby. Several in an <b>Auto Scaling group</b> behind a load balancer are a service
</callout>


<table-of-contents />

---

## In plain words

Car hire.

- <b>Instance type:</b> small car, estate, lorry, sports car. All of them drive, but you do not move house in a sports car.
- <b>On demand:</b> the price at the counter. Expensive, but at any time and for as long as you like.
- <b>Committed</b> (Savings Plan): you sign for a year. Much cheaper, even if the car is parked.
- <b>Spot:</b> "take this one for a tenth, but if a full-price customer comes, you must return it within two minutes."
- <b>Dedicated:</b> the car is there only for you.
- <b>AMI</b> is the equipment: which radio, which seats, already installed.

Where the comparison stops: with a hire car you return it at the end. An instance that you <b>forget</b> goes on costing money, every second, for years.

---

## Reading the name

![m8g.2xlarge taken apart](cs-ec2-name.svg)

| Family | Optimised for | For |
| --- | --- | --- |
| <b>t</b> (t3, t4g) | Little load with occasional peaks | Test, small websites |
| <b>m</b> | Balance (1 processor : 4 GB) | Most things |
| <b>c</b> | Processor (1 : 2) | Calculating, encoding video |
| <b>r</b>, <b>x</b> | Memory (1 : 8 and more) | Databases, caches |
| <b>i</b>, <b>d</b> | Fast or large local disks | Search, big data |
| <b>g</b>, <b>p</b>, <b>trn</b>, <b>inf</b> | Graphics cards, AI chips | Training and using models |

The letters after the generation: <b>g</b> = Graviton (AWS's own ARM processor, usually the cheapest), <b>i</b> = Intel, <b>a</b> = AMD, <b>d</b> = with a local disk, <b>n</b> = more network. Each size up doubles everything, including the price.

<b>Attention with t:</b> they collect <b>credits</b> while they are bored and spend them under load. If they are used up, the computer suddenly becomes slow. (Or, with the "unlimited" setting, more expensive.)

```py
credits, base, level = 0, .2, []                                   # may use 20% permanently, above that it costs credits
for hour, want in enumerate([.05] * 6 + [.9] * 6):
    got = want if want <= base or credits > 0 else base
    credits = max(0, credits + (base - got)); level.append(f"{got:.0%}")
print("wanted: 5% for six hours, then 90%"); print("got:   ", " ".join(level))
```

Output:

```text
wanted: 5% for six hours, then 90%
got:    5% 5% 5% 5% 5% 5% 90% 90% 20% 20% 20% 20%
```

---

## What does it cost?

| Model | Price | For | Catch |
| --- | --- | --- | --- |
| <b>On demand</b> | 100% | Trying out, irregular | |
| <b>Savings Plan</b>, Reserved | Considerably less, the longer the more | What always runs | 1 or 3 years, even if you no longer need it |
| <b>Spot</b> | Up to 90% less | Whatever may be interrupted: calculations, builds, tests | Gone within <b>two minutes</b> |
| <b>Dedicated Host</b> | More | Licences per processor, regulations | |

Linux is billed by the second, at least one minute. A <b>stopped</b> instance costs nothing, but its disk and a fixed public address do.

```py
base, extra, hours, od = 4, 10, 730, .10
print("4 servers always, 10 more for 4 hours a day:")
always, burst = base * hours, extra * 4 * 30.4
for name, cost in (("all on demand", (always + burst) * od), ("base with savings plan (-40%)", always * od * .6 + burst * od), ("plus peaks as spot (-70%)", always * od * .6 + burst * od * .3), ("14 servers all the time", 14 * hours * od)):
    print(f"  {name:<32}{cost:>8.0f} a month")
```

Output:

```text
4 servers always, 10 more for 4 hours a day:
  all on demand                        414 a month
  base with savings plan (-40%)        297 a month
  plus peaks as spot (-70%)            212 a month
  14 servers all the time             1022 a month
```

(Prices and discounts are assumptions for the calculation.)

---

## Starting one

What you decide: image (AMI), type, network, disk, <b>security group</b>, role, start script. With the simulator:

```py
import boto3
from moto import mock_aws
with mock_aws():
    ec2 = boto3.client("ec2"); image = ec2.describe_images(Owners=["amazon"])["Images"][0]["ImageId"]
    sg = ec2.create_security_group(GroupName="web", Description="website")["GroupId"]
    ec2.authorize_security_group_ingress(GroupId=sg, IpPermissions=[{"IpProtocol": "tcp", "FromPort": 443, "ToPort": 443, "IpRanges": [{"CidrIp": "0.0.0.0/0"}]}])
    script = "#!/bin/bash\ndnf install -y nginx\nsystemctl enable --now nginx\n"
    r = ec2.run_instances(ImageId=image, InstanceType="t4g.small", MinCount=2, MaxCount=2, SecurityGroupIds=[sg], UserData=script,
                          TagSpecifications=[{"ResourceType": "instance", "Tags": [{"Key": "team", "Value": "shop"}, {"Key": "until", "Value": "2026-12-31"}]}])
    ids = [i["InstanceId"] for i in r["Instances"]]
    show = lambda: [i["State"]["Name"] for x in ec2.describe_instances(InstanceIds=ids)["Reservations"] for i in x["Instances"]]
    print("started:", show()); ec2.stop_instances(InstanceIds=ids[:1]); print("one stopped:", show()); ec2.terminate_instances(InstanceIds=ids); print("terminated:", show())
```

Output:

```text
started: ['running', 'running']
one stopped: ['stopped', 'running']
terminated: ['terminated', 'terminated']
```

- <b>Security group</b> = firewall right at the computer. Everything in is forbidden, everything out allowed. It is <b>stateful</b>: answers may always go back. It can also refer to another group: "the database only accepts the group <i>web</i>".
- <b>User data</b> = script on the first start.
- Also switch on the safe version of the metadata service, <b>IMDSv2</b>, in the metadata options. The instance fetches its role from the address 169.254.169.254. The old version could be read by means of SSRF: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them).
- <b>Stop</b> = computer off, disk stays, the public address usually changes. <b>Terminate</b> = gone, by default together with the system disk.

### Logging in

Earlier: open port 22 and SSH with a key pair. Better today: <b>Session Manager</b>. No open port, no key, and every session is recorded. The instance only needs the agent and a role.

---

## From one to many

![Auto Scaling group across two zones](cs-ec2-autoscaling.svg)

- <b>Launch template:</b> the recipe (image, type, script).
- <b>Auto Scaling group:</b> "at least 2, at most 10, spread over these zones". A dead one is replaced automatically. This is worth it <b>even with a fixed number</b>.
- <b>Rule:</b> "keep the processors at about 50%" (target tracking). Or by a timetable, or predictive.

```py
import math
def target_tracking(now, cpu, goal=50, low=2, high=10): return max(low, min(high, math.ceil(now * cpu / goal)))
n = 2
for cpu in (30, 55, 90, 80, 60, 40, 20, 15): new = target_tracking(n, cpu); print(f"{n} servers at {cpu}% -> {new}"); n = new
```

Output:

```text
2 servers at 30% -> 2
2 servers at 55% -> 3
3 servers at 90% -> 6
6 servers at 80% -> 10
10 servers at 60% -> 10
10 servers at 40% -> 8
8 servers at 20% -> 4
4 servers at 15% -> 2
```

This only works if the servers are <b>interchangeable</b>: no uploaded files on the local disk, no sessions in memory. [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful)

---

## More that is worth knowing

- <b>Elastic IP:</b> fixed address. Every public IPv4 address costs money, whether used or not (about half a cent an hour).
- <b>Placement group:</b> <i>cluster</i> = close together for speed, <i>spread</i> = as far apart as possible for safety.
- <b>Instance store:</b> local disk, very fast, <b>empty after stopping</b>.
- <b>Hibernate:</b> save memory to disk, continue later.

---

## Common mistakes

- <b>Port 22 or 3306 open for 0.0.0.0/0.</b>
- <b>Keys on the server instead of a role.</b>
- <b>Setting up by hand</b> and never being able to repeat it.
- <b>One large one instead of two small ones.</b>
- <b>t-types under permanent load.</b>
- <b>Choosing ARM (g) and copying an Intel program onto it.</b> <code>exec format error</code>.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between stopping and terminating?

Stopping switches off the instance and keeps the EBS disks. Terminating deletes the instance and, by default, its system disk.
</toggle>

<toggle>
When do you use spot instances?

For interruptible work: batch jobs, builds, stateless workers. Not for a single database.
</toggle>

<toggle>
What is the difference between a security group and a network ACL?

The security group acts at the instance, is stateful and only knows "allow". The ACL acts at the subnet, is stateless and also knows "deny".
</toggle>

<toggle>
How does an instance get credentials?

From the metadata service, which gives out temporary credentials of the attached role. IMDSv2 requires a token for this.
</toggle>

<toggle>
What does an Auto Scaling group do if an instance fails?

It removes it and starts a new one from the launch template, in a healthy zone if necessary.
</toggle>

<toggle>
What are burstable instances?

Types with a low base performance that collect credits and can use more for a short time.
</toggle>

---

## Interview cheatsheet

- Family, generation, processor, size.
- On demand, committed, spot.
- Role instead of key. IMDSv2.
- Stop = disk stays. Terminate = gone.
- At least two, in two zones.

## Where this leads

- [EBS and AMI: Disks and Machine Images](/wiki/computer-science/ebs-and-ami-disks-and-machine-images): disks and images
- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): the network around it
- [Deploy on Plain EC2](/wiki/computer-science/deploy-on-plain-ec2): putting a real application on it
- [Load balancer](/wiki/system-design/load-balancer): who distributes the requests?

Sources: [AWS, VPC pricing](https://aws.amazon.com/vpc/pricing/). The start example ran against the simulator moto, not against AWS.
