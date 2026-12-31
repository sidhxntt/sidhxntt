---
title: "Waiting Well: Blocking, Async I/O and Event Loops"
slug: "waiting-well-blocking-async-i-o-and-event-loops"
section: "Computer Systems"
group: "Operating Systems"
order: 1022
icon: "🎡"
cover: "https://images.unsplash.com/photo-1762015918737-32a5e92bc3b4"
coverPosition: "50%"
---

<callout icon="🎡" color="green_bg">
<b>Most servers spend their life waiting for a database or a network. Asynchronous code lets one thread wait for thousands of things at once.</b>

- <b>Blocking:</b> ask, then stand still until the answer comes
- <b>Asynchronous:</b> ask, do something else, come back when the answer is ready
- The price: one slow calculation inside the loop freezes everybody
</callout>


<table-of-contents />

---

## In plain words

A waiter takes an order from table 1, walks to the kitchen and <b>stands there</b> until the food is ready. Then he serves it and goes to table 2. With ten tables you need ten waiters.

A better waiter hands in the order and goes straight to the next table. When a bell rings, he picks up whatever is ready. One waiter handles ten tables, because he never stands still.

The second waiter is an <b>event loop</b>. The bell is the operating system saying "this connection has data".

Where the comparison stops: if a guest asks our waiter to solve a long puzzle at the table, every other table waits. Exactly that happens when you put a heavy calculation in an event loop.

---

## Where the time goes

![Three requests, each mostly waiting](cs-blocking-vs-async.svg)

A typical request might need 2 ms of thinking and 48 ms of waiting for a database. A thread that blocks is idle 96% of the time, but it still occupies memory.

---

## Worked example: a hundred slow calls

`asyncio.sleep` stands in for a network call that takes 0.1 s.

```py
import asyncio, time

async def call_service(i):
    await asyncio.sleep(0.1)          # "wake me when the answer is here"
    return i

async def one_by_one():
    return [await call_service(i) for i in range(20)]

async def together():
    return await asyncio.gather(*(call_service(i) for i in range(100)))

for name, job in (("20 calls, one by one", one_by_one), ("100 calls, together", together)):
    t = time.perf_counter(); n = len(asyncio.run(job()))
    print(f"{name:<22} {n:>3} answers in {time.perf_counter() - t:.2f} s")
```

Output:

```text
20 calls, one by one    20 answers in 2.00 s
100 calls, together    100 answers in 0.10 s
```

One thread, one core. Read `await` as: "I have to wait here, so let someone else run".

---

## How one thread can watch thousands of connections

A <b>socket</b> is one end of a network connection: [Ports, Sockets and Connection Pools](/wiki/computer-science/ports-sockets-and-connection-pools). In the early days a program asked each socket in turn, "anything for me?". With ten thousand sockets that is ten thousand questions, almost all answered with "no".

Modern systems turn it round. You hand the kernel a list once and sleep. The kernel wakes you with only the sockets that have something. On Linux this is `epoll`, on macOS and BSD `kqueue`, on Windows I/O completion ports.

![Flow diagram: Ask the kernel: who is ready?, Run the small piece of code for each ready one, Start new requests, remember what to do when they answer](diagram:flow-d52cdb968e36.svg)

That circle is the <b>event loop</b>. Here is a real one in a few lines. It serves many clients with one thread.

```py
import selectors, socket, threading

sel = selectors.DefaultSelector()                       # uses epoll on Linux
server = socket.create_server(("127.0.0.1", 0)); server.setblocking(False)
sel.register(server, selectors.EVENT_READ)
port, served = server.getsockname()[1], 0

def loop():
    global served
    while served < 50:
        for key, _ in sel.select():                     # sleep until something is ready
            if key.fileobj is server:
                c, _ = server.accept(); c.setblocking(False); sel.register(c, selectors.EVENT_READ)
            else:
                data = key.fileobj.recv(100)
                key.fileobj.sendall(data.upper()); sel.unregister(key.fileobj); key.fileobj.close(); served += 1

t = threading.Thread(target=loop); t.start()
clients = [socket.create_connection(("127.0.0.1", port)) for _ in range(50)]     # all connected at the same time
for i, c in enumerate(clients): c.sendall(f"hello {i}".encode())
print(clients[0].recv(100), clients[49].recv(100)); t.join()
print("served", served, "clients with one thread")
```

Output:

```text
b'HELLO 0' b'HELLO 49'
served 50 clients with one thread
```

Nginx, Redis, Node.js and Python's asyncio all have this loop at their heart.

---

## The golden rule: never block the loop

Everything runs on one thread, so one piece of code that does not let go stops the world.

```py
import asyncio, time

async def heartbeat(gaps):
    last = time.perf_counter()
    for _ in range(8):
        await asyncio.sleep(0.02); now = time.perf_counter(); gaps.append(now - last); last = now

def heavy(): time.sleep(0.3)                             # stands in for a big calculation or an old blocking library

async def bad(gaps):
    b = asyncio.create_task(heartbeat(gaps)); await asyncio.sleep(0.03); heavy(); await b
async def good(gaps):
    b = asyncio.create_task(heartbeat(gaps)); await asyncio.sleep(0.03); await asyncio.to_thread(heavy); await b

for name, f in (("called directly", bad), ("moved to a thread", good)):
    gaps = []; asyncio.run(f(gaps)); print(f"{name:<18} longest silence {max(gaps) * 1000:4.0f} ms")
```

Output:

```text
called directly    longest silence  310 ms
moved to a thread  longest silence   21 ms
```

The heartbeat should come every 20 ms. Called directly, the heavy job froze it. Moved to another thread, nobody noticed. For real calculations in Python use another <b>process</b>, for the reason given in [Threads and Multithreading](/wiki/computer-science/threads-and-multithreading).

---

## Four phrases people mix up

| | Blocking | Non-blocking |
| --- | --- | --- |
| <b>Synchronous</b> (you collect the answer yourself) | Call and stand still. The normal `read` | Ask, get "not yet", ask again. `epoll` makes this practical |
| <b>Asynchronous</b> (you are told when it is done) | Rarely makes sense | Hand over the job and get a notice when finished. `io_uring` on Linux |

In everyday talk "async" means "my thread does not stand still while waiting". That is good enough for most conversations.

---

## Which model should I choose?

| Model | Good | Bad | Examples |
| --- | --- | --- | --- |
| One process per connection | Very isolated | Heavy | Classic CGI, PostgreSQL connections |
| One thread per connection | Simple code | Memory and switching at tens of thousands | Traditional Java servers |
| Event loop | Huge numbers of idle connections, little memory | Never block, code can be harder to follow | Nginx, Node.js, asyncio |
| Light threads on an event loop | Simple code and large numbers | Needs a language that supports it | Go, Java virtual threads, Erlang |

If your work is mostly waiting, use async or light threads. If it is mostly calculating, use processes or threads, about one per core. Async makes nothing calculate faster.

---

## Common mistakes

- <b>Calling a blocking library in async code.</b> The classic: a normal HTTP or database client inside an async function.
- <b>Awaiting in a loop when the calls are independent.</b> Start them together and wait once.
- <b>Starting everything together without a limit.</b> Ten thousand calls at once will flatten the other side. Use a semaphore.
- <b>Forgetting a task.</b> A task nobody awaits can fail without anyone hearing about it.
- <b>Assuming no races because there is one thread.</b> At every `await` other code can change shared data.

---

## Deep dive (interview Q&A)

<toggle>
How can Node.js handle many connections with one thread?

Because almost all of them are waiting. The kernel reports which ones are ready and the loop runs a small piece of code for each.
</toggle>

<toggle>
When is async the wrong choice?

When the work is calculating, or when there are only a few slow requests at a time and simple blocking code would do.
</toggle>

<toggle>
What does `await` really do?

It pauses this function, remembers where it was, and gives control back to the loop. The loop continues the function when the result is there.
</toggle>

<toggle>
What problem did epoll solve?

The older calls made the program pass the full list of sockets every time, and the kernel looked at all of them. epoll keeps the list in the kernel and returns only the ready ones.
</toggle>

---

## Interview cheatsheet

- Waiting is the enemy, not slowness.
- Event loop = ask the kernel who is ready, run small pieces, repeat.
- Never block the loop. Push heavy work to a thread or process.
- Async raises how many requests you can hold, not how fast one of them is.

## Where this leads

- [Push vs Pull](/wiki/system-design/push-vs-pull): holding many open connections is only practical with this model
- [Redis](/wiki/system-design/redis): one main thread and an event loop, used to the full
- [Synchronous Communication](/wiki/system-design/synchronous-communication): what waiting means between services

Sources: [asyncio event loop](https://docs.python.org/3/library/asyncio-eventloop.html). All programs were run in Python 3 on Linux.
