---
title: "VPC: Your Private Network"
slug: "vpc-your-private-network"
section: "Cloud & DevOps"
group: "AWS"
order: 6010
icon: "🏰"
cover: "https://images.unsplash.com/photo-1780497466205-94ae4128f8fc"
coverPosition: "50%"
---

<callout icon="🏰" color="green_bg">
<b>A VPC is your own fenced-off network in the AWS cloud. You decide which addresses it has, who gets in, and what never sees the internet.</b>

- <b>Public or private</b> is not a property of the computer. It depends on one line in the <b>route table</b>
- Load balancer in the public part, application and database in the <b>private</b> part
- <b>Security group</b> = doorman at the flat. <b>Network ACL</b> = barrier at the street
</callout>


<table-of-contents />

---

## In plain words

Think of a walled estate.

- The <b>wall</b> around everything is the <b>VPC</b>. (Virtual Private Cloud.)
- Inside there are <b>streets</b>, the <b>subnets</b>. Each one lies in exactly one district (Availability Zone).
- The <b>main gate</b> is the <b>internet gateway</b>. Only streets with a signpost to the gate can be reached from outside.
- The <b>porter</b> who posts letters for the residents of the inner streets, but lets no strangers in, is the <b>NAT gateway</b>.
- The <b>signposts</b> at each crossroads are the <b>route tables</b>.
- The <b>barrier</b> at the beginning of a street is the <b>network ACL</b>, the <b>doorman</b> at each house the <b>security group</b>.

Where the comparison stops: on a real estate you could climb over the wall. Here, without a signpost there is simply no way. A database without a route to the internet can not be reached from there, even if somebody knows its address.

---

## What it looks like

![The usual layout: three layers, two zones](cs-vpc-overview.svg)

| Part | Task |
| --- | --- |
| <b>VPC</b> | The address range, for example <code>10.0.0.0/16</code>. Belongs to one region |
| <b>Subnet</b> | A slice of it. Belongs to one zone |
| <b>Route table</b> | Which target is reached by which way? |
| <b>Internet gateway</b> | Connection to the internet, in both directions |
| <b>NAT gateway</b> | From inside to outside, yes. From outside to inside, no |
| <b>Security group</b> | Firewall at the computer |
| <b>Network ACL</b> | Firewall at the subnet |

Every account has a ready-made <b>default VPC</b> in each region, in which everything is public. Good for trying things out. For anything serious, build your own.

---

## Cutting the cake: the subnets

How the notation <code>/16</code> works is explained in [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing). Python can do the sums:

```py
import ipaddress as ip
vpc = ip.ip_network("10.0.0.0/16"); print(vpc, "=", f"{vpc.num_addresses:,} addresses")
slices = vpc.subnets(new_prefix=20)
for use in ("public  ", "app     ", "database"):
    for zone in "ab": n = next(slices); print(f"  {use} zone {zone}: {str(n):<15} {n.num_addresses - 5:,} usable")
print("left for later:", len(list(slices)), "more slices of the same size")
a, b = ip.ip_network("10.0.0.0/16"), ip.ip_network("10.0.128.0/17"); print("office uses", b, "-> overlap:", a.overlaps(b))
```

Output:

```text
10.0.0.0/16 = 65,536 addresses
  public   zone a: 10.0.0.0/20     4,091 usable
  public   zone b: 10.0.16.0/20    4,091 usable
  app      zone a: 10.0.32.0/20    4,091 usable
  app      zone b: 10.0.48.0/20    4,091 usable
  database zone a: 10.0.64.0/20    4,091 usable
  database zone b: 10.0.80.0/20    4,091 usable
left for later: 10 more slices of the same size
office uses 10.0.128.0/17 -> overlap: True
```

- AWS keeps <b>five</b> addresses in every subnet for itself. That is why 5 are subtracted.
- <b>Take a big range.</b> A VPC can be between /16 and /28. Changing it later is awkward.
- <b>Do not overlap</b> with the office or other VPCs. Otherwise you can never connect them, because an address would exist twice.

---

## What makes a subnet public?

Only this one line: <code>0.0.0.0/0 → internet gateway</code>. ("Everything I do not know otherwise goes to the gate.") The most exact entry always wins:

```py
import ipaddress as ip
tables = {"public": {"10.0.0.0/16": "local", "0.0.0.0/0": "internet gateway"},
          "app": {"10.0.0.0/16": "local", "10.9.0.0/16": "peering", "0.0.0.0/0": "NAT gateway"},
          "database": {"10.0.0.0/16": "local"}}
def route(table, target):
    hits = [ip.ip_network(n) for n in tables[table] if ip.ip_address(target) in ip.ip_network(n)]
    return tables[table][str(max(hits, key=lambda n: n.prefixlen))] if hits else "no way"
for t in tables: print(f"{t:<9}", {x: route(t, x) for x in ("10.0.33.7", "10.9.1.1", "93.184.216.34")})
```

Output:

```text
public    {'10.0.33.7': 'local', '10.9.1.1': 'internet gateway', '93.184.216.34': 'internet gateway'}
app       {'10.0.33.7': 'local', '10.9.1.1': 'peering', '93.184.216.34': 'NAT gateway'}
database  {'10.0.33.7': 'local', '10.9.1.1': 'no way', '93.184.216.34': 'no way'}
```

To be reachable from the internet, a computer needs <b>all</b> of these: a route to the internet gateway, a public address, and a security group that allows it. If one is missing, nobody gets in.

### Building it

```py
import boto3
from moto import mock_aws
with mock_aws():
    ec2 = boto3.client("ec2"); vpc = ec2.create_vpc(CidrBlock="10.0.0.0/16")["Vpc"]["VpcId"]
    sub = lambda cidr, z: ec2.create_subnet(VpcId=vpc, CidrBlock=cidr, AvailabilityZone="eu-central-1" + z)["Subnet"]["SubnetId"]
    public, private = sub("10.0.0.0/20", "a"), sub("10.0.32.0/20", "a")
    gate = ec2.create_internet_gateway()["InternetGateway"]["InternetGatewayId"]; ec2.attach_internet_gateway(InternetGatewayId=gate, VpcId=vpc)
    table = ec2.create_route_table(VpcId=vpc)["RouteTable"]["RouteTableId"]
    ec2.create_route(RouteTableId=table, DestinationCidrBlock="0.0.0.0/0", GatewayId=gate)       # this line makes it public
    ec2.associate_route_table(RouteTableId=table, SubnetId=public)
    for name, s in (("public", public), ("private", private)):
        found = ec2.describe_route_tables(Filters=[{"Name": "association.subnet-id", "Values": [s]}])["RouteTables"]
        routes = found[0]["Routes"] if found else ec2.describe_route_tables(Filters=[{"Name": "vpc-id", "Values": [vpc]}, {"Name": "association.main", "Values": ["true"]}])["RouteTables"][0]["Routes"]
        print(f"{name:<8}", [r["DestinationCidrBlock"] + " -> " + r["GatewayId"].split("-")[0] for r in routes])
```

Output:

```text
public   ['10.0.0.0/16 -> local', '0.0.0.0/0 -> igw']
private  ['10.0.0.0/16 -> local']
```

In practice nobody types this. You describe it once in a file: [Terraform](/wiki/computer-science/terraform).

---

## Security group or network ACL?

| | Security group | Network ACL |
| --- | --- | --- |
| Applies to | The computer (its network card) | The whole subnet |
| Memory | <b>Stateful:</b> answers may always go back | <b>Stateless:</b> the way back needs its own rule |
| Rules | Only "allow" | "Allow" and "deny" |
| Order | All are looked at | By number, the first match counts |
| Can refer to | Addresses and other <b>groups</b> | Only addresses |
| Default | Nothing in, everything out | The ready-made one: everything both ways |

The most common trap with the ACL is the forgotten way back:

```py
rules_in = [(100, "allow", 443, 443)]
def acl(rules, port): return next((a for n, a, lo, hi in sorted(rules) if lo <= port <= hi), "deny")
visitor_port = 51344                                                # the visitor's browser listens on a random high port
for name, out in (("only port 443 out", [(100, "allow", 443, 443)]), ("high ports out too", [(100, "allow", 443, 443), (110, "allow", 1024, 65535)])):
    print(f"{name:<20} question in: {acl(rules_in, 443)}, answer out: {acl(out, visitor_port)}")
```

Output:

```text
only port 443 out    question in: allow, answer out: deny
high ports out too   question in: allow, answer out: allow
```

Rule of thumb: <b>do everything with security groups</b>, and refer to groups instead of addresses:

- <i>load-balancer</i>: 443 from everywhere
- <i>app</i>: 8080 only from <i>load-balancer</i>
- <i>database</i>: 5432 only from <i>app</i>

If the application grows from 2 to 20 servers, no rule needs changing. The ACL remains as an emergency brake, for example for blocking an address range.

---

## Out, but not in: NAT

The application in the private subnet wants to download updates or call a payment service. The <b>NAT gateway</b> sends the request on under its own address and gives the answer back. What NAT does in detail: [Proxies, NAT and Firewalls](/wiki/computer-science/proxies-nat-and-firewalls).

It is also a well-known <b>cost trap</b>: it costs by the hour <b>and</b> per gigabyte.

```py
hour, gb = .045, .045                                               # US East, December 2026
def month(gateways, traffic): return gateways * 730 * hour + traffic * gb
print(f"one gateway, 100 GB: ${month(1, 100):.0f} a month"); print(f"two gateways, 10 TB: ${month(2, 10_000):.0f} a month"); print(f"  of which 8 TB only went to S3: ${8000 * gb:.0f}, with a gateway endpoint $0")
```

Output:

```text
one gateway, 100 GB: $37 a month
two gateways, 10 TB: $516 a month
  of which 8 TB only went to S3: $360, with a gateway endpoint $0
```

- <b>Gateway endpoint:</b> a free direct way to <b>S3</b> and <b>DynamoDB</b>, without NAT. Always set it up.
- <b>Interface endpoint</b> (PrivateLink): a private door to almost all other services. Costs by the hour.
- Classic NAT gateways live in <b>one</b> zone, so you need one per zone. Since November 2025 there is also a <b>regional</b> one, which spreads itself over the zones.

---

## Connecting to other networks

| Way | What | When |
| --- | --- | --- |
| <b>VPC peering</b> | Direct line between two VPCs, also of other accounts and regions | A few networks |
| <b>Transit Gateway</b> | Central hub for many | From about five networks |
| <b>VPN</b> | Encrypted tunnel through the internet | Office to AWS, quick and cheap |
| <b>Direct Connect</b> | Your own line to AWS | Large amounts, steady speed. Takes weeks, and is not encrypted by default |

![Peering is not passed on](cs-vpc-peering.svg)

<b>Peering is not transitive.</b> If A knows B and B knows C, then A still does not know C:

```py
def lines(n): return n * (n - 1) // 2
print("everybody with everybody:", {f"{n} networks": f"{lines(n)} peerings" for n in (3, 5, 10, 30)}); print("with a hub:", {f"{n} networks": f"{n} connections" for n in (3, 5, 10, 30)})
```

Output:

```text
everybody with everybody: {'3 networks': '3 peerings', '5 networks': '10 peerings', '10 networks': '45 peerings', '30 networks': '435 peerings'}
with a hub: {'3 networks': '3 connections', '5 networks': '5 connections', '10 networks': '10 connections', '30 networks': '30 connections'}
```

<b>VPC and VPN</b> sound alike, but they are different things. The VPC is the network. The VPN is a <b>tunnel</b> that can lead into it.

### And how do I get in?

In the past: through a <b>bastion host</b>, one specially secured computer in the public subnet from which you jump on to the private ones by SSH. Today usually without it: <b>Session Manager</b> or <b>EC2 Instance Connect Endpoint</b> need neither an open port nor a public address.

---

## Looking for mistakes

"I can not get through." Go through it from the outside in:

1. Does the <b>route table</b> have a route there, and the other side one back?
2. Does the <b>security group</b> let it in? (And does the source match?)
3. Does the <b>ACL</b> let it in <b>and out</b>?
4. Is the program really listening on this port, and on 0.0.0.0 instead of only 127.0.0.1?
5. Does the <b>name</b> resolve to the right address?

Timeout = usually 1 to 3 (the packet is swallowed). "Connection refused" = usually 4 (someone answered, but nobody is listening). <b>VPC Flow Logs</b> show which connections were accepted and rejected. The <b>Reachability Analyzer</b> checks the way without sending a packet.

---

## Common mistakes

- <b>Database in the public subnet.</b> "Just for a moment, for testing."
- <b>Everything in one zone.</b> Then the second server helps nobody.
- <b>Address range too small</b>, or the same as in the office.
- <b>S3 traffic through the NAT gateway.</b>
- <b>Security group with 0.0.0.0/0 for everything</b>, because it did not work otherwise.
- <b>Forgetting NAT gateways from a test.</b> They cost more than $30 a month, doing nothing.

---

## Deep dive (interview Q&A)

<toggle>
What makes a subnet public?

A route in its route table to an internet gateway. The computer additionally needs a public address.
</toggle>

<toggle>
What is the difference between an internet gateway and a NAT gateway?

The internet gateway allows connections in both directions. The NAT gateway only allows those that begin inside.
</toggle>

<toggle>
What is the difference between a security group and a NACL?

The security group works at the network card, is stateful and only allows. The NACL works at the subnet, is stateless, has an order and can also deny.
</toggle>

<toggle>
What does "not transitive" mean for VPC peering?

A peering only applies to the two partners. Traffic can not pass through one VPC to a third one.
</toggle>

<toggle>
How do private servers reach S3 without the internet?

Through a gateway endpoint: an entry in the route table that leads directly to S3.
</toggle>

<toggle>
What is a bastion host for?

As the only, specially secured entrance to private computers. Session Manager has mostly replaced it.
</toggle>

<toggle>
VPN or Direct Connect?

VPN goes encrypted through the internet, is set up quickly and varies in speed. Direct Connect is a separate line with steady speed, takes longer and costs more.
</toggle>

---

## Interview cheatsheet

- VPC = region, subnet = zone.
- Public = route to the internet gateway.
- Group stateful, ACL stateless.
- NAT: out yes, in no.
- Endpoints for S3 are free.
- Peering is not transitive.

## Where this leads

- [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing): addresses, masks, routes
- [EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers): the computers in it
- [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases): the database in the private part
- [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery): several networks around the world

Sources: [AWS, VPC pricing](https://aws.amazon.com/vpc/pricing/), [regional NAT gateways](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html). The build example ran against the simulator moto, not against AWS.
