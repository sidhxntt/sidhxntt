---
title: "Load balancer"
slug: "load-balancer"
section: "Fundamentals"
group: "Scaling Services"
order: 2020
icon: "⚖️"
cover: "https://images.unsplash.com/photo-1583156340160-7867f31285d5"
coverPosition: "50%"
---

<callout icon="⚖️" color="blue_bg">
**A load balancer gives many servers one address.** Auto scaling decides how many servers stand behind it.

- Spread the work, so no server drowns while another sits idle
- Stop sending traffic to servers that are broken
- Add and remove servers without clients noticing
</callout>

<table-of-contents />

---

## What it really does

Clients talk to the balancer. For each request it picks a healthy server, passes the request on and returns the answer. While it is in the middle, it can also end the HTTPS connection, limit abusive clients and record timings.

### Layer 4 or layer 7?

| | Layer 4 | Layer 7 |
| --- | --- | --- |
| Looks at | IP addresses and ports | The full HTTP request |
| Can decide by | Connection | Path, host, header, cookie |
| Cost per request | Very low | Higher, it has to read the request |
| Fits | Databases, games, huge traffic | Web apps, APIs, gRPC |
| Examples | AWS NLB, HAProxy in TCP mode | AWS ALB, Nginx, Envoy |

<callout icon="🔌" color="yellow_bg">
<b>Long connections fool layer 4.</b> gRPC and HTTP/2 send many requests over one connection. A layer 4 balancer places that connection once, and every request in it lands on the same server. Use layer 7, or balance in the client.
</callout>

---

## Choosing the next server

![](sd-lb-algorithms.svg)

| Method | Good when | Watch out for |
| --- | --- | --- |
| Round robin | Requests cost about the same | Keeps feeding a server that has become slow |
| Weighted round robin | Servers differ in size | Someone has to keep the weights correct |
| Least connections | Some requests take much longer | A new, empty server gets flooded at first |
| Least response time | Servers slow down for hidden reasons | A server that fails fast looks like the best one |
| Two random choices | Many balancers, each with its own view | Slightly worse than knowing everything |
| Hash of a key | The same user or URL should hit the same cache | One popular key overloads one server |

### Does the choice matter?

At low load, hardly. Near full load, a lot. This is a small simulation where every request takes a random time:

![](sd-lb-simulation.svg)

Look at <b>two random choices</b>. Checking just two servers removes most of the bad waits you get with pure luck. That is why it is popular when many balancers work side by side and none of them sees the full picture.

<toggle>
The simulation, if you want to change the numbers

```py
import heapq, random

def simulate(policy, servers=20, load=0.9, requests=200_000, seed=7):
    """Each server handles one request at a time; the rest queue. Returns p50, p99 wait."""
    rng = random.Random(seed)
    queue, done, waits, now, turn = [0] * servers, [], [], 0.0, 0
    free_at = [0.0] * servers
    for _ in range(requests):
        now += rng.expovariate(servers * load)          # next arrival
        while done and done[0][0] <= now:               # finish what is due
            queue[heapq.heappop(done)[1]] -= 1
        if policy == "round robin":
            s, turn = turn, (turn + 1) % servers
        elif policy == "random":
            s = rng.randrange(servers)
        elif policy == "two choices":
            a, b = rng.sample(range(servers), 2)
            s = a if queue[a] <= queue[b] else b
        else:                                           # least connections
            low = min(queue)
            s = rng.choice([i for i, q in enumerate(queue) if q == low])
        start = max(now, free_at[s])
        free_at[s] = start + rng.expovariate(1.0)       # service time, mean 1
        queue[s] += 1
        heapq.heappush(done, (free_at[s], s))
        waits.append(start - now)
    waits.sort()
    return waits[len(waits) // 2], waits[int(len(waits) * 0.99)]

for p in ("random", "round robin", "two choices", "least connections"):
    p50, p99 = simulate(p)
    print(f"{p:18} p50 {p50:5.2f}   p99 {p99:5.2f}")
```
</toggle>

---

## Knowing who is healthy

| Check | How | Weak spot |
| --- | --- | --- |
| Active | Ask <code>/healthz</code> every few seconds | Up to a few seconds of errors before it notices |
| Passive | Count failures of real requests | Real users pay for the discovery |

Use both where you can. Open source Nginx has only the passive kind.

- <b>Keep the check shallow.</b> If <code>/healthz</code> also tests the database, one database hiccup marks every server as dead at the same moment.
- <b>Need several failures</b> before removing a server, and several successes before letting it back.
- <b>If every server looks unhealthy, suspect the check.</b> Many balancers then send traffic to all of them, which beats serving nobody.
- <b>Retry with care.</b> Repeating a <code>GET</code> is fine. Repeating a payment is not: [Idempotency](/wiki/system-design/idempotency).

---

## The balancer can fail too

![](sd-lb-redundant-pair.svg)

One balancer is a single point of failure with a nice name. The usual fixes:

1. <b>A pair with a shared address.</b> The standby takes over when the heartbeat stops.
2. <b>A managed balancer</b> from your cloud, which already runs in several zones.
3. <b>Several regions,</b> with DNS or anycast sending each user to a nearby one: [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery).

### Sticky sessions

Pinning a user to one server works until that server dies and takes the session with it. It also blocks even spreading and slows down scaling in. Keep sessions in a shared store such as <b>Redis</b> and let any server answer.

---

## Build one: Nginx in front of three servers

You need Docker. Put these three files in one folder.

<b>app.py</b>, a tiny server that says its own name:

```py
import os, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NAME = os.environ.get("NAME", "app")
DELAY = float(os.environ.get("DELAY", "0"))

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        time.sleep(DELAY)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(f"hello from {NAME}\n".encode())

    def log_message(self, *args):
        pass

ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8000"))), Handler).serve_forever()
```

<b>nginx.conf</b>, the balancer:

```nginx
events {}

http {
  upstream app {
    # least_conn;                 # step 3: uncomment this line
    server app1:8000 max_fails=2 fail_timeout=5s;
    server app2:8000 max_fails=2 fail_timeout=5s;
    server app3:8000 max_fails=2 fail_timeout=5s;
  }

  server {
    listen 80;
    location / {
      proxy_pass http://app;
      proxy_connect_timeout 1s;
      proxy_next_upstream error timeout;
    }
  }
}
```

<b>compose.yaml</b>, which starts everything. The third server is slow on purpose:

```yaml
x-app: &app
  image: python:3.13-alpine
  command: python /app.py
  volumes: ["./app.py:/app.py:ro"]

services:
  app1: { <<: *app, environment: { NAME: app1 } }
  app2: { <<: *app, environment: { NAME: app2 } }
  app3: { <<: *app, environment: { NAME: app3, DELAY: "0.3" } }   # the slow one
  lb:
    image: nginx:stable-alpine
    ports: ["8080:80"]
    volumes: ["./nginx.conf:/etc/nginx/nginx.conf:ro"]
    depends_on: [app1, app2, app3]
```

### Step 1: watch it take turns

```bash
docker compose up -d
for i in 1 2 3 4 5 6; do curl -s localhost:8080; done
```

You should see app1, app2, app3, then the same again. That is round robin.

### Step 2: put it under pressure

```bash
time (seq 300 | xargs -P 20 -I{} curl -s localhost:8080 | sort | uniq -c)
```

Each server gets about 100 requests, even though app3 is far slower. Everyone ends up waiting for app3.

### Step 3: let it look before it chooses

Remove the <code>#</code> in front of <code>least_conn;</code>, then:

```bash
docker compose restart lb
time (seq 300 | xargs -P 20 -I{} curl -s localhost:8080 | sort | uniq -c)
```

| In a test run | app1 | app2 | app3 (slow) | Total time |
| --- | --- | --- | --- | --- |
| Round robin | 100 | 100 | 100 | 1.8 s |
| Least connections | 145 | 146 | 9 | 0.9 s |

Same servers, one line of config, half the time.

### Step 4: break something

```bash
docker compose stop app2
for i in 1 2 3 4 5 6; do curl -s -w ' %{http_code}\n' localhost:8080; done
```

Every answer is still 200. Nginx fails to reach app2, tries the next server, and after two failures leaves app2 alone for five seconds. One request may take a second longer, because that is the connect timeout.

Clean up with <code>docker compose down</code>.

---

## Auto scaling

Spreading traffic does not help when there are too few servers. Buying enough for the busiest hour of the year wastes money every other hour. Auto scaling moves the number up and down.

![Flow diagram: Measure, Far from the target?, Start servers, Warm up, pass health check, Join the balancer, Drain one server, then stop it](diagram:flow-e1f05130c24f.svg)

### The settings that matter

| Setting | Meaning | Common mistake |
| --- | --- | --- |
| Minimum | Never fewer than this | Set to 1, so one crash is an outage |
| Maximum | Never more than this | Set so low that the peak hits it, or so high that a bug empties your budget |
| Target | Keep the metric near this value | 90% CPU, which leaves no room while new servers start |
| Cooldown | Wait between changes | Too short, and the count bounces up and down |
| Template | What a new server looks like | Installs software at boot, so it takes minutes to be ready |

### How many servers?

Target tracking keeps one number near a goal:

<callout icon="🧮" color="gray_bg">
<code>servers needed = round up (servers now × metric now ÷ target)</code>

10 servers at 75% CPU with a target of 50% need <code>10 × 75 ÷ 50 = 15</code>.
</callout>

### Pick a metric that follows the work

| Workload | Scale on |
| --- | --- |
| Web servers that calculate a lot | CPU |
| APIs that mostly wait for other services | Requests in progress per server |
| Queue workers | Age of the oldest message, or messages per worker |
| Model serving | Queue depth: [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale) |

A server waiting on a slow database shows low CPU while its users suffer. CPU would tell you to remove servers at exactly the wrong time.

### It always reacts late

![](sd-lb-scaling-lag.svg)

- <b>Known peaks,</b> such as a sale or Monday morning: scale on a schedule, before they start
- <b>Regular daily waves:</b> predictive scaling learns the pattern
- <b>Surprises:</b> keep spare room, and shed or queue the extra load. For the extreme case see [Design a Flash Sale](/wiki/system-design/design-a-flash-sale-inventory-system)

<b>Scale out quickly, scale in slowly.</b> An extra server for ten minutes is cheap. Removing one too early causes the next incident.

### Removing a server politely

1. The balancer stops sending it new requests
2. Requests already running get time to finish (draining)
3. The server shuts down

Skip step 2 and users see random errors on every scale-in and every deploy.

### Beyond web servers

| What | How it grows |
| --- | --- |
| Database reads | More read replicas. Writes do not scale this way |
| Serverless functions | One instance per request or small group, started for you |
| Kubernetes pods | The Horizontal Pod Autoscaler, plus something that adds machines |
| Virtual machines | AWS Auto Scaling groups, Azure Virtual Machine Scale Sets, Google managed instance groups |

---

## Deep dive (interview Q&A)

<toggle>
You doubled the app servers and it got slower. Why?

The bottleneck moved. More servers open more database connections, and the database is now overloaded. Use a connection pool or proxy, add caching, and set the maximum with the database in mind.
</toggle>

<toggle>
Least connections, but one server gets all the errors. What is going on?

A broken server that answers "500" in a millisecond always has the fewest open connections, so it keeps winning. Count errors as failures and remove the server.
</toggle>

<toggle>
Several balancers run least connections. Is that still accurate?

Each one counts only its own connections, so they can all choose the same "quiet" server at once. Two random choices avoids the herd. The same happens inside Nginx: worker processes count separately unless the upstream has a shared <code>zone</code>.
</toggle>

<toggle>
Where does HTTPS end?

Usually at the balancer, so certificates live in one place and it can read the request. Encrypt the inner hop again when the network is shared or the data is sensitive.
</toggle>

<toggle>
Load balancer, reverse proxy or API gateway?

A reverse proxy stands in front of servers. A load balancer is one that chooses between several. An API gateway adds API concerns such as keys, quotas and request changes: [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization).
</toggle>

<toggle>
How do you balance traffic between services inside the system?

Either a balancer per service, or the caller chooses from a list of healthy addresses itself. A service mesh does the second one for you in a small proxy next to each service.
</toggle>

---

## Interview cheatsheet

- Say what you balance on and <b>why</b>: "least connections, because request times vary a lot".
- "Stateless servers behind the balancer, sessions in a shared store."
- "The balancer itself runs as a pair, or managed across zones."
- "Scale out fast, scale in slowly, and drain before stopping."
- "Auto scaling handles growth. Spare room handles spikes."
- Next: [Read-Write Separation & CQRS](/wiki/system-design/read-write-separation-cqrs), [Consistent Hashing](/wiki/system-design/consistent-hashing)

Sources: [Nginx upstream module](https://nginx.org/en/docs/http/ngx_http_upstream_module.html), [Kubernetes Horizontal Pod Autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/)
