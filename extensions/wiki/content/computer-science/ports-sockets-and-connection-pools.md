---
title: "Ports, Sockets and Connection Pools"
slug: "ports-sockets-and-connection-pools"
section: "Networks & Security"
group: "Network Basics"
order: 3007
icon: "🔌"
cover: "https://images.unsplash.com/photo-1700085663921-2d9d2b641451"
coverPosition: "50%"
---

<callout icon="🔌" color="blue_bg">
<b>A port is a numbered door into a machine. A socket is one end of an open conversation through such a door.</b>

- A server <b>listens</b> on a known port. Each client gets its own socket, so one port can serve thousands of people
- A connection is identified by four numbers: both addresses and both ports
- Opening connections is expensive, so programs keep some open in a <b>connection pool</b> and share them
</callout>


<table-of-contents />

---

## In plain words

A company has one public phone number. You call it, reception picks up and puts you through to a free colleague. Reception is available again at once for the next caller. A hundred conversations run at the same time, all through the same number.

- The phone number is the <b>IP address and port</b>.
- Reception is the <b>listening socket</b>.
- Each conversation is a <b>connected socket</b>.

A <b>connection pool</b> is a set of phone lines to a supplier that you never hang up. Anyone in the office who needs to ask something takes a free line, asks, and puts it back.

Where the comparison stops: a silent phone line is noticed. A dead network connection can look perfectly alive for hours, until you try to use it.

---

## Ports

| Range | Name | Use |
| --- | --- | --- |
| 0 to 1023 | System ports | Well-known services. On Linux only root may open them by default |
| 1024 to 49151 | User ports | Registered for products, free for your own servers |
| 49152 to 65535 | Dynamic ports | Handed out to clients for one conversation |

Linux actually uses 32768 to 60999 for that last purpose unless you change it.

| Port | Service | Port | Service |
| --- | --- | --- | --- |
| 22 | SSH | 443 | HTTPS |
| 25, 587 | Email | 3306 | MySQL |
| 53 | DNS | 5432 | PostgreSQL |
| 80 | HTTP | 6379 | Redis |

These are customs, not laws. A web server on port 8080 works just as well, the browser only has to be told.

---

## What identifies a connection

![Same server port, different conversations](cs-four-tuple.svg)

(client address, client port, server address, server port)

If any of the four differs, it is a different connection. So "a server can only handle 65,535 connections because there are only that many ports" is <b>wrong</b>. All clients use the same server port. The real limits are memory and the number of files a process may have open.

The limit does exist in the other direction: one client machine talking to <b>one</b> server address and port has only its own ports to choose from, about 28,000 with Linux defaults. A busy proxy can hit that wall.

---

## The life of a socket

![Flow diagram: Client, Server](diagram:flow-43f0953d5540.svg)

### Worked example: a small server and several clients

```py
import socket, threading

listener = socket.create_server(("127.0.0.1", 0)); port = listener.getsockname()[1]
def serve():
    for _ in range(3):
        conn, peer = listener.accept()                      # a new socket for each caller
        with conn:
            name = conn.recv(100).decode()
            same = conn.getsockname()[1] == port
            conn.sendall(f"hello {name}, you came in through the {'same' if same else 'other'} door as everybody".encode())
threading.Thread(target=serve).start()

ports = set()
for name in ("Asha", "Ben", "Chen"):
    with socket.create_connection(("127.0.0.1", port)) as c:
        ports.add(c.getsockname()[1]); c.sendall(name.encode()); print(c.recv(100).decode())
print("client ports used:", len(ports), "different ones")
```

Output:

```text
hello Asha, you came in through the same door as everybody
hello Ben, you came in through the same door as everybody
hello Chen, you came in through the same door as everybody
client ports used: 3 different ones
```

### The waiting line at the door

Connections that are finished shaking hands but not yet accepted wait in a queue, the <b>backlog</b>. If your program is too busy to call `accept`, the queue fills up and new clients are turned away or have to try again. From outside this looks like "the server does not answer", although it is running.

### Files, in disguise

To Linux an open socket is a file descriptor, just like an open file. Forgetting to close sockets ends with "too many open files". Check the limit with `ulimit -n`, and the open connections with `ss -tn`.

---

## Connection pools

A new connection to a database costs a TCP handshake, usually a TLS handshake, a login, and on PostgreSQL a whole new process on the server. The query itself may take one millisecond. Paying ten milliseconds of ceremony for one millisecond of work makes no sense.

So: open a few, keep them, lend them out.

![Many requests share a few open lines](cs-connection-pool.svg)

### Worked example: measure the difference

A small server that charges 5 ms for every new connection, as a database might for its login.

```py
import socket, threading, time, queue
listener = socket.create_server(("127.0.0.1", 0)); addr = listener.getsockname()
def client_thread(c):
    time.sleep(0.005)                                        # login takes 5 ms
    c.sendall(b"ready")
    while c.recv(16): c.sendall(b"row")
def serve():
    while True:
        c, _ = listener.accept(); threading.Thread(target=client_thread, args=(c,), daemon=True).start()
threading.Thread(target=serve, daemon=True).start()

def connect(): s = socket.create_connection(addr); s.recv(16); return s

t = time.perf_counter()
for _ in range(100):
    s = connect(); s.sendall(b"q"); s.recv(16); s.close()
fresh = time.perf_counter() - t

class Pool:
    def __init__(self, size): self.free = queue.Queue(); [self.free.put(connect()) for _ in range(size)]
    def query(self):
        s = self.free.get(timeout=1)                         # wait for a free line, but not for ever
        try: s.sendall(b"q"); return s.recv(16)
        finally: self.free.put(s)                            # always give it back

pool = Pool(5); t = time.perf_counter()
for _ in range(100): pool.query()
pooled = time.perf_counter() - t
print(f"100 queries, new connection each time: {fresh * 1000:.0f} ms | from the pool: {pooled * 1000:.0f} ms")
```

Output:

```text
100 queries, new connection each time: 533 ms | from the pool: 2 ms
```

### How big should a pool be?

Smaller than you think. A database with 8 cores cannot really work on 500 queries at once. It only switches between them. A known starting point from the PostgreSQL community is about twice the number of cores, plus a little for the disks. Then measure.

Multiply before you decide: 20 application servers with 50 connections each are 1,000 connections at the database.

| Setting | Why |
| --- | --- |
| Maximum size | Protects the database |
| Waiting time for a free line | Fail quickly and do not hang |
| Maximum age | Replace old lines, so that a changed address or password is noticed |
| Test before use | A firewall may have silently dropped an idle line |

### When the pool runs dry

The typical accident: one slow query holds a line for 30 seconds, others queue behind it, and soon every request in the application is waiting for a connection while the database is bored. The cause is almost always a slow query, a forgotten "give it back", or an outside call made <b>while holding</b> a connection.

---

## Common mistakes

- <b>Listening on `127.0.0.1` inside a container</b> and wondering why nobody outside can connect. Use `0.0.0.0`.
- <b>"Address already in use" after a restart.</b> Old connections are still in the waiting state. Servers set `SO_REUSEADDR` to deal with this.
- <b>Leaking connections</b> on errors. Use `with` or `finally`.
- <b>Making the pool bigger when queries are slow.</b> It moves the queue into the database.
- <b>Putting a database port on the public internet.</b> Robots find it within minutes.

---

## Deep dive (interview Q&A)

<toggle>
How can many clients use port 443 of one server at the same time?

A connection is identified by both addresses and both ports. The clients differ in address or port, so every connection is unique.
</toggle>

<toggle>
What is the difference between a port and a socket?

A port is a number. A socket is an object in the operating system for one end of a conversation, tied to an address and a port.
</toggle>

<toggle>
What happens if the server is running but never calls accept?

The kernel finishes the handshakes until the backlog is full. After that new clients time out.
</toggle>

<toggle>
Why use a connection pool?

To avoid the handshake and login for every request, and to limit how many connections reach the database.
</toggle>

<toggle>
"Connection refused" or "connection timed out": what do they tell you?

Refused: the machine answered, but nothing listens on that port. Timed out: nothing came back at all, so think of a firewall, a wrong address or a dead machine.
</toggle>

---

## Interview cheatsheet

- Port = door, socket = one end of a conversation.
- Connection = four numbers. One server port serves many.
- Limits: open files, memory, client-side ports.
- Pool: reuse, limit, time out, give back.
- Refused means nobody is listening. Timeout means nobody is answering.

## Where this leads

- [Database Optimization Techniques](/wiki/system-design/database-optimization-techniques): pools and poolers in front of a database
- [Design WhatsApp](/wiki/system-design/design-whatsapp): keeping millions of sockets open
- [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops): how one process watches them all

Sources: [RFC 6335 port ranges](https://www.rfc-editor.org/rfc/rfc6335.html), [listen manual](https://man7.org/linux/man-pages/man2/listen.2.html). The programs were run on one Linux machine.
