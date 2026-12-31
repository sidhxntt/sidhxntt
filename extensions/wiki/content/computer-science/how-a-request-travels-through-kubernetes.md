---
title: "How a Request Travels Through Kubernetes"
slug: "how-a-request-travels-through-kubernetes"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6022
icon: "🛣️"
cover: "https://images.unsplash.com/photo-1544657540-cbc0bc8087b3"
coverPosition: "50%"
---

<callout icon="🛣️" color="green_bg">
<b>From the browser to your program there are five doors: name, load balancer, Ingress or Gateway, Service, Pod. If something does not work, you go through them one by one.</b>

- <b>Ingress / Gateway</b> decides by <b>address and path</b>. <b>Service</b> decides <b>which copy</b>
- ConfigMap, Secret and Deployment are <b>not</b> on the way. They only prepare the pod
- The popular <b>ingress-nginx</b> has been retired since March 2026. New: <b>Gateway API</b>
</callout>


<table-of-contents />

---

## In plain words

You visit somebody in a large <b>office building</b>.

1. In the phone book you look up the address: <b>DNS</b>.
2. You come to the <b>main entrance</b>: the load balancer.
3. <b>Reception</b> asks: "To which company?" "Shop, second floor, accounts." That is <b>Ingress</b> or <b>Gateway</b>. It knows the house rules: which name and which path leads where.
4. On the floor there is a <b>secretary</b> who knows which clerks are in today and sends you to one: the <b>Service</b>.
5. The <b>clerk</b> deals with your matter: the <b>Pod</b>.

Where the comparison stops: the secretary does not exist as a person. A service is only a <b>rule</b> in the network of every computer. That is why it can not break down.

---

## The whole way

![Five doors, and what stands beside them](cs-k8s-request-path.svg)

| Step | What happens | Who |
| --- | --- | --- |
| 1 | <code>shop.example.com</code> → address of the load balancer | DNS ([DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book)) |
| 2 | Take the connection and pass it into the cluster | Load balancer of the cloud |
| 3 | Decrypt HTTPS, look at name and path, choose the service | Ingress controller or Gateway |
| 4 | Service → one ready pod | kube-proxy, or the network plugin |
| 5 | <code>targetPort</code> → the program | Pod |
| 6 | The answer goes back the same way | |

Many controllers skip step 4: they fetch the list of the pods themselves and send directly there. Then they can keep a visitor on the same pod or count more exactly.

What does <b>not</b> lie on the way: the <b>Deployment</b> (it only ensures that pods exist), <b>ConfigMap</b> and <b>Secret</b> (read on starting), the <b>volume</b> (read by the program when needed). In many pictures they look like stations. They are not.

---

## Door 3: name and path

The rule as a file. First the old way, <b>Ingress</b>:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: traefik        # which controller should take care of it
  tls:
    - hosts: [shop.example.com]
      secretName: shop-tls
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: api
                port:
                  number: 80
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port:
                  number: 80
```

The new way, <b>Gateway API</b>. The front door (Gateway) belongs to the operations team, the signpost (HTTPRoute) to the team of the application:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop
spec:
  parentRefs:
    - name: main-entrance          # the Gateway
  hostnames:
    - shop.example.com
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /api
      backendRefs:
        - name: api
          port: 80
          weight: 90
        - name: api-new            # 10% go to the new version
          port: 80
          weight: 10
    - backendRefs:
        - name: web
          port: 80
```

<b>An Ingress alone does nothing.</b> It is only a wish. You also need a <b>controller</b> that fulfils it. For years that was mostly <i>ingress-nginx</i>. It was retired in March 2026 and gets no more security updates. The Ingress <b>format</b> remains, other controllers (Traefik, HAProxy, the ones of the clouds) still understand it. For new things the Kubernetes project recommends the Gateway API.

How a path is matched is subtle. <code>Prefix</code> compares <b>whole sections</b>, not letters, and the longest hit wins:

```py
rules = [("Prefix", "/api", "api"), ("Exact", "/api/health", "health"), ("Prefix", "/", "web")]
def matches(kind, rule, path):
    if kind == "Exact": return path == rule
    a, b = [x for x in rule.split("/") if x], [x for x in path.split("/") if x]; return b[:len(a)] == a
def choose(path): return max((r for r in rules if matches(r[0], r[1], path)), key=lambda r: (len(r[1]), r[0] == "Exact"))[2]
for p in ("/", "/api", "/api/orders", "/apis", "/api/health", "/about"): print(f"{p:<13} -> {choose(p)}")
```

Output:

```text
/             -> web
/api          -> api
/api/orders   -> api
/apis         -> web
/api/health   -> health
/about        -> web
```

<code>/apis</code> does <b>not</b> go to the api service, although it starts with the same letters.

---

## Door 4: which copy?

A service has an address behind which <b>no computer</b> stands. When a packet for it sets off, the computer it is on rewrites the target to a real pod. The list of pods is called <b>EndpointSlice</b>. Only those that are <b>ready</b> are on it:

```py
import random; random.seed(5)
from collections import Counter
pods = [{"ip": "10.1.0.4", "app": "shop", "ready": True}, {"ip": "10.1.2.9", "app": "shop", "ready": True}, {"ip": "10.1.1.7", "app": "shop", "ready": False}, {"ip": "10.1.3.3", "app": "mail", "ready": True}]
def endpoints(selector): return [p["ip"] for p in pods if p["app"] == selector and p["ready"]]
print("behind 'shop':", endpoints("shop")); print("300 connections:", dict(Counter(random.choice(endpoints("shop")) for _ in range(300))))
pods[2]["ready"] = True; print("third one becomes ready:", len(endpoints("shop"))); print("typing mistake 'shpo':", endpoints("shpo"), "-> 503 or timeout")
```

Output:

```text
behind 'shop': ['10.1.0.4', '10.1.2.9']
300 connections: {'10.1.2.9': 168, '10.1.0.4': 132}
third one becomes ready: 3
typing mistake 'shpo': [] -> 503 or timeout
```

Attention: it distributes <b>connections</b>, not requests. With HTTP/2 and gRPC <b>one</b> connection carries everything, for hours. Then one pod has all the work and the others are bored. A solution is a proxy that understands requests (Gateway, service mesh).

### The three ports

<code>port</code> (service) → <code>targetPort</code> (pod) → the port on which the program really <b>listens</b>. The third one is in no file. If the program listens on 3000 and 8080 is written everywhere, all the files are correct and nothing works.

---

## Saying goodbye without broken plates

When a pod is to stop, two things happen <b>at the same time</b>: it gets the signal to end, and it is taken off the list. Until the news of the list has reached every computer, a second or two pass. In that time requests still arrive, at a program that is already closed:

```py
def requests_lost(news_takes, pause_before_stop, finishes_work, per_second=50, one_takes=.2):
    late = max(0, news_takes - pause_before_stop) * per_second
    cut_off = 0 if finishes_work else per_second * one_takes
    return round(late + cut_off)
print("stops at once:                          ", requests_lost(2, 0, False), "errors per pod"); print("finishes what it has started:           ", requests_lost(2, 0, True), "errors per pod")
print("waits 5 s first, then finishes its work:", requests_lost(2, 5, True), "errors per pod")
```

Output:

```text
stops at once:                           110 errors per pod
finishes what it has started:            100 errors per pod
waits 5 s first, then finishes its work: 0 errors per pod
```

So: a short wait before the end (<code>preStop</code> with <code>sleep: 5</code>), and the program finishes started work when it gets SIGTERM ([Docker](/wiki/computer-science/docker)). After 30 seconds Kubernetes pulls the plug.

---

## Looking for the mistake: from the inside out

![Start at the pod](cs-k8s-debug.svg)

| Step | Question | Command |
| --- | --- | --- |
| 1 | Is the pod running and ready? | <code>kubectl get pods</code> |
| 2 | Does the program answer? | <code>kubectl port-forward pod/shop-abc 8080:8080</code> |
| 3 | Does the service know it? | <code>kubectl get endpointslices -l kubernetes.io/service-name=shop</code> |
| 4 | Does the service answer inside? | <code>kubectl run t --rm -it --image=curlimages/curl -- curl http://shop</code> |
| 5 | Has the rule been accepted? | <code>kubectl describe ingress shop</code> or <code>httproute shop</code> |
| 6 | Does the name lead to the right address? | <code>dig shop.example.com</code> |

And what the error number tells you:

| Error | Means mostly |
| --- | --- |
| <b>404</b> from the controller | No rule fits this name or path |
| <b>502</b> | Pod reached, but nobody is listening or it hung up: wrong port |
| <b>503</b> | No ready pod behind the service |
| <b>504</b> | Pod is too slow |
| Certificate error | Wrong or missing TLS secret |

---

## Common mistakes

- <b>Ingress without a controller.</b> Nothing happens, not even an error.
- <b>Copying examples with <code>nginx.ingress…</code> annotations.</b> They only apply to that one, retired controller.
- <b>A LoadBalancer service per application.</b> Each one costs money. One entrance is enough for all.
- <b>No readiness check</b>: visitors reach pods that are still starting.
- <b>Expecting a pod address to stay the same.</b>
- <b>Forgetting that every pod may talk to every other one</b> by default. NetworkPolicies restrict that.

---

## Deep dive (interview Q&A)

<toggle>
Describe the way of a request in Kubernetes.

DNS, load balancer, Ingress controller or Gateway, Service, a ready pod, and back.
</toggle>

<toggle>
What is the difference between a Service and an Ingress?

A Service distributes connections to pods at the network level. An Ingress decides on HTTP level by host and path between services.
</toggle>

<toggle>
What does kube-proxy do?

It writes rules into the kernel of each node that rewrite the service address to a pod address. The packets do not run through it.
</toggle>

<toggle>
What is the advantage of the Gateway API?

Separated roles, weights, headers and other protocols are part of the standard instead of annotations of single vendors.
</toggle>

<toggle>
Why does gRPC load one pod only?

Because a Service distributes connections, and gRPC keeps one connection open. Distribution per request is needed.
</toggle>

<toggle>
How do you avoid errors during an update?

Readiness check, short preStop pause, tidy ending on SIGTERM, enough time to finish.
</toggle>

<toggle>
You see 503. What do you check first?

Whether there are ready endpoints behind the service: labels, readiness, crashes.
</toggle>

---

## Interview cheatsheet

- DNS → LB → Gateway → Service → Pod.
- Service = rule, not a machine.
- Only ready pods.
- Connections, not requests.
- 502 port, 503 no pods, 504 slow.
- Debug from the inside out.

## Where this leads

- [Kubernetes YAML Files, Line by Line](/wiki/computer-science/kubernetes-yaml-files-line-by-line): the files for it
- [What Happens When You Open a Web Page](/wiki/computer-science/what-happens-when-you-open-a-web-page): what happens before door 1
- [Proxies, NAT and Firewalls](/wiki/computer-science/proxies-nat-and-firewalls): rewriting addresses
- [Load balancer](/wiki/system-design/load-balancer): distributing in general

Sources: [Kubernetes, Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/), [Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/), [end of ingress-nginx](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/). Commands were not run here. The examples are models in Python.
