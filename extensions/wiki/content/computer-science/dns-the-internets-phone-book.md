---
title: "DNS: The Internet's Phone Book"
slug: "dns-the-internets-phone-book"
section: "Networks & Security"
group: "The Web"
order: 3010
icon: "📖"
cover: "https://images.unsplash.com/photo-1537045084691-3557e880b31e"
coverPosition: "50%"
---

<callout icon="📒" color="blue_bg">
<b>DNS turns a name that people can remember into an address that machines can use.</b>

- No single server knows all names. The work is split into a tree: root, then <code>.com</code>, then <code>example.com</code>
- Answers are remembered at every step for a limited time, the <b>TTL</b>
- That memory makes it quick, and it is also the reason that a change takes a while to reach everybody
</callout>


<table-of-contents />

---

## In plain words

You want to visit your friend Meera, and you only know her name. You ask at the town hall: "I do not know her, but she lives in the north district, ask there." The district office says: "She is in Rose Street, ask the caretaker." The caretaker knows the exact door.

Three questions, and nobody needed a list of every person in the country.

You write the door number on a note. Next time you go straight there. The note says "valid until Friday", because people move.

Where the comparison stops: you make this trip yourself. On the internet a helper, the <b>resolver</b>, makes it for you and shares its notes with thousands of other people.

---

## Reading a name

Read a domain name from <b>right to left</b>. Each dot is one level down.

![The name is a path through a tree](cs-dns-tree.svg)

- <b>Root:</b> an invisible dot at the very end. It knows who runs <code>.com</code>, <code>.org</code>, <code>.in</code>.
- <b>Top-level domain</b> (TLD): <code>.com</code>. It knows who is responsible for <code>example.com</code>.
- <b>Domain:</b> <code>example.com</code>, which someone rents by the year from a <b>registrar</b>.
- <b>Subdomain:</b> <code>shop.example.com</code>. The owner can make as many as they like.

---

## The journey of a question

![Flow diagram: Your computer, Resolver, Root server, .com server, example.com server](diagram:flow-0d5bc3d7c115.svg)

Two different kinds of server appear here:

- The <b>resolver</b> does the running about. Your provider runs one, and public ones are at <code>1.1.1.1</code> and <code>8.8.8.8</code>.
- The <b>authoritative</b> server holds the real answer for its own domain and nothing else.

Most questions never travel this far. Several memories are checked first: the browser, your operating system, the resolver. Only if all of them have forgotten does the full trip happen.

### Worked example: build the whole tree

Four small servers, each knowing only its own part, and a resolver that asks its way down and takes notes.

```py
servers = {                                   # each one knows only who to ask next, or its own answers
    "root":        {"com.": ("ask", "com-server")},
    "com-server":  {"example.com.": ("ask", "example-server")},
    "example-server": {"example.com.": ("A", "203.0.113.10", 300),
                       "shop.example.com.": ("CNAME", "example.com.", 300)},
}
notes, clock, trips = {}, 0, 0

def ask(server, name):
    """the longest matching ending wins"""
    known = [n for n in servers[server] if name == n or name.endswith("." + n)]
    return servers[server][max(known, key=len)] if known else None

def resolve(name, show=True):
    global trips
    if name in notes and notes[name][1] > clock:
        if show: print(f"  {name} from my notes, still valid for {notes[name][1] - clock} s")
        return notes[name][0]
    server = "root"
    while True:
        trips += 1; answer = ask(server, name)
        if show: print(f"  asked {server:<15} -> {answer}")
        if answer is None: return None
        if answer[0] == "ask": server = answer[1]; continue
        kind, value, ttl = answer
        if kind == "CNAME": value = resolve(value, show)
        notes[name] = (value, clock + ttl); return value

print("first time:");  print("  =", resolve("shop.example.com."), "|", trips, "questions")
clock = 100; trips = 0
print("100 s later:"); print("  =", resolve("shop.example.com."), "|", trips, "questions")
servers["example-server"]["example.com."] = ("A", "198.51.100.77", 300)     # the shop moves
clock = 250; print("moved, but at 250 s:", resolve("shop.example.com.", False), "(old address)")
clock = 301; print("at 301 s:", resolve("shop.example.com.", False), "(new address)")
```

Output:

```text
first time:
  asked root            -> ('ask', 'com-server')
  asked com-server      -> ('ask', 'example-server')
  asked example-server  -> ('CNAME', 'example.com.', 300)
  asked root            -> ('ask', 'com-server')
  asked com-server      -> ('ask', 'example-server')
  asked example-server  -> ('A', '203.0.113.10', 300)
  = 203.0.113.10 | 6 questions
100 s later:
  shop.example.com. from my notes, still valid for 200 s
  = 203.0.113.10 | 0 questions
moved, but at 250 s: 203.0.113.10 (old address)
at 301 s: 198.51.100.77 (new address)
```

The model starts at the root again for the second name. A real resolver has also noted who runs <code>.com</code> and <code>example.com</code>, so it goes straight there.

The last two lines show the most common DNS surprise. The owner changed the record, and visitors went to the old address until their notes expired.

---

## What can be stored under a name

| Record | Holds | Example of use |
| --- | --- | --- |
| A | An IPv4 address | The web server |
| AAAA | An IPv6 address | The same, for IPv6 |
| CNAME | Another name: "look over there" | <code>www</code> points to a hosting company |
| MX | The mail server for this domain | Where emails to you are delivered |
| TXT | Free text | Proof of ownership, rules against forged emails |
| NS | The name servers in charge | Handing a domain to a DNS provider |
| SOA | Administration data of the zone | Serial number, contact |
| SRV | Host <b>and port</b> of a service | Some chat and phone systems |
| PTR | The name for an address, the other way round | Checking mail servers |

<callout icon="⚠️" color="yellow_bg">
<b>A CNAME must be alone.</b> A name with a CNAME cannot have other records. The bare domain (<code>example.com</code>) always has NS and SOA records, so it cannot have a CNAME. Many DNS providers offer their own workaround, called ALIAS, ANAME or flattening.
</callout>


### One name, several addresses

A name can have many A records. The server mixes their order, and clients spread out over them. That is the simplest form of sharing load. It is blind, though: DNS does not notice when one of the machines is dead, unless the provider checks them.

Large services go further and give different answers to different people, for example the nearest data centre.

---

## Choosing a TTL

| TTL | Good | Bad |
| --- | --- | --- |
| Long (a day) | Quick, and visitors barely notice if your DNS fails | Changes take up to a day |
| Short (a minute) | You can move quickly | More questions, more waiting |

The usual trick before a move: lower the TTL some days <b>ahead</b>, move, check, and raise it again. Lowering it on the day itself does nothing for people who still hold the old note.

---

## How the question travels

DNS questions normally use <b>UDP port 53</b>: one small packet out, one back, no handshake: [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp). TCP is used when an answer is too large for one packet, and when servers copy a whole zone from each other.

Classic DNS is not encrypted. Everyone on the way can read which names you look up. Two newer methods hide it: DNS over TLS and DNS over HTTPS.

It is also easy to forge. <b>DNSSEC</b> adds signatures to the records, so that a resolver can check that they are genuine. It does not hide anything. It proves something: [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures).

---

## When it breaks

If DNS fails, your servers can be in perfect health and nobody finds them. So DNS is one of the first things to check. An old joke among engineers: "It's not DNS. There's no way it's DNS. It was DNS."

| You see | It means |
| --- | --- |
| <code>NXDOMAIN</code> | This name does not exist. A typing error, or not created yet |
| <code>SERVFAIL</code> | The resolver could not get an answer |
| Works for you, not for a colleague | Different caches |
| Works by IP address, not by name | DNS problem, not a network problem |

Commands to try: <code>dig example.com</code>, <code>dig example.com MX</code>, and <code>dig +trace example.com</code>, which shows the whole trip from the root.

"Does not exist" is remembered too. If you look up a name <b>before</b> creating it, you may have to wait until that negative note expires.

Your computer also has a private list that is checked before DNS, the <code>hosts</code> file:

```bash
grep -m1 localhost /etc/hosts
python3 -c "import socket; print('localhost is', socket.gethostbyname('localhost'))"
```

Output:

```text
127.0.0.1 localhost
localhost is 127.0.0.1
```

---

## Common mistakes

- <b>"DNS changes need 48 hours to spread."</b> Nothing spreads. Old notes expire, and that takes as long as the TTL you chose.
- <b>Forgetting to renew the domain.</b> It has happened to very large companies.
- <b>Looking up the address once at the start of a program</b> and keeping it for ever. When the other side moves, you do not notice.
- <b>Leaving a CNAME that points to a hosting account you gave up.</b> Someone else can take that account over and speaks under your name.

---

## Deep dive (interview Q&A)

<toggle>
What happens when you look up a name?

The browser, the operating system and the resolver check their caches. If nobody knows, the resolver asks a root server, then the TLD server, then the authoritative server, stores the answer for its TTL and passes it on.
</toggle>

<toggle>
What is the difference between a resolver and an authoritative server?

The authoritative server holds the original records for a domain. The resolver holds none. It asks around for you and remembers the answers.
</toggle>

<toggle>
A record or CNAME?

An A record gives an address. A CNAME gives another name, which has to be looked up as well. Use a CNAME when somebody else controls the address and may change it.
</toggle>

<toggle>
Why does DNS use UDP?

One question and one answer fit into two packets. A TCP handshake would double the time. If the answer is too big, TCP is used.
</toggle>

<toggle>
How would you move a website without downtime?

Lower the TTL well in advance, run both servers, change the record, wait until the old server gets no more visitors, then switch it off.
</toggle>

---

## Interview cheatsheet

- Name → address. Root → TLD → authoritative.
- Resolver asks, authoritative knows.
- A, AAAA, CNAME, MX, TXT, NS.
- Changes take as long as the TTL.
- UDP 53, TCP for large answers.

## Where this leads

- [Load balancer](/wiki/system-design/load-balancer): DNS decides which entrance a user comes through, the load balancer what happens behind it
- [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery): sending users to a healthy region by changing DNS answers
- [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery): service discovery is the same question asked between your own services
- [What Happens When You Open a Web Page](/wiki/computer-science/what-happens-when-you-open-a-web-page): DNS as the first step of every visit

Sources: [Cloudflare on DNS records](https://www.cloudflare.com/learning/dns/dns-records/), [MDN on DNS](https://developer.mozilla.org/en-US/docs/Glossary/DNS). The resolver in the example is a model that runs without a network.
