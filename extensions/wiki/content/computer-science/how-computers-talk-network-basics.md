---
title: "How Computers Talk: Network Basics"
slug: "how-computers-talk-network-basics"
section: "Networks & Security"
group: "Network Basics"
order: 3001
icon: "📡"
cover: "https://images.unsplash.com/photo-1796580802477-7ae800e64ce8"
coverPosition: "50%"
---

<callout icon="📡" color="blue_bg">
<b>A network is a set of machines that can send each other messages. The internet is thousands of such networks joined together.</b>

- Data is cut into small <b>packets</b>. Each one carries the address it is going to
- A <b>switch</b> connects machines in one place. A <b>router</b> connects whole networks
- An <b>IP address</b> finds the machine, a <b>port</b> finds the program on it
</callout>


<table-of-contents />

---

## In plain words

Sending data is a lot like sending post to a large office building.

- The <b>IP address</b> is the street address of the building.
- The <b>port</b> is the room number. Reception is in room 80, the secure office in room 443, the technicians in room 22.
- A <b>packet</b> is an envelope. It has the address of the receiver, the address of the sender and a small amount of content.
- <b>Routers</b> are the sorting offices. Each one looks at the address and passes the envelope to the next office that is closer to the goal.

A long letter does not fit into one envelope, so it is cut into numbered pages, one per envelope. They may travel by different routes and arrive in the wrong order. The receiver puts them back together.

Where the comparison stops: post takes days and is sorted by people. Packets cross the world in a tenth of a second, and a busy router simply throws envelopes away when its desk is full.

---

## The equipment

| Device | Does | Works with |
| --- | --- | --- |
| Network card (NIC) | Connects a machine, by cable or radio. Has a hardware address, the <b>MAC address</b> | Frames |
| Hub | Repeats everything to everybody. Obsolete | Bits |
| Switch | Learns who is on which socket and delivers only there | MAC addresses |
| Access point | A switch without cables: Wi-Fi | MAC addresses |
| Router | Passes packets from one network to another | IP addresses |
| Modem | Translates between your home network and the provider's line | Signals |

The box your provider gave you is usually a modem, a router, a switch, an access point and a firewall in one case.

Cables come in three kinds: <b>twisted pair</b> (the ordinary network cable), <b>coaxial</b> (the TV cable) and <b>fibre</b> (glass and light: far, quick, immune to electrical noise). More on [The Physical Layer: Bits on a Wire](/wiki/computer-science/the-physical-layer-bits-on-a-wire).

---

## How big is it?

| Name | Size | Example |
| --- | --- | --- |
| PAN (personal) | A few metres | Phone and earbuds over Bluetooth, a USB cable |
| LAN (local) | A house, an office | Your Wi-Fi |
| MAN (metropolitan) | A city | Branches of a bank, a city's own fibre |
| WAN (wide) | Countries | A company's worldwide network. The internet is the largest |

<b>Ethernet</b> is the standard for wired LANs, and it is now used over long distances too.

Three words that sound alike:

- <b>Internet:</b> public, for everybody.
- <b>Intranet:</b> private, for one organisation.
- <b>Extranet:</b> private, but opened a little for partners.

---

## Two ways to organise the work

![One centre, or none](cs-client-server-p2p.svg)

| | Client and server | Peer to peer |
| --- | --- | --- |
| Idea | Clients ask, a server answers | Everyone asks and answers |
| Good | Data in one place, easy to secure and back up | Cheap, no centre that can fail |
| Bad | The server costs money and can be overloaded | Hard to control, machines come and go |
| Examples | Websites, email, databases | BitTorrent, blockchains, some video calls |

One machine can play both roles. A web server is a server to your browser and a client to its database.

---

## Shapes: how machines are wired

| Topology | Picture | If one thing breaks |
| --- | --- | --- |
| Point to point | A direct line between two | That line is gone |
| Bus | All on one shared cable | A broken cable stops everyone |
| Star | All connected to one switch | A broken cable affects one machine, a broken switch affects all |
| Ring | Each to the next, round in a circle | One break can stop the ring, unless there are two |
| Mesh | Many direct lines | Traffic takes another way |
| Tree | Stars connected to bigger stars | Everything below the break is cut off |
| Daisy chain | One after the other in a line | Everything behind the break |
| Hybrid | A mix | Depends on the part |

Your home is a star. The internet as a whole is a mesh. That is why it survives cut cables.

A <b>full</b> mesh connects everyone with everyone, and the number of lines explodes:

```py
for n in (4, 10, 100): print(f"{n:>3} machines: {n * (n - 1) // 2:>5} direct lines")
```

Output:

```text
  4 machines:     6 direct lines
 10 machines:    45 direct lines
100 machines:  4950 direct lines
```

### Who may talk when

- <b>Simplex:</b> one direction only. A radio station.
- <b>Half duplex:</b> both directions, one at a time. A walkie-talkie, and Wi-Fi.
- <b>Full duplex:</b> both at once. A phone call, and modern Ethernet cables.

---

## Why cut data into packets?

The old telephone network reserved a whole line for your call, even while you said nothing. That is <b>circuit switching</b>. The internet uses <b>packet switching</b>: everyone's packets share the lines, and a pause costs nobody anything.

- Many conversations fit on one line.
- A lost packet costs one packet, not the whole file.
- If a route breaks, the next packets take another.

The price is uncertainty. Packets can be late, lost, doubled or out of order. Dealing with that is the job of [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp).

```py
size, payload = 5_000_000, 1460            # a 5 MB photo, 1,460 bytes of content per packet
packets = -(-size // payload)
print(packets, "packets, each with 40 bytes of addressing and numbering")
print(f"overhead: {packets * 40 / size:.1%}")
```

Output:

```text
3425 packets, each with 40 bytes of addressing and numbering
overhead: 2.7%
```

---

## Worked example: look at your own network

A program can be both ends of a conversation on one machine:

```py
import socket
server = socket.create_server(("127.0.0.1", 0)); room = server.getsockname()[1]     # 0 means "any free room"
client = socket.create_connection(("127.0.0.1", room)); talk, who = server.accept()
client.sendall(b"hello, anybody there?")
print("server received:", talk.recv(100).decode())
print("the client got a room of its own too:", who[0], "| port above 1024:", who[1] > 1024)
```

Output:

```text
server received: hello, anybody there?
the client got a room of its own too: 127.0.0.1 | port above 1024: True
```

`127.0.0.1` always means "this machine itself". On your own computer, try `ip addr` (Linux) or `ipconfig` (Windows) to see your addresses, `ping example.com` to measure a round trip and `traceroute example.com` to list the routers on the way.

---

## Common mistakes

- <b>Wi-Fi is not the internet.</b> Wi-Fi is the last few metres. You can have perfect Wi-Fi and no internet.
- <b>Mixing up switch and router.</b> A switch works inside one network, a router between networks.
- <b>Bandwidth is not speed.</b> A wide road does not make a car faster: [Latency, Bandwidth and Timeouts](/wiki/computer-science/latency-bandwidth-and-timeouts).

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a hub, a switch and a router?

A hub repeats everything to everyone. A switch delivers inside one network by MAC address. A router delivers between networks by IP address.
</toggle>

<toggle>
Why does the internet use packets and not fixed lines?

Lines are shared, so nobody's silence blocks anyone, and broken routes can be avoided packet by packet.
</toggle>

<toggle>
What do an IP address and a port do?

The IP address identifies the machine on the network, the port the program on that machine.
</toggle>

<toggle>
Client-server or peer to peer for a document store?

Client-server, if you need control, backup and permissions. Peer to peer only if there must not be a centre.
</toggle>

---

## Interview cheatsheet

- IP = building, port = room, packet = envelope, router = sorting office.
- Switch: same network, MAC. Router: between networks, IP.
- Packets can be late, lost, doubled, out of order.
- Star at home, mesh on the internet.

## Where this leads

- [Introduction to Distributed Systems](/wiki/system-design/introduction-to-distributed-systems): what changes when your program runs on many machines joined by such a network
- [Synchronous Communication](/wiki/system-design/synchronous-communication): two services talking over it
- [The OSI and TCP/IP Models](/wiki/computer-science/the-osi-and-tcp-ip-models): how the work is divided into layers

Sources: [RFC 6335 on ports](https://www.rfc-editor.org/rfc/rfc6335.html). The examples were run on one Linux machine.
