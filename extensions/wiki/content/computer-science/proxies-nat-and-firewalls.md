---
title: "Proxies, NAT and Firewalls"
slug: "proxies-nat-and-firewalls"
section: "Networks & Security"
group: "Network Basics"
order: 3009
icon: "🎭"
cover: "https://images.unsplash.com/photo-1697465379722-98040bb9c509"
coverPosition: "50%"
---

<callout icon="🎭" color="purple_bg">
<b>Between you and a server there are usually several machines that speak on somebody's behalf, rewrite addresses or say no.</b>

- A <b>forward proxy</b> speaks for clients. A <b>reverse proxy</b> speaks for servers
- <b>NAT</b> lets a whole house share one public address
- A <b>firewall</b> decides which connections may pass at all
</callout>


<table-of-contents />

---

## In plain words

A large company has a post room.

- For staff who write to the outside, the post room sends everything under the company's name. Nobody outside learns who wrote it. That is a <b>forward proxy</b>.
- For letters coming in, addressed to "Customer Service", the post room decides which of twenty employees gets it. The writer does not know that there are twenty. That is a <b>reverse proxy</b>.
- The house has one street address, but many rooms. The post room notes "answers to letter 40017 go to room 12". That is <b>NAT</b>.
- A guard at the door has a list of who may come in. That is a <b>firewall</b>.

Where the comparison stops: a post room does not open letters. Some proxies have to, and then they can read everything.

---

## Forward and reverse: whose side is it on?

![The same box, on different sides](cs-forward-reverse-proxy.svg)

| | Forward proxy | Reverse proxy |
| --- | --- | --- |
| Works for | The clients | The servers |
| Who knows about it | The client, it is configured there | Nobody outside |
| Hides | Who is asking | How many servers there are, and where |
| Used for | Company filters, privacy, shared cache | Encryption, distributing work, caching, protection |
| Examples | Squid, a company gateway | [Nginx](/wiki/computer-science/nginx), HAProxy, Envoy, Cloudflare |

A <b>transparent proxy</b> sits in the path without anyone having set it up. Hotels and some internet providers use them, for example to show a login page.

A <b>gateway</b> is the general word for a device that connects two worlds, for example two networks or two protocols.

### Worked example: a tiny reverse proxy

```py
import http.server, threading, urllib.request, itertools

class App(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = f"I am {self.server.name}, asked by {self.headers.get('X-Forwarded-For', self.client_address[0])}".encode()
        self.send_response(200); self.send_header("Content-Length", len(body)); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass
def start(handler, name=""):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler); s.name = name
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s

apps = itertools.cycle([start(App, "app-1"), start(App, "app-2")])
class Proxy(App):
    def do_GET(self):
        app = next(apps)                                        # take turns
        req = urllib.request.Request(f"http://127.0.0.1:{app.server_port}{self.path}", headers={"X-Forwarded-For": "203.0.113.7"})
        body = urllib.request.urlopen(req, timeout=2).read()
        self.send_response(200); self.send_header("Content-Length", len(body)); self.end_headers(); self.wfile.write(body)

front = start(Proxy)
for _ in range(3): print(urllib.request.urlopen(f"http://127.0.0.1:{front.server_port}/").read().decode())
```

Output:

```text
I am app-1, asked by 203.0.113.7
I am app-2, asked by 203.0.113.7
I am app-1, asked by 203.0.113.7
```

The visitor always calls the same address and gets different servers.

Note the header `X-Forwarded-For`. The app sees only the proxy's address, so the proxy has to write down who really asked. (The address in the example is made up.) Anyone can invent such a header, so believe it only when it comes from your own proxy.

---

## NAT: one address for the whole house

Your laptop has a private address such as `192.168.1.20`, which means nothing on the internet. Your router has one public address. It rewrites every packet on its way out and remembers what it did.

![The router keeps a list so that answers find their way back](cs-nat-table.svg)

```py
class Nat:
    def __init__(self, public): self.public, self.table, self.next = public, {}, 40001
    def out(self, src, sport, dst, dport):
        key = (src, sport, dst, dport)
        if key not in self.table.values(): self.table[self.next] = key; self.next += 1
        p = next(k for k, v in self.table.items() if v == key)
        return f"{self.public}:{p} -> {dst}:{dport}"
    def back(self, src, sport, port):
        e = self.table.get(port)
        return f"to {e[0]}:{e[1]}" if e and e[2:] == (src, sport) else "dropped, nobody asked for this"
n = Nat("198.51.100.4")
print(n.out("192.168.1.20", 51000, "93.184.216.34", 443))
print(n.out("192.168.1.31", 51000, "93.184.216.34", 443))          # same port, other laptop
print("answer to 40002 goes", n.back("93.184.216.34", 443, 40002))
print("a stranger knocks on 40001:", n.back("203.0.113.99", 443, 40001))
```

Output:

```text
198.51.100.4:40001 -> 93.184.216.34:443
198.51.100.4:40002 -> 93.184.216.34:443
answer to 40002 goes to 192.168.1.31:51000
a stranger knocks on 40001: dropped, nobody asked for this
```

Two things follow:

- <b>Nobody can start a conversation with your laptop from outside.</b> There is no entry in the list. That is useful protection, though not meant as such, and a nuisance for video calls and games. Those use helper servers so that both sides start talking at the same time.
- <b>The list forgets.</b> A connection that is silent for some minutes loses its entry. It then looks open and is dead. Long-lived connections therefore send a small sign of life now and then.

In the cloud a <b>NAT gateway</b> does the same for private servers: they may call out, nobody may call in: [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network).

---

## Firewalls: who may pass?

A firewall is a list of rules, checked from top to bottom. The first match decides. The last rule should be "refuse everything else".

```py
import ipaddress
rules = [("allow", "0.0.0.0/0", 443, "the website"), ("allow", "10.0.0.0/8", 22, "technicians from inside"),
         ("allow", "10.0.2.0/24", 5432, "only the app servers reach the database"), ("deny", "0.0.0.0/0", None, "everything else")]
def check(src, port):
    for action, net, p, why in rules:
        if ipaddress.ip_address(src) in ipaddress.ip_network(net) and p in (None, port): return f"{action:<5} ({why})"
for src, port in (("203.0.113.9", 443), ("203.0.113.9", 22), ("10.0.2.14", 5432), ("10.0.9.9", 5432)): print(f"{src:<12} port {port:<5} {check(src, port)}")
```

Output:

```text
203.0.113.9  port 443   allow (the website)
203.0.113.9  port 22    deny  (everything else)
10.0.2.14    port 5432  allow (only the app servers reach the database)
10.0.9.9     port 5432  deny  (everything else)
```

- <b>Stateless</b> firewalls judge every packet alone. You must allow the answers separately.
- <b>Stateful</b> firewalls remember conversations, so answers to an allowed request pass by themselves. Almost all modern ones do this.
- A <b>web application firewall</b> (WAF) reads the HTTP request and looks for attacks: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them).

Refuse politely or keep silent? A firewall that <b>rejects</b> answers "no", and the caller sees "connection refused" at once. One that <b>drops</b> says nothing, and the caller waits for a timeout.

---

## VPN

A <b>virtual private network</b> packs your packets into encrypted packets and sends them to a machine that unpacks them there. To the network behind it, you appear to be inside. Companies use it for remote staff and to connect offices.

A VPN hides your traffic from the café's Wi-Fi. It does not make you invisible: the VPN operator now sees what the café could see before.

---

## Common mistakes

- <b>Using the proxy's address as the user's address</b> in logs and limits. Suddenly all users look like one.
- <b>Trusting `X-Forwarded-For` from anywhere.</b>
- <b>Taking NAT for a security plan.</b> It blocks calls from outside, but not a program inside that calls out.
- <b>Forgetting that a proxy has its own time limits.</b> If it gives up after 60 seconds, your long report never reaches the user.
- <b>Opening a port "just for a test"</b> and leaving it open.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a forward and a reverse proxy?

A forward proxy stands in front of clients and acts for them. A reverse proxy stands in front of servers and acts for them.
</toggle>

<toggle>
How can many devices share one public address?

The router gives each connection its own public port and keeps a list to translate the answers back.
</toggle>

<toggle>
Why does a connection die after a few idle minutes?

A NAT device or firewall in between has deleted its entry. Send keep-alive messages, or replace old connections in the pool.
</toggle>

<toggle>
How does a server behind a proxy learn the client's real address?

From a header that the proxy adds, `X-Forwarded-For` or `Forwarded`, or through the PROXY protocol for plain TCP. Accept it only from your own proxies.
</toggle>

<toggle>
Is a load balancer a reverse proxy?

Usually yes, one whose main job is to distribute requests. Some work lower down and only pass packets on.
</toggle>

---

## Interview cheatsheet

- Forward = for clients. Reverse = for servers.
- NAT = one public address, many private ones, a list of ports.
- Firewall = first match wins, refuse by default.
- "Refused" is an answer, silence is a drop.
- Read the real client address only from a proxy you own.

## Where this leads

- [Load balancer](/wiki/system-design/load-balancer): the reverse proxy as a design decision
- [Design Rate Limiter](/wiki/system-design/design-rate-limiter): counting per user needs the real address, not the proxy's
- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): security groups and network ACLs are stateful and stateless firewalls

Sources: [RFC 3022 on NAT](https://www.rfc-editor.org/rfc/rfc3022.html). The programs were run on one Linux machine with example addresses.
