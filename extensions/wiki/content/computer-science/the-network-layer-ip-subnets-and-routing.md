---
title: "The Network Layer: IP, Subnets and Routing"
slug: "the-network-layer-ip-subnets-and-routing"
section: "Networks & Security"
group: "Network Basics"
order: 3005
icon: "🧭"
cover: "https://images.unsplash.com/photo-1791861494680-567ff9d956ec"
coverPosition: "50%"
---

<callout icon="🧭" color="green_bg">
<b>The network layer carries a packet from one machine to any other in the world, one hop at a time.</b>

- Every machine has an <b>IP address</b>. Its first part names the network, the rest names the machine
- <b>Routers</b> know only the next step, not the whole way. That is enough
- It is "best effort": packets may be lost, late or doubled, and IP does not tell you
</callout>


<table-of-contents />

---

## In plain words

Bob lives in the same house as Alice. He walks over and hands her the letter. That is one local network, no router needed.

Then Alice moves to another country. Bob drops the letter at his local post office. They do not know her street. They only know "abroad goes to the airport". The airport knows "that country goes on this plane". Only the last office knows the street.

Nobody on the way has the complete map. Each one knows the next step.

Where the comparison stops: the post tries hard to deliver. An overloaded router drops your packet without a word.

---

## IP addresses

An <b>IPv4</b> address is 32 bits, written as four numbers from 0 to 255: `192.168.1.20`. That allows about 4.3 billion addresses, fewer than there are people with phones.

An <b>IPv6</b> address is 128 bits: `2001:db8::8a2e:370:7334`. Two colons mean "zeros here". There are enough for every grain of sand.

```py
import ipaddress
print(int(ipaddress.ip_address("192.168.1.20")), "is the same address as one number")
print(f"{2**32:,} IPv4 addresses")
print(f"{2**128:.1e} IPv6 addresses")
```

Output:

```text
3232235796 is the same address as one number
4,294,967,296 IPv4 addresses
3.4e+38 IPv6 addresses
```

### Addresses with a special meaning

| Range | Use |
| --- | --- |
| `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` | Private. Free to use inside your own network, never routed on the internet |
| `127.0.0.0/8` | This machine itself (`localhost`) |
| `169.254.0.0/16` | "I could not get an address." The cloud providers use one of these for machine information |
| `0.0.0.0` | "Any address" when a server listens |

Private addresses are the reason that millions of homes can all have a `192.168.1.1`. How they reach the internet anyway is explained in [Proxies, NAT and Firewalls](/wiki/computer-science/proxies-nat-and-firewalls).

---

## Network part and machine part: subnets

`192.168.1.20/24` means: the first 24 bits name the <b>network</b>, the remaining 8 bits name the <b>machine</b>. The notation with the slash is called <b>CIDR</b>.

![The slash says where the network part ends](cs-cidr-bits.svg)

- A bigger number after the slash means a smaller network. Each step halves it.
- Machines with the same network part talk directly. Everything else goes to the router.
- The older way to write the same thing is a <b>subnet mask</b>: `/24` is `255.255.255.0`.

### Worked example: divide an office network

You have `10.20.0.0/24` and want four equal parts: staff, guests, printers, servers. Four parts need two more bits, so `/26`.

```py
import ipaddress
office = ipaddress.ip_network("10.20.0.0/24")
for name, net in zip(("staff", "guests", "printers", "servers"), office.subnets(new_prefix=26)):
    hosts = list(net.hosts()); print(f"{name:<9}{str(net):<16} {hosts[0]} to {hosts[-1]}  ({len(hosts)} machines)")
a, b, c = (ipaddress.ip_address(x) for x in ("10.20.0.70", "10.20.0.100", "10.20.0.200"))
guests = ipaddress.ip_network("10.20.0.64/26")
print(a, "and", b, "in the same subnet:", a in guests and b in guests, "|", c in guests)
```

Output:

```text
staff    10.20.0.0/26     10.20.0.1 to 10.20.0.62  (62 machines)
guests   10.20.0.64/26    10.20.0.65 to 10.20.0.126  (62 machines)
printers 10.20.0.128/26   10.20.0.129 to 10.20.0.190  (62 machines)
servers  10.20.0.192/26   10.20.0.193 to 10.20.0.254  (62 machines)
10.20.0.70 and 10.20.0.100 in the same subnet: True | False
```

Each subnet loses two addresses: the first names the network itself, the last one reaches everybody in it (<b>broadcast</b>). Why bother? Guests can be kept away from the servers, and noise in one part does not disturb the others.

<callout icon="📜" color="gray_bg">
<b>What about class A, B and C?</b> Old books divide addresses into fixed classes. That wasted enormous amounts and was replaced by the slash notation in 1993. You only need the words to understand old documents.
</callout>


---

## Routing: one hop at a time

Every machine and router has a <b>routing table</b>: "for this network, hand it to that neighbour". If several entries match, the <b>most specific</b> one (longest prefix) wins. If nothing matches, the <b>default route</b> is used.

```py
import ipaddress
table = [("0.0.0.0/0", "internet provider"), ("10.0.0.0/8", "company line"), ("10.20.0.0/16", "Pune office"), ("10.20.5.0/24", "Pune lab")]
def next_hop(ip):
    fits = [(ipaddress.ip_network(n), via) for n, via in table if ipaddress.ip_address(ip) in ipaddress.ip_network(n)]
    return max(fits, key=lambda f: f[0].prefixlen)
for ip in ("10.20.5.9", "10.20.77.1", "10.99.1.1", "8.8.8.8"):
    net, via = next_hop(ip); print(f"{ip:<12} matches {str(net):<14} -> {via}")
```

Output:

```text
10.20.5.9    matches 10.20.5.0/24   -> Pune lab
10.20.77.1   matches 10.20.0.0/16   -> Pune office
10.99.1.1    matches 10.0.0.0/8     -> company line
8.8.8.8      matches 0.0.0.0/0      -> internet provider
```

![Flow diagram: Your laptop, Home router, Provider in Bangalore, Exchange in Mumbai, Undersea cable, Provider in Frankfurt, Server](diagram:flow-29ec7e8bd12a.svg)

### How do routers know?

- <b>By hand</b> (static routes): fine for a small office.
- <b>Inside one organisation</b> routers tell each other what they can reach and compute shortest paths. OSPF uses Dijkstra's algorithm, the older RIP uses Bellman-Ford: [Shortest Paths and Spanning Trees](/wiki/computer-science/shortest-paths-and-spanning-trees).
- <b>Between organisations</b> there is <b>BGP</b>. Each large network announces "these addresses can be reached through me". Money and contracts matter as much as distance. A wrong announcement has taken big services offline more than once.

### Four ways to address

- <b>Unicast:</b> one receiver. Nearly all traffic.
- <b>Broadcast:</b> everybody on the local network.
- <b>Multicast:</b> everybody who signed up.
- <b>Anycast:</b> many machines share one address, and the nearest one answers. Large DNS services and CDNs work this way.

---

## Inside the packet

The IPv4 header has 20 bytes. The fields worth knowing:

| Field | Why it exists |
| --- | --- |
| Source, destination | Where from, where to |
| TTL (time to live) | A counter. Each router subtracts one. At zero the packet is dropped, so nothing circles for ever |
| Protocol | What is inside: 6 for TCP, 17 for UDP |
| Checksum | Notices damage to the header |
| Total length, fragment fields | For packets that are too large |

`traceroute` uses the TTL cleverly. It sends a packet with TTL 1, and the first router complains. Then TTL 2, and the second one complains. The complaints reveal the route.

### Too large: MTU and fragments

Every line has a largest packet size, the <b>MTU</b>. For Ethernet it is 1,500 bytes. Older practice was to cut packets on the way and join them at the end. That is slow, and losing one piece loses all. Today the sender finds out the right size and sends smaller packets. In IPv6 routers never cut.

If small requests work and large ones hang, suspect an MTU problem, often inside a VPN.

### Tunnels and VPNs

A <b>tunnel</b> puts a whole packet inside another packet. The outer address leads to the other end of the tunnel, where the inner one is unpacked. With encryption added, this is a <b>VPN</b>: a private line drawn through a public network.

---

## Common mistakes

- <b>Thinking IP guarantees delivery.</b> It does not. That is TCP's job.
- <b>Overlapping address ranges.</b> Two offices that both use `192.168.1.0/24` cannot be joined easily. Plan before you build.
- <b>Making subnets too small.</b> Growing one later is painful.
- <b>Treating an IP address as a person.</b> Many people share one, and it changes.

---

## Deep dive (interview Q&A)

<toggle>
What does 10.0.0.0/16 mean?

The first 16 bits are fixed, the other 16 are free: 65,536 addresses, from 10.0.0.0 to 10.0.255.255.
</toggle>

<toggle>
How does a machine decide whether to use the router?

It compares the network part of the target with its own. Same: deliver directly. Different: hand it to the default gateway.
</toggle>

<toggle>
What is the difference between a MAC address and an IP address?

The MAC address names a network card and counts only on the local network. The IP address says where the machine is in the big network and can change when it moves.
</toggle>

<toggle>
How do you find the MAC address for a local IP address?

With ARP: "who has 192.168.1.5?" shouted to everybody, and the owner answers.
</toggle>

<toggle>
Why has IPv6 not replaced IPv4 completely?

Address translation keeps IPv4 alive, and both have to run side by side for a long time. A good part of the traffic already uses IPv6.
</toggle>

---

## Interview cheatsheet

- IP: address and route, best effort, no guarantees.
- /24 = 256 addresses, /16 = 65,536. One more bit halves it.
- Most specific route wins, default route for the rest.
- TTL stops endless loops.
- Private: 10/8, 172.16/12, 192.168/16.

## Where this leads

- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): you will plan exactly such subnets in the cloud
- [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery): sending users to another place when one region fails
- [Latency](/wiki/system-design/latency): distance and hops add up

Sources: [RFC 1918 private addresses](https://www.rfc-editor.org/rfc/rfc1918.html), [RFC 4632 CIDR](https://www.rfc-editor.org/rfc/rfc4632.html). The calculations were run in Python.
