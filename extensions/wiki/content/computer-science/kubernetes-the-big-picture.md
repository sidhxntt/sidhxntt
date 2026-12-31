---
title: "Kubernetes: The Big Picture"
slug: "kubernetes-the-big-picture"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6020
icon: "☸️"
cover: "https://images.unsplash.com/photo-1780761926987-79fe0f92be08"
coverPosition: "50%"
---

<callout icon="☸️" color="blue_bg">
<b>You tell Kubernetes what you want to have: "three copies of this, always." It compares that with what is there, again and again, and repairs the difference.</b>

- <b>Desired state</b> instead of commands. That is the whole idea, everything else is vocabulary
- <b>Pod</b> = one running copy. <b>Deployment</b> = "always this many of them". <b>Service</b> = one fixed address for all
- Good for many services on many computers. For one small website far too much
</callout>


<table-of-contents />

---

## In plain words

Think of a <b>thermostat</b>. You do not say "heating on for 12 minutes". You say <b>21 degrees</b>. The thermostat measures, compares, and switches on or off. If somebody opens the window, it reacts by itself.

Kubernetes is a thermostat for programs. You say: "<b>three copies of the shop, version 1.4.</b>" It looks: are there two? Start one. Are there four? Stop one. Has a computer burnt down with one copy on it? Start a new one elsewhere. At three in the morning too, without calling you.

Where the comparison stops: a thermostat has one number. Here you describe hundreds of things in files. And Kubernetes does exactly what is written there, even if it is nonsense.

(The name is Greek for "helmsman". <b>K8s</b> = K, 8 letters, s.)

---

## The loop

![Compare, repair, start again](cs-k8s-loop.svg)

Here is the idea in a few lines:

```py
import itertools
desired = {"shop": ("1.4", 3)}; running = []; number = itertools.count(1)
def loop_once():
    for app, (version, n) in desired.items():
        for p in [p for p in running if p[0] == app and not p[3]]: running.remove(p); print(f"    {p[1]} is dead -> cleared away")
        mine = [p for p in running if p[0] == app]
        for _ in range(n - len(mine)): p = [app, f"{app}-{next(number)}", version, True]; running.append(p); print(f"    too few -> start {p[1]}")
        for p in mine[n:]: running.remove(p); print(f"    too many -> stop {p[1]}")
def show(what): print(what); loop_once(); print("    now running:", [p[1] for p in running])
show("first start"); running[1][3] = False; show("one crashes"); desired["shop"] = ("1.4", 2); show("you now want 2"); show("nothing has happened")
```

Output:

```text
first start
    too few -> start shop-1
    too few -> start shop-2
    too few -> start shop-3
    now running: ['shop-1', 'shop-2', 'shop-3']
one crashes
    shop-2 is dead -> cleared away
    too few -> start shop-4
    now running: ['shop-1', 'shop-3', 'shop-4']
you now want 2
    too many -> stop shop-4
    now running: ['shop-1', 'shop-3']
nothing has happened
    now running: ['shop-1', 'shop-3']
```

There are dozens of such loops, each for one kind of thing. They are called <b>controllers</b>. Because they only compare, it does not matter whether they missed something. The next round puts it right.

---

## What it consists of

![Head office and workshops](cs-k8s-architecture.svg)

A <b>cluster</b> = many computers that look like one.

| Control plane (head office) | Task |
| --- | --- |
| <b>API server</b> | The only counter. Everything and everyone talks to it |
| <b>etcd</b> | The filing cabinet: the desired state and the last known actual state. If it is lost, everything is lost |
| <b>Scheduler</b> | On which computer does a new pod fit? |
| <b>Controller manager</b> | The loops |

| On every node (workshop) | Task |
| --- | --- |
| <b>kubelet</b> | The foreman. Starts containers, checks whether they are alive, reports |
| <b>Container runtime</b> | Runs the containers. Usually <b>containerd</b> |
| <b>kube-proxy</b> | Distributes requests to a service among its pods |

(Old texts name Docker as the runtime. That was removed in version 1.24 in 2022. Your Docker images run nevertheless: [Docker](/wiki/computer-science/docker).)

If the head office fails, the running programs go on running. Only nothing is repaired or changed any more.

---

## The most important words

| Word | In everyday language |
| --- | --- |
| <b>Pod</b> | The smallest unit: one container, or a few that belong tightly together. Has its own address, and gets a new one every time it is replaced |
| <b>Deployment</b> | "Always 3 of these." Also exchanges versions step by step |
| <b>ReplicaSet</b> | What the Deployment uses for that. You rarely touch it |
| <b>Service</b> | A fixed name and address in front of changing pods |
| <b>Ingress</b>, <b>Gateway</b> | The front door from outside: which address goes to which service |
| <b>ConfigMap</b> | Settings |
| <b>Secret</b> | Passwords. Attention: see below |
| <b>PersistentVolumeClaim</b> | "I need 10 GB that stay" |
| <b>StatefulSet</b> | Like a Deployment, but each pod has a fixed name and its own disk. For databases |
| <b>DaemonSet</b> | Exactly one on every computer, for example for collecting logs |
| <b>Job</b>, <b>CronJob</b> | Run once, or on a timetable |
| <b>Namespace</b> | A drawer for things that belong together |

How these are written: [Kubernetes YAML Files, Line by Line](/wiki/computer-science/kubernetes-yaml-files-line-by-line). How a request gets through them: [How a Request Travels Through Kubernetes](/wiki/computer-science/how-a-request-travels-through-kubernetes).

### Four kinds of service

- <b>ClusterIP</b> (default): only reachable inside.
- <b>NodePort:</b> additionally on a port of every computer (30000 to 32767).
- <b>LoadBalancer:</b> the cloud provides a load balancer.
- <b>Headless:</b> no shared address, the name gives all pod addresses. For databases, where it matters which one you talk to.

---

## Who gets which computer?

Each pod states what it needs (<b>requests</b>) and what it may take at most (<b>limits</b>). The scheduler looks for a computer on which the <b>requests</b> still fit:

```py
nodes = {"node-1": [4.0, 8.0], "node-2": [4.0, 8.0], "node-3": [2.0, 4.0]}
pods = [("db", 2, 6), ("shop-1", 1, 2), ("shop-2", 1, 2), ("shop-3", 1, 2), ("report", 3, 2), ("search", 2, 3)]
placed = {}
for name, cpu, gb in pods:
    fits = [n for n, (c, g) in nodes.items() if c >= cpu and g >= gb]
    if not fits: print(f"{name:<8} Pending: does not fit anywhere"); continue
    best = max(fits, key=lambda n: (-sum(p.startswith(name.split('-')[0]) for p in placed if placed[p] == n), nodes[n][0] + nodes[n][1] / 2))     # spread, then the emptiest
    nodes[best][0] -= cpu; nodes[best][1] -= gb; placed[name] = best; print(f"{name:<8} -> {best}")
print("left over:", {n: f"{c:g} CPU, {g:g} GB" for n, (c, g) in nodes.items()})
```

Output:

```text
db       -> node-1
shop-1   -> node-2
shop-2   -> node-3
shop-3   -> node-1
report   -> node-2
search   Pending: does not fit anywhere
left over: {'node-1': '1 CPU, 0 GB', 'node-2': '0 CPU, 4 GB', 'node-3': '1 CPU, 2 GB'}
```

At the end 2 processors and 6 GB are free, and <i>search</i> wants only 2 and 3. Yet it does not fit, because the free space lies scattered over three computers. That is a <b>Pending</b> pod, the most frequent question of beginners.

- <b>Too much memory used</b> (over the limit) → the container is killed: <code>OOMKilled</code>.
- <b>Too much processor</b> → it is only slowed down.
- <b>No requests given</b> → the scheduler is flying blind, and one pod can starve all the others.

---

## Alive? Ready?

| Check | Question | If not |
| --- | --- | --- |
| <b>startupProbe</b> | Has it finished starting? | The others wait |
| <b>livenessProbe</b> | Is it still alive? | <b>Restart</b> |
| <b>readinessProbe</b> | May visitors come? | It gets no requests, but is <b>not</b> restarted |

The most dangerous mistake: asking for the <b>database</b> in the liveness check. If the database is away for a moment, Kubernetes restarts <b>all</b> copies of a healthy program, again and again. The database belongs in the readiness check at most.

---

## A new version without a break

```py
def rolling(n, surge, broken=False):
    old, new = n, 0; print(f"  old {old}, new {new}")
    for _ in range(20):
        starting = min(surge, n - new, n + surge - old - new)
        if starting <= 0 or broken: print(f"  {surge} new one started, does not become ready -> stop. The {old} old ones carry on"); return
        new += starting; old = max(0, n - new); print(f"  old {old}, new {new}")
        if new == n: print("  finished, never fewer than", n, "ready"); return
print("good version:"); rolling(3, 1); print("broken version:"); rolling(3, 1, broken=True)
```

Output:

```text
good version:
  old 3, new 0
  old 2, new 1
  old 1, new 2
  old 0, new 3
  finished, never fewer than 3 ready
broken version:
  old 3, new 0
  1 new one started, does not become ready -> stop. The 3 old ones carry on
```

This <b>rolling update</b> only works if there is a <b>readiness check</b>. Without it, Kubernetes believes everything that has started is healthy, and replaces all the good ones with broken ones. Back again: <code>kubectl rollout undo deployment/shop</code>.

The comparison with other ways of releasing: [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

### Growing

- <b>HPA</b> (Horizontal Pod Autoscaler): more pods, for example above 60% processor.
- <b>Cluster Autoscaler</b>, <b>Karpenter</b>: more computers, if pods find no place.
- Changing a pod's processor and memory <b>while it is running</b> has been possible since version 1.35 (December 2025).

---

## kubectl: talking to it

| Command | For |
| --- | --- |
| <code>kubectl get pods -o wide</code> | What is running, and where? |
| <code>kubectl get all -n shop</code> | The usual things in one namespace. (Not really everything: ConfigMaps, Secrets and Ingress are missing) |
| <code>kubectl apply -f shop.yaml</code> | "This is how I want it" |
| <code>kubectl diff -f shop.yaml</code> | What would change? |
| <code>kubectl describe pod shop-abc</code> | Everything about it. The <b>events</b> are at the bottom, usually with the reason |
| <code>kubectl logs shop-abc --previous</code> | What did the last one say before it crashed? |
| <code>kubectl exec -it shop-abc -- sh</code> | Go in |
| <code>kubectl port-forward svc/shop 8080:80</code> | Bring it to your laptop for a moment |
| <code>kubectl rollout status deployment/shop</code> | Is the new version there? |

### When something is not running

| State | Usual cause |
| --- | --- |
| <b>Pending</b> | No room, or the disk is not available |
| <b>ImagePullBackOff</b> | Typing mistake in the image name, or no access |
| <b>CrashLoopBackOff</b> | The program ends straight away. Look in <code>logs --previous</code> |
| <b>CreateContainerConfigError</b> | ConfigMap or Secret is missing |
| <b>Running, but 0/1</b> | The readiness check fails |

To try it out at home there is <b>Minikube</b>, a cluster on your laptop: [Deploy on Your Laptop with Minikube](/wiki/computer-science/deploy-on-your-laptop-with-minikube).

---

## Two popular misunderstandings

- <b>"Secrets are encrypted."</b> They are only written in <b>Base64</b>, a different spelling, which anyone can read back. They are protected by permissions (RBAC), encryption of etcd (to be switched on), or an external store.
- <b>"If I change a ConfigMap, the program notices."</b> Only if it is mounted as a <b>file</b>, after about a minute, and if the program reads the file again. Values handed over as <b>environment variables</b> only change with a restart.

---

## Do I need Kubernetes?

| Rather yes | Rather no |
| --- | --- |
| Dozens of services, several teams | One application, one database |
| Several clouds or your own data centre | Nobody who can look after it |
| Tools from this world are wanted | A server with Compose is enough: [Deploy on EC2 with Docker Compose](/wiki/computer-science/deploy-on-ec2-with-docker-compose) |

Anyone who wants containers without the head office takes ECS or a similar service: [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate).

---

## Common mistakes

- <b>No requests and limits.</b>
- <b>Liveness check depends on other services.</b>
- <b>Database in Kubernetes, because everything is there.</b> Possible, but demanding. A managed one is usually calmer.
- <b>Changes by <code>kubectl edit</code>.</b> Nobody knows of them, the next deployment overwrites them.
- <b>Only one copy.</b> Then every update means a break.
- <b>Kubernetes for a blog.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is a pod?

The smallest unit that can be started: one or several containers with a shared network and storage. Pods are disposable.
</toggle>

<toggle>
What does the control plane consist of?

API server, etcd, scheduler, controller manager, and the cloud controller manager in clouds.
</toggle>

<toggle>
What is the difference between a Deployment and a StatefulSet?

A Deployment treats all pods as interchangeable. A StatefulSet gives each a fixed name, a fixed order and its own storage.
</toggle>

<toggle>
What is the difference between liveness and readiness?

Liveness failed: restart. Readiness failed: no more requests, but it keeps running.
</toggle>

<toggle>
What happens if a node fails?

Its heartbeat is missing, it is marked as NotReady, and after some minutes its pods are recreated on other nodes.
</toggle>

<toggle>
What is the difference between requests and limits?

Requests are reserved and decide the placement. Limits are the upper boundary while running.
</toggle>

<toggle>
Are Kubernetes Secrets safe?

Only Base64-coded by default. You need RBAC, encryption at rest or an external secret store.
</toggle>

---

## Interview cheatsheet

- Desired state + loop.
- API server, etcd, scheduler, controllers. Kubelet, runtime, proxy.
- Pod → ReplicaSet → Deployment. Service in front.
- Requests place, limits brake.
- describe, logs --previous.
- Base64 is not encryption.

## Where this leads

- [Kubernetes YAML Files, Line by Line](/wiki/computer-science/kubernetes-yaml-files-line-by-line): the files line by line
- [How a Request Travels Through Kubernetes](/wiki/computer-science/how-a-request-travels-through-kubernetes): from the browser to the pod
- [Docker](/wiki/computer-science/docker): what is in the pods
- [Consensus](/wiki/system-design/consensus): how etcd agrees with itself

Sources: [Kubernetes, components](https://kubernetes.io/docs/concepts/overview/components/), [probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/), [version 1.35](https://kubernetes.io/blog/2025/12/17/kubernetes-v1-35-release/). The commands were not run here. The examples are models in Python.
