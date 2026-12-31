---
title: "AWS: Regions, Zones and the Big Picture"
slug: "aws-regions-zones-and-the-big-picture"
section: "Cloud & DevOps"
group: "AWS"
order: 6005
icon: "🌍"
cover: "https://images.unsplash.com/photo-1660765824953-b54998af5a8b"
coverPosition: "50%"
---

<callout icon="🌍" color="orange_bg">
<b>AWS is a huge toolbox of rented computers and services, spread over the whole world. The first decision is always: where?</b>

- <b>Region</b> = a part of the world, separate from the others. <b>Availability Zone</b> = separate data centres within it
- One zone can fail. So everything important belongs in <b>at least two</b>
- Before you click anything: secure the root user, set a budget alarm
</callout>


<table-of-contents />

---

## In plain words

A supermarket chain.

- A <b>region</b> is a country in which it has shops. Each country works on its own. If there is a strike in France, you can go on shopping in Japan. The goods are not automatically the same, and neither are the prices.
- An <b>Availability Zone</b> is a shop in the same city, but in a different district, with its own power and its own water. If one shop burns down, the others are open, only a few minutes away.
- <b>Edge locations</b> are vending machines on every corner. Only the popular things are in them, but they are close to you.

If your business is a snack bar and you buy in only <b>one</b> shop, you close when the shop closes. If you buy in two, the guests notice nothing.

Where the comparison stops: goods do not move from one country to another by themselves. With AWS neither. Your data <b>stay in the region</b> you chose, unless you copy them. This is important for data protection.

---

## The map

![Region, zones, edge](cs-aws-regions.svg)

As of December 2026 AWS names 39 regions with 124 Availability Zones, and more than 750 points of presence for CloudFront. (An old text says 19 and 57. That was the state of 2018.)

| | What | For |
| --- | --- | --- |
| <b>Region</b> | <code>eu-central-1</code> (Frankfurt), <code>ap-south-1</code> (Mumbai), <code>us-east-1</code> (Virginia) | Where data lie, price, distance |
| <b>Availability Zone</b> | <code>eu-central-1a</code>, <code>-1b</code>, <code>-1c</code>. Every region has at least three | Surviving failures |
| <b>Edge location</b> | Hundreds of cities | CDN, DNS: [CloudFront](/wiki/computer-science/cloudfront) |
| <b>Regional edge cache</b> | Larger store in between | Less frequent content |
| <b>Local Zone</b>, <b>Wavelength</b> | Small offshoots in further cities, or at the mobile phone provider | A few milliseconds of latency |
| <b>Outposts</b> | AWS hardware in <b>your</b> building | Laws, machines on site |

Zones in the same region are connected so quickly (about a millisecond) that a database can write in two of them <b>at the same time</b>. Between regions that is too slow. There copies always lag a little behind.

A small stumbling block: the letters are shuffled. Your <code>1a</code> can be a different building from the <code>1a</code> of another customer. The fixed names are called <code>euc1-az1</code>.

### Which region?

1. <b>Law:</b> where may the data lie?
2. <b>Distance</b> to your users
3. <b>Is the service there?</b> New things often come to Virginia first
4. <b>Price:</b> differs by some ten per cent

Choose <b>one</b> and stay with it. "Where is my server?" is usually answered by: in another region, look at the top right.

---

## Why two zones?

```py
year = 365 * 24
for name, a in (("one zone, 99.5%", .995), ("two zones, one is enough", 1 - .005 ** 2), ("three zones, one is enough", 1 - .005 ** 3)):
    print(f"{name:<28} {a:.5%} available, about {(1 - a) * year * 60:8.1f} minutes of downtime a year")
```

Output:

```text
one zone, 99.5%              99.50000% available, about   2628.0 minutes of downtime a year
two zones, one is enough     99.99750% available, about     13.1 minutes of downtime a year
three zones, one is enough   99.99999% available, about      0.1 minutes of downtime a year
```

The calculation assumes that zones fail <b>independently</b> of each other. That is what they are built for. But a mistake in your own program hits all of them at once. More on this: [High Availability](/wiki/system-design/high-availability).

---

## Four ways in

| | For |
| --- | --- |
| <b>Console</b> | Website. Look around, learn |
| <b>CLI</b> | <code>aws s3 ls</code>. Quick, repeatable |
| <b>SDK</b> | From your program (<code>boto3</code> in Python) |
| <b>Infrastructure as Code</b> | Describe in files. For everything that is to last: [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code) |

All four talk to the same API. Here is one conversation with it. So that nobody needs an account and nothing costs money, a <b>simulator</b> answers (<code>moto</code>), not the real AWS:

```py
import boto3
from moto import mock_aws                                      # pretends to be AWS, everything stays on this computer
with mock_aws():
    ec2 = boto3.client("ec2", region_name="eu-central-1")
    print("zones:", [z["ZoneName"] for z in ec2.describe_availability_zones()["AvailabilityZones"]])
    print("who am I:", boto3.client("sts").get_caller_identity()["Arn"].split(":")[-1])
    ec2.create_vpc(CidrBlock="10.0.0.0/16")
    count = lambda region: len(boto3.client("ec2", region_name=region).describe_vpcs(Filters=[{"Name": "cidr", "Values": ["10.0.0.0/16"]}])["Vpcs"])
    print("my network in Frankfurt:", count("eu-central-1"), "| in Mumbai:", count("ap-south-1"))
```

Output:

```text
zones: ['eu-central-1a', 'eu-central-1b', 'eu-central-1c']
who am I: user/moto
my network in Frankfurt: 1 | in Mumbai: 0
```

The last line shows it: regions know nothing about each other.

---

## The first hour in a new account

1. <b>Secure the root user:</b> long password, second factor (it is required anyway). Then never log in with it again: [IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what).
2. <b>Set a budget alarm.</b> For example at 10 euros.
3. Create your own access with IAM Identity Center.
4. Choose a region.
5. Only then play.

### Is it free?

Since July 2025 it works like this for new customers: 100 dollars of credit on signing up, and up to another 100 for trying out certain services. With the <b>free plan</b> you pay nothing. It ends after six months or when the credit is used up. In addition there are more than 30 services with a permanently free small amount.

Many instructions still describe the old system ("12 months, 750 hours of t2.micro"). It only applies to accounts from before that date.

<b>What really makes the bill explode:</b> a forgotten NAT gateway, a large database "just for trying out", old disks, outgoing data, and keys that have ended up on GitHub.

---

## Who else is there?

| | AWS | Azure | Google Cloud |
| --- | --- | --- | --- |
| Virtual machine | EC2 | Virtual Machines | Compute Engine |
| Object storage | S3 | Blob Storage | Cloud Storage |
| Function | Lambda | Functions | Cloud Run functions |
| Kubernetes | EKS | AKS | GKE |
| Data warehouse | Redshift | Fabric, Synapse | BigQuery |
| Rights | IAM | Entra ID, RBAC | IAM |

The ideas are the same everywhere, only the names change. Whoever has understood one learns the second in weeks.

---

## Common mistakes

- <b>Everything in one zone.</b>
- <b>Using the root user every day.</b>
- <b>Several regions "to be on the safe side".</b> This doubles effort and costs. First do two zones properly.
- <b>Creating by clicking, and nobody knows afterwards how.</b>
- <b>Not deleting after practising.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a region and an Availability Zone?

A region is a geographically separate area. Availability Zones are physically separate groups of data centres within a region, connected by fast lines.
</toggle>

<toggle>
What are edge locations for?

They deliver cached content and DNS answers close to the users.
</toggle>

<toggle>
How do you choose a region?

By legal requirements, distance to users, availability of the services and price.
</toggle>

<toggle>
How do you design for the failure of a zone?

Spread instances over at least two zones behind a load balancer, use a database with a standby in another zone, and keep no state on single servers.
</toggle>

<toggle>
What is the root user?

The identity with which the account was created. It may do everything. It should be secured with a second factor and used only for the few tasks that require it.
</toggle>

---

## Interview cheatsheet

- Region > zone > data centre.
- At least two zones.
- Data stay in the region.
- Everything is an API.
- Root: lock it away. Budget: day one.

## Where this leads

- [The Map of AWS Services](/wiki/computer-science/the-map-of-aws-services): which tool for what?
- [IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what): who may do what?
- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): the network in it
- [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery): when one region is not enough

Sources: [AWS, global infrastructure](https://aws.amazon.com/about-aws/global-infrastructure/), [AWS, Free Tier](https://aws.amazon.com/free/). The API example ran against the simulator moto, not against AWS.
