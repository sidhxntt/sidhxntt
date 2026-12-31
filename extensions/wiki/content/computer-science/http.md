---
title: "HTTP"
slug: "http"
section: "Networks & Security"
group: "The Web"
order: 3011
icon: "💬"
cover: "https://images.unsplash.com/photo-1583930379579-f8a777482426"
coverPosition: "50%"
---

<callout icon="🌐" color="green_bg">
<b>HTTP is a simple conversation: the client sends one request, the server sends one response, and then both forget it.</b>

- A request says <b>what</b> to do (the method) and <b>with what</b> (the path)
- A response starts with a number that says how it went: 2xx fine, 3xx go elsewhere, 4xx your mistake, 5xx my mistake
- HTTP/2 and HTTP/3 changed how the messages travel, not what they mean
</callout>


<table-of-contents />

---

## In plain words

A counter at a government office. You hand in a form: "I want to <b>see</b> document 17. I speak English. I will accept a printed copy or a PDF." The clerk hands something back with a stamp: "<b>Granted</b>, here it is", or "<b>Moved</b>, go to room 5", or "<b>Not found</b>".

The clerk has no memory. If you come back a minute later, you are a stranger again. So you must bring everything along each time, including proof of who you are. That is what <b>stateless</b> means.

Where the comparison stops: a clerk serves one person after another. A server answers thousands at once, and precisely because it remembers nobody, any clerk at any counter can serve you.

---

## Look at a real one

HTTP/1.1 is plain text. You can write it by hand. Here a program opens a socket to a small server and types the request itself:

```py
import http.server, socket, threading
class Shop(http.server.BaseHTTPRequestHandler):
    protocol_version, server_version, sys_version = "HTTP/1.1", "demo", ""
    def do_GET(self):
        ok = self.path == "/items/17"
        body = b'{"id": 17, "name": "Tea", "price": 120}' if ok else b'{"error": "no such item"}'
        self.send_response(200 if ok else 404)
        self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(body))); self.end_headers()
        self.wfile.write(body)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Shop); threading.Thread(target=srv.serve_forever, daemon=True).start()

s = socket.create_connection(srv.server_address)
request = "GET /items/17 HTTP/1.1\r\nHost: shop.example.com\r\nAccept: application/json\r\n\r\n"
s.sendall(request.encode())
print("--- sent ---"); print(request.strip()); print("--- received ---"); print(s.recv(4096).decode().replace("\r\n", "\n"))
```

Output:

```text
--- sent ---
GET /items/17 HTTP/1.1
Host: shop.example.com
Accept: application/json
--- received ---
HTTP/1.1 200 OK
Server: demo 
Date: Thu, 31 Dec 2026 13:37:51 GMT
Content-Type: application/json
Content-Length: 39

{"id": 17, "name": "Tea", "price": 120}
```

![The four parts of a message](cs-http-message.svg)

Both messages have the same shape: a first line, some headers, an <b>empty line</b>, and an optional body.

---

## Methods: what do you want?

| Method | Meaning | Safe? | Repeating it is harmless? |
| --- | --- | --- | --- |
| GET | Give me this | Yes | Yes |
| HEAD | Like GET, but only the headers | Yes | Yes |
| OPTIONS | What is allowed here? | Yes | Yes |
| PUT | Store exactly this here: create it or replace it completely | No | Yes |
| DELETE | Remove this | No | Yes |
| POST | Process this, for example create a new order | No | <b>No</b> |
| PATCH | Change only these parts | No | Not guaranteed |

- <b>Safe:</b> does not change anything. Browsers and search engines call safe addresses whenever they like. If a GET deletes something, a robot will delete it one day.
- <b>Idempotent</b> (the last column): doing it twice leaves the same result as doing it once. After a timeout you may repeat a PUT without worry. Repeating a POST may create a second order.

```py
store, counter = {}, 100
def put(id, item): store[id] = item                       # says where it goes
def post(item):
    global counter; counter += 1; store[counter] = item   # the server picks a new place each time
for _ in range(3): put(1, "tea")
print("three PUTs :", store)
for _ in range(3): post("coffee")
print("three POSTs:", store)
```

Output:

```text
three PUTs : {1: 'tea'}
three POSTs: {1: 'tea', 101: 'coffee', 102: 'coffee', 103: 'coffee'}
```

---

## Status codes: how did it go?

| Group | Means | Common ones |
| --- | --- | --- |
| 1xx | Go on | 101 switching to another protocol, used for WebSockets |
| 2xx | Worked | 200 OK, 201 created, 204 done, nothing to show |
| 3xx | Look elsewhere | 301 moved for good, 302 or 307 for now, 304 your copy is still good |
| 4xx | You made a mistake | 400 unreadable, 401 who are you?, 403 I know you, and no, 404 not here, 409 conflict, 429 too many requests |
| 5xx | I made a mistake | 500 crashed, 502 the server behind me sent nonsense, 503 not available now, 504 the server behind me took too long |

The first digit answers the most important question: <b>should I try again?</b> After a 4xx not before you change something (429 is the exception: wait first). After a 5xx it may help.

401 has a confusing official name, "Unauthorized". It really means "not logged in". 403 means "logged in, but not allowed".

---

## Headers: the small print

| Header | Direction | Says |
| --- | --- | --- |
| <code>Host</code> | Request | Which website, because many can share one address |
| <code>Accept</code>, <code>Accept-Language</code> | Request | What I can read |
| <code>Authorization</code> | Request | Who I am |
| <code>Cookie</code> / <code>Set-Cookie</code> | Both | Memory for a protocol without memory: [Cookies and Sessions](/wiki/computer-science/cookies-and-sessions) |
| <code>Content-Type</code> | Both | What the body is: HTML, JSON, a picture |
| <code>Content-Length</code> | Both | How many bytes will follow |
| <code>Cache-Control</code>, <code>ETag</code> | Response | May you keep a copy, and for how long |
| <code>Location</code> | Response | Where to go after a 3xx or 201 |
| <code>Retry-After</code> | Response | When to come back |

### Parts of an address

![What each part of a URL is for](cs-url-parts.svg)

The part after <code>#</code> is never sent to the server. The query after <code>?</code> is sent and usually ends up in logs, so passwords do not belong there.

---

## Keeping copies: HTTP caching

The quickest request is the one that is never sent. The server says how long a copy may be used:

- <code>max-age=3600</code>: use it for an hour without asking.
- <code>no-cache</code>: you may store it, but <b>ask me before each use</b>. The name is misleading.
- <code>no-store</code>: do not keep it at all. For bank statements.
- <code>private</code>: only the user's own browser may keep it, no shared cache in between.
- <code>immutable</code>: this will never change. Good for files with a version in the name.

When a copy is too old, the browser does not download it again at once. It asks: "I have the version with label <code>abc</code>. Is it still right?" The label is the <b>ETag</b>. If nothing has changed, the answer is <b>304</b> with an empty body.

```py
import hashlib, http.client, http.server, threading
page = [b"<h1>Menu</h1>" + b" tea" * 5000]
class App(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        tag = '"' + hashlib.sha256(page[0]).hexdigest()[:8] + '"'
        same = self.headers.get("If-None-Match") == tag
        self.send_response(304 if same else 200); self.send_header("ETag", tag); self.send_header("Cache-Control", "no-cache")
        if not same: self.send_header("Content-Length", str(len(page[0])))
        self.end_headers()
        if not same: self.wfile.write(page[0])
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), App); threading.Thread(target=srv.serve_forever, daemon=True).start()
def get(tag=None):
    c = http.client.HTTPConnection(*srv.server_address); c.request("GET", "/", headers={"If-None-Match": tag} if tag else {})
    r = c.getresponse(); print(r.status, "| body:", len(r.read()), "bytes | label", r.getheader("ETag")); return r.getheader("ETag")
tag = get(); get(tag)
page[0] = b"<h1>New menu</h1>"; get(tag)
```

Output:

```text
200 | body: 20013 bytes | label "aaa5b354"
304 | body: 0 bytes | label "aaa5b354"
200 | body: 17 bytes | label "88231619"
```

You still pay for one round trip, but not for the download.

---

## Versions: the same words, better transport

![How three files travel in each version](cs-http-versions.svg)

| Version | What was new | What still hurt |
| --- | --- | --- |
| HTTP/1.0 | One connection per request | A handshake every single time |
| HTTP/1.1 (1997) | Connections stay open. <code>Host</code> header | One answer at a time per connection, so browsers open about six |
| HTTP/2 (2015) | Many streams at once over one connection, compact binary form, compressed headers | One lost TCP packet holds up <b>all</b> streams |
| HTTP/3 (2022) | Runs on QUIC over UDP. A lost packet holds up only its own stream. Faster start | Some networks block UDP, so clients fall back |

Methods, status codes and headers are the same in all of them. Your application normally does not notice which one is used.

---

## Common mistakes

- <b>Answering 200 with <code>{"error": ...}</code> inside.</b> Every monitor, cache and retry rule believes that all is well.
- <b>Changing data with GET.</b>
- <b>Reading <code>no-cache</code> as "do not store".</b> That is <code>no-store</code>.
- <b>Using 301 to try something out.</b> Browsers remember it for a long time. Use 302 or 307 until you are sure.
- <b>Repeating a POST after a timeout</b> without any protection: [Latency, Bandwidth and Timeouts](/wiki/computer-science/latency-bandwidth-and-timeouts).

---

## Deep dive (interview Q&A)

<toggle>
Why is it good that HTTP is stateless?

Any server can answer any request, so you can add or remove servers freely. The price is that each request must carry everything needed, for example a session cookie.
</toggle>

<toggle>
What is the difference between PUT and POST?

PUT says "store this at exactly this address", and repeating it changes nothing further. POST says "process this", and each repeat may create something new.
</toggle>

<toggle>
What is the difference between 401 and 403?

401: you have not proved who you are. 403: I know who you are, and you may not do this.
</toggle>

<toggle>
What is the difference between 502, 503 and 504?

502: the server behind the proxy gave an invalid answer. 503: temporarily not available, often overloaded. 504: the server behind the proxy did not answer in time.
</toggle>

<toggle>
What problem does HTTP/2 solve, and which one does it leave?

It lets many requests share one connection at the same time. Because TCP delivers strictly in order, one lost packet still stops all of them. HTTP/3 fixes that with QUIC.
</toggle>

<toggle>
What happens with a 304?

The client asked "is my copy still current?" and the server said yes. No body is sent, and the stored copy is used again.
</toggle>

---

## Interview cheatsheet

- Method + path + headers + body. Status + headers + body.
- GET, PUT and DELETE can be repeated. POST cannot.
- 4xx: change something first. 5xx: maybe later.
- no-cache = ask first. no-store = never keep.
- 1.1 text, one at a time. 2 many streams on TCP. 3 many streams on QUIC.

## Where this leads

- [API Design](/wiki/system-design/api-design): choosing paths, methods and codes for an interface that others will use for years
- [Idempotency](/wiki/system-design/idempotency): making a POST safe to repeat
- [Push vs Pull](/wiki/system-design/push-vs-pull): what to do when the server should speak first
- [Caching Fundamentals](/wiki/system-design/caching-fundamentals): the same idea of keeping copies, inside your own system

Sources: [RFC 9110 HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html), [MDN on caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching), [MDN on the evolution of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Evolution_of_HTTP). The programs were run on one machine.
