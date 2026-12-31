---
title: "What Happens When You Open a Web Page"
slug: "what-happens-when-you-open-a-web-page"
section: "Networks & Security"
group: "The Web"
order: 3015
icon: "🌐"
cover: "https://images.unsplash.com/photo-1596405367208-63505402f113"
coverPosition: "50%"
---

<callout icon="🚀" color="blue_bg">
<b>You press Enter, and half a second later there is a page. In between, almost everything in this section takes part once.</b>

- Find the address (DNS), open a line (TCP), make it private (TLS), ask (HTTP), and then draw
- For the first visit to a far-away site, <b>waiting for round trips</b> usually takes longer than the work itself
- Every step can be skipped or shortened on the second visit, because someone kept a note
</callout>


<table-of-contents />

---

## In plain words

You want to order from a restaurant you have never tried.

1. You look up the phone number. (<b>DNS</b>)
2. You call, and someone picks up. (<b>TCP</b>)
3. You check that it really is the restaurant, and switch to a private line. (<b>TLS</b>)
4. You ask for the menu. (<b>HTTP request</b>)
5. The kitchen puts it together. (<b>Server</b>)
6. You receive it, notice that it mentions a price list and photos, and ask for those as well. (<b>More requests</b>)
7. You lay everything out on the table. (<b>Rendering</b>)

Next week you skip steps 1 and 3, because you saved the number and know the voice.

Where the comparison stops: you do this once per evening. Opening one modern page can mean dozens of such orders, to several restaurants at the same time.

---

## The whole trip on one page

![A first visit to a server 80 ms away, step by step](cs-page-timeline.svg)

The times are an example, calculated for a round trip of 80 ms. The proportions are typical, though: most of it is <b>waiting</b>.

---

## Step by step

### 1) Understanding what you typed

Is it an address or a search? <code>shop.example.com/items/17</code> has a dot and no spaces, so it is an address. The browser adds <code>https://</code>. If it knows from an earlier visit that this site insists on HTTPS (HSTS), it will not even try the unprotected way.

Then it checks its own store: do I have a fresh copy of this page? If so, the story ends here: [HTTP](/wiki/computer-science/http).

### 2) Finding the address

Browser cache, system cache, <code>hosts</code> file, resolver, and if necessary the trip from the root: [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book). The result is an IP address, for example <code>203.0.113.10</code>.

### 3) Getting out of the house

Your laptop compares: is that address on my own network? No. So the packet goes to the router. For that the laptop needs the router's hardware address, which it asks for with ARP: [The Data Link Layer: Frames, MAC Addresses and Error Checks](/wiki/computer-science/the-data-link-layer-frames-mac-addresses-and-error-checks). The router swaps your private address for its public one ([Proxies, NAT and Firewalls](/wiki/computer-science/proxies-nat-and-firewalls)) and passes the packet on, from network to network: [The Network Layer: IP, Subnets and Routing](/wiki/computer-science/the-network-layer-ip-subnets-and-routing).

### 4) Opening a connection

Three messages, one round trip: [The Transport Layer: TCP and UDP](/wiki/computer-science/the-transport-layer-tcp-and-udp).

### 5) Making it private

Another round trip for the TLS handshake. The browser checks the certificate, and both sides agree on a key: [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates).

### 6) Asking

```txt
GET /items/17 HTTP/2
host: shop.example.com
accept: text/html
accept-encoding: br, gzip
cookie: sid=RANDOM-ID
```

(This request is written out as an example. It was not run here.)

On the way down each layer packs its envelope around it: port, IP address, hardware address: [The OSI and TCP/IP Models](/wiki/computer-science/the-osi-and-tcp-ip-models).

### 7) On the server's side

The request rarely meets a single machine. A common arrangement:

![Flow diagram: Browser, Entrance: CDN or load balancer, Web server, Your application, Cache, Database](diagram:flow-0dbc90b04885.svg)

The envelope is opened layer by layer. The web server looks at the path and passes the request to the program that is responsible. That program checks the cookie, asks the database, and builds an answer: [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful).

### 8) The answer

A status, some headers and the HTML, usually compressed to a fraction of its size. A new TCP connection starts carefully, with about ten packets, roughly 14 KB. If the important part of your page fits in there, it arrives in the first go.

### 9) Drawing

![From text to pixels](cs-render-steps.svg)

- HTML is turned into a tree of elements, the <b>DOM</b>.
- CSS is turned into rules.
- Both together say what is visible and how it looks (<b>render tree</b>).
- <b>Layout</b> works out where everything goes and how large it is.
- <b>Paint</b> colours the pixels, and the layers are put together.

While reading, the browser finds links to styles, scripts and pictures and fetches those too, mostly over the same connection. Two of them can stop everything:

- <b>CSS blocks drawing.</b> Without styles the page would flash up naked first.
- <b>An ordinary <code>&lt;script&gt;</code> blocks reading.</b> It might change the page. Write <code>defer</code> to run it after the HTML has been read, or <code>async</code> to run it as soon as it arrives.

---

## Worked example: measure it

This program does by hand what the browser does, against a small HTTPS server on the same machine. The network is simulated by a proxy that delays everything by 40 ms in each direction.

```bash
cd $(mktemp -d)
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout k.pem -out c.pem -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost" -days 9 2>/dev/null
cat > trip.py <<'PY'
import asyncio, http.server, socket, ssl, threading, time
ONE_WAY = 0.040
class App(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def do_GET(self):
        time.sleep(0.030)                                   # the application thinks for 30 ms
        b = b"<h1>Tea</h1>" * 50; self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
web = http.server.ThreadingHTTPServer(("127.0.0.1", 0), App)
sc = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); sc.load_cert_chain("c.pem", "k.pem"); web.socket = sc.wrap_socket(web.socket, server_side=True)
threading.Thread(target=web.serve_forever, daemon=True).start()

async def pipe(r, w):                                       # hands on every piece 40 ms later
    loop = asyncio.get_running_loop()
    while data := await r.read(65536): loop.call_later(ONE_WAY, w.write, data)
    loop.call_later(ONE_WAY, w.close)
async def far(r, w):
    r2, w2 = await asyncio.open_connection("127.0.0.1", web.server_port)
    await asyncio.gather(pipe(r, w2), pipe(r2, w))
port = []
async def main():
    s = await asyncio.start_server(far, "127.0.0.1", 0); port.append(s.sockets[0].getsockname()[1]); await s.serve_forever()
threading.Thread(target=lambda: asyncio.run(main()), daemon=True).start()
while not port: time.sleep(0.01)

t0 = time.perf_counter(); last = [t0]
def lap(what): now = time.perf_counter(); print(f"{what:<34}{(now - last[0]) * 1000:6.0f} ms"); last[0] = now
socket.getaddrinfo("localhost", None); lap("name lookup (local)")
time.sleep(2 * ONE_WAY)                                     # stands for the TCP round trip, which a proxy cannot delay
s = socket.create_connection(("127.0.0.1", port[0])); lap("TCP handshake (round trip added)")
t = ssl.create_default_context(cafile="c.pem").wrap_socket(s, server_hostname="localhost"); lap(f"TLS handshake ({t.version()})")
def ask():
    t.sendall(b"GET / HTTP/1.1\r\nHost: localhost\r\n\r\n"); got = b""
    while got.count(b"</h1>") < 50: got += t.recv(65536)
ask(); lap("first request: travel + 30 ms work")
ask(); lap("second request, same connection")
print(f"{'everything':<34}{(time.perf_counter() - t0) * 1000:6.0f} ms")
PY
python3 trip.py
```

Output:

```text
name lookup (local)                    0 ms
TCP handshake (round trip added)      80 ms
TLS handshake (TLSv1.3)               82 ms
first request: travel + 30 ms work   112 ms
second request, same connection      111 ms
everything                           386 ms
```

Read the lines. The application needed 30 ms. The first answer still arrived only after about 275 ms, nine times as long, because two round trips were spent only on getting ready. The second request on the same connection pays for one round trip and the work.

Moving the server closer, or keeping the connection open, helps more here than making the application twice as quick.

---

## Why the second visit is quicker

| Step | What is remembered |
| --- | --- |
| DNS | The address, until its TTL runs out |
| TCP and TLS | The connection may still be open. TLS can resume an old session |
| Files | Pictures, styles and scripts in the browser's store, or a short "still valid" (304) |
| Server | The ready-made answer in a cache |

---

## Look for yourself

Open the developer tools of your browser (F12), choose <b>Network</b>, and load a page. Each line is a request. Click on one and look at <b>Timing</b>. You will find the steps from above with their real durations.

On the command line, <code>curl</code> prints the same. (Not run here, because the machine used for these examples has no open internet access. Try it on yours.)

```bash
curl -o /dev/null -s -w 'dns %{time_namelookup}  tcp %{time_connect}  tls %{time_appconnect}  first byte %{time_starttransfer}  total %{time_total}\n' https://example.com
```

---

## If the page does not open

| Message | Step that failed |
| --- | --- |
| Server not found | DNS |
| Connection timed out | Network, firewall, machine down |
| Connection refused | The machine is there, the program is not |
| Certificate warning | TLS |
| 404 | The path, or a wrong link |
| 502, 504 | The program behind the entrance |
| Empty white page | Often JavaScript. Look into the console |

The place where it fails tells you where to look. That is the practical use of knowing all these steps.

---

## Common mistakes

- <b>Optimising the server first</b> when 80% of the time is spent on the way or in the browser.
- <b>Loading many things from many different hosts.</b> Each new host costs DNS, TCP and TLS again.
- <b>Chains of redirects:</b> <code>http</code> → <code>https</code> → <code>www</code> → <code>/en</code>. Each one is at least a round trip.
- <b>Testing on a quick laptop and office fibre only.</b> Your users have phones.

---

## Deep dive (interview Q&A)

<toggle>
What happens when you type a URL and press Enter?

The browser checks its cache, finds the IP address through DNS, opens a TCP connection, does the TLS handshake and sends an HTTP request. The server side answers, perhaps through load balancer, application, cache and database. The browser reads the HTML, fetches styles, scripts and pictures, computes the layout and paints. Then offer to go deeper into any step.
</toggle>

<toggle>
How many round trips pass before the first byte of the page arrives?

With HTTPS over TCP and TLS 1.3: one for TCP, one for TLS, one for the request and answer, plus DNS if the name is not cached.
</toggle>

<toggle>
Which steps does a CDN shorten?

Mainly the round trips, because its server is close to you. It can also answer from its own store, so your server is not asked at all.
</toggle>

<toggle>
Why does the browser wait for CSS before it draws?

To avoid showing an unstyled page and then rearranging it.
</toggle>

<toggle>
The page is slow only for users abroad. What do you check?

The number of round trips and the distance: connection reuse, redirects, number of hosts, and whether static files come from a place near them.
</toggle>

---

## Interview cheatsheet

- DNS → TCP → TLS → HTTP → server → HTML → more requests → layout → paint.
- 1 + 1 + 1 round trips after DNS.
- CSS blocks drawing, scripts block reading.
- Second visit: notes everywhere.
- The error message names the step.

## Where this leads

- [Load balancer](/wiki/system-design/load-balancer): step 7 seen from the owner's side
- [Caching Fundamentals](/wiki/system-design/caching-fundamentals): how each of these steps is made unnecessary
- [Latency](/wiki/system-design/latency): counting the same steps for a whole design
- [How to Scale a System](/wiki/system-design/how-to-scale-a-system): what to do when a million people press Enter

Sources: [MDN on the evolution of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Evolution_of_HTTP), [RFC 8446 on TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446.html). The measurement was made on one machine with a simulated delay.
