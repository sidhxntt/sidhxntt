---
title: "Servers: Stateless and Stateful"
slug: "servers-stateless-and-stateful"
section: "Backend & Frontend"
group: "Backend"
order: 5001
icon: "🗼"
cover: "https://images.unsplash.com/photo-1766048283183-c361fb7e19a4"
coverPosition: "50%"
---

<callout icon="🗼" color="green_bg">
<b>A server is a program that waits for requests and answers them. The machine it runs on is called a server too.</b>

- <b>Stateless:</b> each request brings all it needs. Any copy of the server can answer it
- <b>Stateful:</b> the server remembers you. Then you must come back to the same one
- State never disappears. The art is to put it in a place made for it
</callout>


<table-of-contents />

---

## In plain words

Two kinds of café.

In the first you order at the counter and get a receipt with everything on it: one coffee, one cake, paid. Any of the staff can serve you, because it is all on the paper. If the queue grows, they call another person, and nobody has to explain anything to her. This is <b>stateless</b>.

In the second your waiter Ravi knows that you drink your coffee without sugar and have not yet paid for the cake. Lovely, until Ravi goes home. The next waiter knows nothing. This is <b>stateful</b>.

Neither is wrong. But if you want to double the staff on a Saturday, the first café has it much easier.

Where the comparison stops: Ravi could tell his colleague. A program that crashes cannot tell anybody anything.

---

## What a server really does

Not much more than this, in a loop:

1. Open a port and wait: [Ports, Sockets and Connection Pools](/wiki/computer-science/ports-sockets-and-connection-pools).
2. Accept a connection.
3. Read the request: [HTTP](/wiki/computer-science/http).
4. Do the work. Usually that means asking a database.
5. Send the answer. Back to 2.

The interesting question is how it handles <b>many</b> requests at once:

| Model | Idea | Examples |
| --- | --- | --- |
| One process per request | Solid, uses much memory | Early web servers, PostgreSQL connections |
| One thread per request | Simple to write, limited by memory | Classic Java servers |
| Event loop | One thread watches thousands of connections | Nginx, Node.js |
| Several processes, each with threads or a loop | Uses all cores, survives a crash of one | Gunicorn, most modern set-ups |

More on this in [Processes](/wiki/computer-science/processes), [Threads and Multithreading](/wiki/computer-science/threads-and-multithreading) and [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops).

---

## Stateless and stateful

### Worked example: two copies of a server

A small shop with a basket. First each copy keeps the baskets in its own memory. Then both use a shared store.

```py
import itertools
class Remembers:                                   # stateful: the basket lives in this object
    def __init__(self, name): self.name, self.baskets = name, {}
    def add(self, user, item): self.baskets.setdefault(user, []).append(item); return self.baskets[user]
class Forgets:                                     # stateless: the basket lives somewhere else
    def __init__(self, name, store): self.name, self.store = name, store
    def add(self, user, item): self.store.setdefault(user, []).append(item); return self.store[user]
def shop(servers, items=("tea", "milk", "rice", "eggs")):
    turn = itertools.cycle(servers)                # the load balancer takes turns
    for item in items:
        s = next(turn); print(f"  {s.name} adds {item:<5} -> basket {s.add('asha', item)}")
print("each server remembers for itself:"); shop([Remembers("server-1"), Remembers("server-2")])
store = {}
print("both use a shared store:"); shop([Forgets("server-1", store), Forgets("server-2", store)])
print("server-1 is replaced:"); shop([Forgets("server-3", store)], ["jam"])
```

Output:

```text
each server remembers for itself:
  server-1 adds tea   -> basket ['tea']
  server-2 adds milk  -> basket ['milk']
  server-1 adds rice  -> basket ['tea', 'rice']
  server-2 adds eggs  -> basket ['milk', 'eggs']
both use a shared store:
  server-1 adds tea   -> basket ['tea']
  server-2 adds milk  -> basket ['tea', 'milk']
  server-1 adds rice  -> basket ['tea', 'milk', 'rice']
  server-2 adds eggs  -> basket ['tea', 'milk', 'rice', 'eggs']
server-1 is replaced:
  server-3 adds jam   -> basket ['tea', 'milk', 'rice', 'eggs', 'jam']
```

In the first case Asha sees half of her basket, now one half and now the other. In the second it does not matter who answers, and a new server can join at any time.

![The state moves out, the servers become interchangeable](cs-state-outside.svg)

| | Stateless | Stateful |
| --- | --- | --- |
| Add or remove copies | Any time | Data has to move along |
| One copy crashes | Nobody notices | Those users lose something |
| Update to a new version | Replace one after another | Wait for conversations to end |
| Each request | Must bring or fetch its context | Quicker, it is already here |
| Typical | Web APIs | Databases, game servers, chat connections, video calls |

"Stateless" does not mean that there is no state. It means that the <b>process</b> can be thrown away at any moment without loss. The state is in a database, a cache or with the client: [Cookies and Sessions](/wiki/computer-science/cookies-and-sessions).

### If it has to be stateful

Some things need memory close by: an open chat connection, a running game. Then one arranges it so that the same user always reaches the same server (<b>sticky sessions</b>), and saves the state regularly so that another server can take over.

---

## Not every server does the same job

![Flow diagram: Browser, Load balancer, Web server, Application server, Cache server, Database server, Message queue, File storage, Worker](diagram:flow-8d8a569b1c6f.svg)

| Role | Job | Examples |
| --- | --- | --- |
| Web server | Hands out finished files, ends TLS, passes the rest on | Nginx, Apache, Caddy |
| Application server | Runs your code and builds answers | Node.js, Django with Gunicorn, Spring |
| Database server | Keeps the data | PostgreSQL, MySQL, MongoDB |
| Cache server | Keeps quick copies | Redis, Memcached |
| Load balancer | Shares out requests | HAProxy, Nginx, AWS ELB |
| Message queue | Holds work for later | RabbitMQ, Kafka |
| API gateway | One entrance for many services: checks keys, limits, forwards | Kong, AWS API Gateway |
| Identity server | Handles logins | Keycloak, Auth0 |
| Log server | Collects and searches the logs of all others | Elasticsearch, Loki |
| File storage | Holds pictures and documents | Amazon S3 |

In a small project one machine plays all the roles. That is quite all right. Separate them when one of them gets in the way of the others.

---

## Good habits of a server

- <b>A health address</b>, for example <code>/health</code>, that says whether it can work. Others use it to decide whether to send requests.
- <b>Settings from outside</b> (environment variables), not in the code. The same program then runs in test and in production.
- <b>Logs to standard output</b>, not to a file on its own disk, which will be thrown away with the machine.
- <b>Stop politely.</b> On <code>SIGTERM</code> take no new requests, finish the running ones, then exit:

```bash
cd $(mktemp -d); cat > srv.py <<'PY'
import http.server, signal, sys, threading, time
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self): time.sleep(0.6); self.send_response(200); self.send_header("Content-Length", "4"); self.end_headers(); self.wfile.write(b"done")
    def log_message(self, *a): pass
class Srv(http.server.ThreadingHTTPServer): daemon_threads = False          # wait for running requests at the end
s = Srv(("127.0.0.1", 0), H); print(s.server_port, flush=True)
def stop(*_): print("SIGTERM: no new requests, finishing the running one", flush=True); threading.Thread(target=s.shutdown).start()
signal.signal(signal.SIGTERM, stop); s.serve_forever(); s.server_close(); print("all done, goodbye", flush=True)
PY
python3 srv.py > out & P=$!; sleep 0.5; PORT=$(head -1 out)
curl -s http://127.0.0.1:$PORT/ > answer & C=$!; sleep 0.2; kill -TERM $P; wait $C; wait $P
tail -n +2 out; echo "the visitor received: $(cat answer)"
```

Output:

```text
SIGTERM: no new requests, finishing the running one
all done, goodbye
the visitor received: done
```

The request was running when the order to stop came, and it was still answered.

---

## Common mistakes

- <b>Uploads on the server's own disk.</b> The second server does not have them, and the next release deletes them.
- <b>Sessions in memory</b> with more than one copy.
- <b>Scheduled jobs in every copy.</b> With three servers the newsletter goes out three times.
- <b>One big machine that nobody dares to restart.</b> If you cannot replace it, it owns you.

---

## Deep dive (interview Q&A)

<toggle>
What does stateless mean, and why is it preferred?

The process keeps nothing between requests that matters. So any copy can serve any request, copies can be added, removed or replaced freely, and a crash loses nothing.
</toggle>

<toggle>
HTTP is stateless. How can a website remember me?

The browser sends a cookie or token with each request, and the server uses it to find your data in a store.
</toggle>

<toggle>
What is the difference between a web server and an application server?

A web server handles connections, TLS and static files. An application server runs your program. Often one stands in front of the other.
</toggle>

<toggle>
Name a service that must be stateful.

A database. Also a game server or a server that holds open chat connections.
</toggle>

<toggle>
What is a graceful shutdown?

On the signal to stop, the server accepts nothing new, finishes what is running and then exits, so users notice nothing during a release.
</toggle>

---

## Interview cheatsheet

- Server = waits, reads, works, answers.
- Stateless = replaceable at any moment. State goes to a store or to the client.
- Roles: web, application, database, cache, queue, storage.
- Health check, settings from outside, logs to stdout, stop politely.

## Where this leads

- [How to Scale a System](/wiki/system-design/how-to-scale-a-system): adding copies, which only works when they are stateless
- [Load balancer](/wiki/system-design/load-balancer): who decides which copy answers
- [Caching Fundamentals](/wiki/system-design/caching-fundamentals) and [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging): two of the roles above, in depth

Sources: [MDN on HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies), [signal manual](https://man7.org/linux/man-pages/man7/signal.7.html). The programs were run on one Linux machine.
