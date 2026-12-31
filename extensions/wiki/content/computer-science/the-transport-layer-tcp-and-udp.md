---
title: "The Transport Layer: TCP and UDP"
slug: "the-transport-layer-tcp-and-udp"
section: "Networks & Security"
group: "Network Basics"
order: 3006
icon: "📦"
cover: "https://images.unsplash.com/photo-1725297952113-36be1c7cefb4"
coverPosition: "50%"
---

<callout icon="📦" color="orange_bg">
<b>IP delivers packets to a machine and promises nothing. The transport layer delivers data to the right program and, with TCP, makes sure all of it arrives in order.</b>

- <b>TCP:</b> a phone call. Connect, number everything, repeat what got lost
- <b>UDP:</b> a postcard. Send it and forget it. Quick and simple
- TCP costs one extra round trip at the start and slows down when the network is full
</callout>


<table-of-contents />

---

## In plain words

You dictate a phone number to a friend.

With <b>TCP</b> you call first ("Can you hear me?" "Yes, can you hear me?" "Yes"). Then you say the number in small groups, and your friend confirms each. If he says "I missed the third group", you repeat it.

With <b>UDP</b> you shout the number across a busy street. It is instant. He may have heard it, or not.

For a phone number you want the call. For "GOAL!" at a football match you shout. A repeat after ten seconds would be worthless.

Where the comparison stops: people notice confusion by tone. TCP only has numbers and clocks, and guesses that something was lost when a confirmation does not come in time.

---

## Ports: which program?

One machine runs many programs. The IP address leads to the machine, the <b>port</b> (0 to 65,535) to the program. Details are in [Ports, Sockets and Connection Pools](/wiki/computer-science/ports-sockets-and-connection-pools).

---

## TCP, step by step

### 1) Shaking hands

![One round trip before the first byte of data](cs-tcp-handshake.svg)

Each side picks a starting number and confirms the other's. Three messages, but only <b>one round trip</b> until the client may send. If the server is 150 ms away, that is 150 ms before anything useful happens. This is why programs keep connections open and reuse them.

### 2) Counting bytes

TCP numbers every <b>byte</b>, not every packet. The receiver answers "I have everything up to 4,380, send me what comes next". That one number confirms all earlier bytes too.

```py
import random
random.seed(4)
message = b"The quick brown fox jumps over the lazy dog"
pieces = {i: message[i:i + 8] for i in range(0, len(message), 8)}      # start number -> bytes
got, expected, sent = {}, 0, 0
while expected < len(message):
    window = [s for s in sorted(pieces) if s >= expected][:3]           # up to three pieces on the way
    random.shuffle(window)                                              # they may overtake each other
    for s in window:
        sent += 1
        if random.random() < 0.3: print(f"  piece {s:>2} lost"); continue
        got[s] = pieces[s]
    while expected in got: expected += len(got[expected])
    print("receiver confirms up to byte", expected)
print(b"".join(got[s] for s in sorted(got)).decode(), f"| {len(pieces)} pieces, {sent} sent")
```

Output:

```text
  piece 16 lost
  piece  0 lost
receiver confirms up to byte 0
receiver confirms up to byte 24
receiver confirms up to byte 43
The quick brown fox jumps over the lazy dog | 6 pieces, 9 sent
```

Pieces were lost and shuffled, and the text is still complete and in order. That is all TCP promises, and it is a lot.

### 3) Repeating what got lost

- No confirmation in time: send again. The waiting time adapts to the measured round trip.
- Three confirmations asking for the same byte: something is missing, so send it again at once (<b>fast retransmit</b>).

### 4) Not flooding the receiver: flow control

With each confirmation the receiver says how much room is left in its buffer, the <b>window</b>. If it says zero, the sender stops and asks again from time to time. This is back pressure: [Producers, Consumers and Back Pressure](/wiki/computer-science/producers-consumers-and-back-pressure).

### 5) Not flooding the network: congestion control

Nobody tells TCP how much the lines in between can carry, so it feels its way.

![TCP speeds up until something is lost, then backs off](cs-tcp-congestion.svg)

- <b>Slow start:</b> begin with little (often about ten packets) and double every round trip. Not slow at all, despite the name.
- <b>Congestion avoidance:</b> past a certain point, add only a little per round trip.
- <b>On loss:</b> cut back sharply, then climb again. "Add slowly, cut quickly" is what lets millions of strangers share a line.

Newer methods such as CUBIC (the Linux default) and BBR (which measures speed and delay rather than waiting for loss) change the curve, not the idea.

A consequence worth knowing: a <b>new</b> connection is slow. Small files are often finished before it has reached full speed.

### 6) Hanging up

Each side says "I am done" (`FIN`) and the other confirms. The side that closes first keeps the connection in a waiting state (<b>TIME_WAIT</b>) for a while, so that late packets cannot confuse a new connection. A server that opens and closes thousands of connections per second can run out of ports that way.

`RST` is the rude version: "this connection does not exist". You see it as "connection reset" or "connection refused".

---

## UDP

UDP adds only two ports, a length and a checksum to the IP packet: 8 bytes against at least 20 for TCP. No connection, no order, no repeat, no speed control.

```py
import socket
server = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); server.bind(("127.0.0.1", 0))
client = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
client.sendto(b"no handshake, just this", server.getsockname())
data, sender = server.recvfrom(1000); print(data.decode())
client.sendto(b"to nobody", ("127.0.0.1", 9))                       # nobody listens there
print("the second send did not complain either")
```

Output:

```text
no handshake, just this
the second send did not complain either
```

---

## Side by side

| | TCP | UDP |
| --- | --- | --- |
| Connection first | Yes, one round trip | No |
| Everything arrives | Yes, or you get an error | No promise |
| In order | Yes | No |
| Unit | A stream of bytes, without message borders | Separate messages |
| Speed control | Yes | None, you must behave yourself |
| Header | 20 bytes or more | 8 bytes |
| Used for | Web pages, email, files, databases | DNS, voice and video calls, games, QUIC |

<callout icon="⚠️" color="yellow_bg">
<b>TCP has no messages, only a stream.</b> Two sends may arrive as one piece, and one send may arrive in two. Your program must mark where a message ends, for example with a length in front or a line break.
</callout>


```py
import socket
a, b = socket.socketpair()
a.sendall(b"first message"); a.sendall(b"second message")
print(b.recv(1000))                          # both at once
```

Output:

```text
b'first messagesecond message'
```

### One lost packet stops everybody

Because TCP delivers strictly in order, one lost packet holds back all data behind it, even data that has nothing to do with it. This is <b>head-of-line blocking</b>. It annoyed the makers of browsers so much that they built <b>QUIC</b> on top of UDP: several independent streams, encryption built in, quicker start. HTTP/3 runs on it: [HTTP](/wiki/computer-science/http).

---

## Common mistakes

- <b>"UDP is faster."</b> The packets travel at the same speed. UDP merely skips the waiting and the repeating.
- <b>Expecting one `recv` per `send`.</b> See above.
- <b>Opening a new connection for every request.</b> You pay the handshake and the slow start every time.
- <b>Building reliability on top of UDP by hand.</b> You will rebuild TCP, badly. Use QUIC.
- <b>Believing that "sent" means "handled".</b> TCP confirms that the bytes reached the other machine, not that the program did anything with them.

---

## Deep dive (interview Q&A)

<toggle>
Why three messages in the handshake and not two?

Both sides must confirm the other's starting number. With two, the server would not know whether its own number arrived, and an old delayed request could open a ghost connection.
</toggle>

<toggle>
What is the difference between flow control and congestion control?

Flow control protects the receiver. Congestion control protects the network in between.
</toggle>

<toggle>
Why do video calls use UDP?

A frame that arrives half a second late is useless. It is better to skip it than to stop everything while waiting.
</toggle>

<toggle>
What is a SYN flood?

An attacker sends masses of first messages and never finishes the handshake, so the server's list of half-open connections fills up. Servers defend themselves with SYN cookies: they store nothing until the third message arrives.
</toggle>

<toggle>
A transfer over a long line is slow although the line is fast. Why?

The sender may only have one window of data on the way. Window ÷ round trip time is the limit. 64 KB per 200 ms is about 330 KB/s, however thick the line.
</toggle>

---

## Interview cheatsheet

- TCP: connect, number, confirm, repeat, in order. UDP: none of it.
- Handshake costs one round trip, so reuse connections.
- Flow control = receiver's buffer. Congestion control = the network.
- TCP is a stream: mark your message borders.
- HTTP/3 = QUIC = UDP plus the good parts of TCP, without the shared queue.

## Where this leads

- [Load balancer](/wiki/system-design/load-balancer): working on TCP connections or on single requests
- [Push vs Pull](/wiki/system-design/push-vs-pull): WebSockets keep one TCP connection open for a long time
- [Video Transcoding and Playback](/wiki/system-design/video-transcoding-and-playback): why streaming on demand still uses TCP or QUIC, unlike live calls

Sources: [RFC 9293 on TCP](https://www.rfc-editor.org/rfc/rfc9293.html). The programs were run on one Linux machine, and the lossy network was simulated.
