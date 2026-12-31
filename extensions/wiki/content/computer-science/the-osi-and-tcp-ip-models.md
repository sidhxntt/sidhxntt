---
title: "The OSI and TCP/IP Models"
slug: "the-osi-and-tcp-ip-models"
section: "Networks & Security"
group: "Network Basics"
order: 3002
icon: "🧅"
cover: "https://images.unsplash.com/photo-1698579302455-9494af230db2"
coverPosition: "50%"
---

<callout icon="🧅" color="purple_bg">
<b>Networks are built in layers. Each layer does one job, uses the one below and knows nothing about the others.</b>

- The <b>OSI model</b> has seven layers and is used for talking and teaching. The <b>TCP/IP model</b> has four and is what the internet runs on
- On the way out each layer wraps the data in its own envelope. On the way in each one unwraps it
- When something breaks, check from the bottom up: cable, address, port, application
</callout>


<table-of-contents />

---

## In plain words

You write a letter to a friend abroad.

You think about the <b>content</b>. A translator puts it into her language. A secretary puts it into an envelope and writes the address. The post office decides the route. A driver carries it. The road carries the van.

Each of them does one thing and trusts the next. The driver has not read the letter. You do not know which road was used. And if the post switches from vans to trains, your letter does not change at all.

That last point is the real reason for layers: <b>one part can be replaced without touching the rest</b>. Wi-Fi came along, and nobody had to rewrite web browsers.

Where the comparison stops: real life has clear borders. In networks some technologies sit across two layers, and people argue about them for hours.

---

## The seven layers

| No. | Layer | Its question | Unit | Examples |
| --- | --- | --- | --- | --- |
| 7 | Application | What do we want to say? | Data | HTTP, DNS, SMTP |
| 6 | Presentation | In which form: text, compression, encryption? | Data | UTF-8, JPEG, TLS (roughly) |
| 5 | Session | Who starts, pauses and ends the conversation? | Data | Login sessions, NetBIOS |
| 4 | Transport | To which program, and must it all arrive? | Segment, datagram | TCP, UDP, port numbers |
| 3 | Network | To which machine, and by which route? | Packet | IP, ICMP, routers |
| 2 | Data link | To which neighbour on this cable or radio? | Frame | Ethernet, Wi-Fi, MAC addresses, switches |
| 1 | Physical | How does a 1 look on the wire? | Bits | Cables, fibre, radio, hubs |

To remember them from bottom to top: <i>Please Do Not Throw Sausage Pizza Away</i>.

One frequent mix-up: a <b>switch</b> belongs to layer 2, because it reads MAC addresses. The old <b>hub</b> belongs to layer 1, because it only repeats electricity.

---

## The model that is really used: TCP/IP

![Seven layers for talking, four for working](cs-osi-tcpip.svg)

The internet was built with four layers, and the seven-layer model came as a plan on paper. The upper three OSI layers are simply "the application" in practice. A web browser takes care of formats, encryption and sessions itself.

People still use the OSI <b>numbers</b> all the time. "A layer 4 load balancer" looks only at addresses and ports. "A layer 7 load balancer" reads the HTTP request.

---

## Envelopes in envelopes

Each layer puts its own label in front of what it gets from above. This is <b>encapsulation</b>.

![A web request, wrapped layer by layer](cs-encapsulation.svg)

At every router the outer envelope (layer 2) is thrown away and replaced, because it only names the next neighbour. The IP packet inside stays almost unchanged from start to end.

### Worked example: open the envelopes yourself

Here is one real Ethernet frame with a small DNS question inside, written as bytes. The program opens it layer by layer.

```py
import struct, socket
def checksum(b):
    s = sum(struct.unpack(f"!{len(b)//2}H", b)); s = (s >> 16) + (s & 0xFFFF); return ~(s + (s >> 16)) & 0xFFFF

# build it from the inside out
question = b"\x12\x34\x01\x00\x00\x01\x00\x00\x00\x00\x00\x00\x07example\x03com\x00\x00\x01\x00\x01"
udp = struct.pack("!HHHH", 51000, 53, 8 + len(question), 0) + question
ip = struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(udp), 1, 0, 64, 17, 0, socket.inet_aton("192.168.1.20"), socket.inet_aton("1.1.1.1"))
ip = ip[:10] + struct.pack("!H", checksum(ip)) + ip[12:] + udp
frame = bytes.fromhex("a4b1c2d3e4f5" "0a1b2c3d4e5f" "0800") + ip

# open it from the outside in
print("layer 2: to", frame[:6].hex(":"), "from", frame[6:12].hex(":"), "content type", frame[12:14].hex())
p = frame[14:]; print("layer 3: from", socket.inet_ntoa(p[12:16]), "to", socket.inet_ntoa(p[16:20]), "hops left", p[8], "content", {6: "TCP", 17: "UDP"}[p[9]])
u = p[20:]; sport, dport, length, _ = struct.unpack("!HHHH", u[:8]); print("layer 4: from port", sport, "to port", dport)
q, i, name = u[8:], 12, []
while q[i]: name.append(q[i + 1:i + 1 + q[i]].decode()); i += q[i] + 1
print("layer 7: a DNS question about", ".".join(name))
print("sizes:", len(q), "->", len(u), "->", len(p), "->", len(frame), "bytes")
```

Output:

```text
layer 2: to a4:b1:c2:d3:e4:f5 from 0a:1b:2c:3d:4e:5f content type 0800
layer 3: from 192.168.1.20 to 1.1.1.1 hops left 64 content UDP
layer 4: from port 51000 to port 53
layer 7: a DNS question about example.com
sizes: 29 -> 37 -> 57 -> 71 bytes
```

---

## Using the layers to find a fault

Start at the bottom. There is no point in debugging your web server if the cable is out.

| Layer | Ask | Try |
| --- | --- | --- |
| 1 | Is it plugged in, is the light on? | Look |
| 2 | Do I reach my own router? | `ip neigh`, Wi-Fi status |
| 3 | Do I have an address, can I reach the other machine? | `ip addr`, `ping`, `traceroute` |
| 4 | Is the port open? | `nc -vz host 443`, `ss -ltn` |
| 7 | Does the program answer correctly? | `curl -v`, `dig` |

A `ping` that fails proves little: many servers ignore it on purpose.

---

## Common mistakes

- <b>Placing TCP in layer 3 or IP in layer 4.</b> IP finds the machine, TCP finds the program and makes it reliable.
- <b>Treating the seven layers as law.</b> They are a map. Real protocols do not care.
- <b>Arguing about TLS.</b> It sits between transport and application. "Around layer 5 or 6" is good enough.

---

## Deep dive (interview Q&A)

<toggle>
Why are networks built in layers?

So that each part has one task and can be replaced on its own, and so that equipment from different makers works together.
</toggle>

<toggle>
What is encapsulation?

Each layer adds its own header to the data from the layer above. The receiver removes them in reverse order.
</toggle>

<toggle>
Which addresses change on the way through the internet?

The MAC addresses change at every hop. The IP addresses stay the same, except where a router translates them: [Proxies, NAT and Firewalls](/wiki/computer-science/proxies-nat-and-firewalls).
</toggle>

<toggle>
What is the difference between a layer 4 and a layer 7 device?

Layer 4 sees addresses and ports. Layer 7 understands the content, such as the path and headers of an HTTP request, and can decide by it. It has to do more work.
</toggle>

---

## Interview cheatsheet

- 7 application, 4 transport (port), 3 network (IP), 2 data link (MAC), 1 physical.
- TCP/IP has four: application, transport, internet, link.
- Segment, packet, frame, bits.
- Debug from the bottom up.

## Where this leads

- [Load balancer](/wiki/system-design/load-balancer): "layer 4 or layer 7?" is the first question there
- [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing) and [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp): the two layers you will talk about most
- [What Happens When You Open a Web Page](/wiki/computer-science/what-happens-when-you-open-a-web-page): all layers working together

Sources: [RFC 9293 on TCP](https://www.rfc-editor.org/rfc/rfc9293.html). The frame was built and read in Python. It was not captured from a live network.
