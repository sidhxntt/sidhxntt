---
title: "Deploy on Your Laptop with Minikube"
slug: "deploy-on-your-laptop-with-minikube"
section: "Cloud & DevOps"
group: "Deployment Walkthroughs"
order: 6031
icon: "🧪"
cover: "https://images.unsplash.com/photo-1594787318286-3d835c1d207f"
coverPosition: "50%"
---

<callout icon="🧪" color="yellow_bg">
<b>Minikube is a complete Kubernetes on your laptop. Free of charge, broken in a second, new again in a minute. The best place to practise.</b>

- <code>minikube start</code>, <code>minikube image load</code>, <code>kubectl apply</code>, <code>minikube service</code>
- The cluster does <b>not</b> see your local images by itself. That is trap number one
- An address that the <b>browser</b> calls must work outside the cluster. That is trap number two
</callout>


<table-of-contents />

---

## In plain words

A <b>flight simulator</b>. The same instruments, the same switches, the same alarms as in the real cockpit. But if you crash, you press "restart". Nobody learns to fly in a full passenger aircraft.

Where the comparison stops: in the simulator there is no real weather. On a laptop there is only <b>one</b> computer in the cluster, no real load balancer and no real load. What fails there will certainly fail in reality. What works there <b>probably</b> works.

---

## Step 1: start

Needed: 2 processors, 2 GB of free memory, 20 GB of disk, and Docker. Install Minikube and <code>kubectl</code> (on a Mac <code>brew install minikube kubectl</code>), then:

```bash
minikube start
kubectl get nodes            # one computer, "Ready"
minikube dashboard           # a web page to look at it
```

(The commands were not run here, because the tools could not be installed on this test computer. They were checked against the documentation of Minikube 1.39 from September 2026. The files were checked with a validator.)

![A cluster in a container](cs-deploy-minikube-arch.svg)

Behind the scenes Minikube starts <b>one container</b> in Docker in which all of Kubernetes lives. That explains almost all the special features that now follow.

---

## Step 2: bring the images in

```bash
docker build -t notes-backend:1 ./backend
docker build -t notes-frontend:1 ./frontend
minikube image load notes-backend:1
minikube image load notes-frontend:1
minikube image ls | grep notes
```

<b>Trap number one.</b> The cluster has its own store. If you leave out <code>load</code>, it looks on Docker Hub, finds nothing there, and says <code>ImagePullBackOff</code>. And even <b>with</b> <code>load</code> it can go wrong, because of the label:

```py
def pull_policy(image, given=None):
    label = image.split(":")[1] if ":" in image else "latest"
    return given or ("Always" if label == "latest" else "IfNotPresent")
def start(image, loaded, given=None):
    p = pull_policy(image, given)
    if p == "Always": return p, "asks the internet -> ImagePullBackOff"
    return p, "starts" if image in loaded else ("asks the internet -> ImagePullBackOff" if p == "IfNotPresent" else "ErrImageNeverPull")
loaded = {"notes-backend:1", "notes-backend:latest"}
for img in ("notes-backend:latest", "notes-backend:1", "notes-frontend:1"): print(f"{img:<22}", *start(img, loaded), sep=" | ")
```

Output:

```text
notes-backend:latest   | Always | asks the internet -> ImagePullBackOff
notes-backend:1        | IfNotPresent | starts
notes-frontend:1       | IfNotPresent | asks the internet -> ImagePullBackOff
```

With <code>latest</code> Kubernetes <b>always</b> asks the internet. So use numbers, and with every change a new one.

---

## Step 3: the files

All in one folder <code>k8s/</code>. A namespace so that it can be cleared away in one go, the settings, the two programs:

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: notes
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: backend-config
  namespace: notes
data:
  LOG_LEVEL: info
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend
  namespace: notes
spec:
  replicas: 2
  selector:
    matchLabels: {app: backend}
  template:
    metadata:
      labels: {app: backend}
    spec:
      containers:
        - name: app
          image: notes-backend:1
          ports:
            - containerPort: 3000
          envFrom:
            - configMapRef: {name: backend-config}
          readinessProbe:
            httpGet: {path: /health, port: 3000}
          resources:
            requests: {cpu: 100m, memory: 128Mi}
            limits: {memory: 256Mi}
---
apiVersion: v1
kind: Service
metadata:
  name: backend
  namespace: notes
spec:
  selector: {app: backend}
  ports:
    - port: 80
      targetPort: 3000
```

The frontend is the same with other names. Passwords would go into a Secret, which you best create directly instead of in a file: <code>kubectl create secret generic … --from-env-file=…</code>.

```bash
kubernetes-validate --strict -k 1.37 all.yaml ingress.yaml 2>&1 | sed -E 's/^INFO +//; s/ against version 1.37//'
```

Output:

```text
all.yaml passed for resource namespace/notes
all.yaml passed for resource configmap/backend-config
all.yaml passed for resource deployment/backend
all.yaml passed for resource service/backend
ingress.yaml passed for resource ingress/notes
```

What is in such files, line by line: [Kubernetes YAML Files, Line by Line](/wiki/computer-science/kubernetes-yaml-files-line-by-line).

```bash
kubectl apply -f k8s/                              # the whole folder at once
kubectl config set-context --current --namespace=notes      # from now on always this drawer
kubectl get pods -w
```

If the namespace does not exist yet when the others are created, there is an error on the first attempt. Simply apply again, or name the files <code>00-namespace.yaml</code>, <code>10-…</code>.

---

## Step 4: getting in

There is no cloud here that provides a load balancer. A service of the type <code>LoadBalancer</code> therefore stays at <code>&lt;pending&gt;</code> for ever. Three ways:

| Way | Command | Good for |
| --- | --- | --- |
| Direct wire | <code>kubectl port-forward svc/backend 8080:80</code> | Having a quick look |
| Minikube opens it | <code>minikube service backend --url</code> | Services of the type NodePort |
| Tunnel | <code>minikube tunnel</code> (leave it running) | LoadBalancer and Ingress as in reality |

### With one front door for everything

```bash
minikube addons enable ingress
```

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: notes
  namespace: notes
spec:
  rules:
    - host: notes.local
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service: {name: backend, port: {number: 80}}
          - path: /
            pathType: Prefix
            backend:
              service: {name: frontend, port: {number: 80}}
```

With the line <code>127.0.0.1 notes.local</code> in <code>/etc/hosts</code> and a running <code>minikube tunnel</code>, <code>http://notes.local</code> opens in the browser. (On Linux the address from <code>minikube ip</code>, without a tunnel.)

The add-on uses <i>ingress-nginx</i>, which was retired in March 2026. For practising on a laptop that is acceptable. For a real cluster take a different controller: [How a Request Travels Through Kubernetes](/wiki/computer-science/how-a-request-travels-through-kubernetes).

---

## Trap number two: the address in the browser

In many instructions there is a ConfigMap with <code>NEXT_PUBLIC_API_URL: http://backend-service:5000</code>. It looks logical, and it fails for <b>two</b> reasons.

![The name only exists inside](cs-deploy-next-public.svg)

1. The browser is <b>outside</b> the cluster. There is no name <code>backend-service</code> there.
2. Everything beginning with <code>NEXT_PUBLIC_</code> is built <b>firmly into the JavaScript when building</b>. A ConfigMap that is read when starting comes too late.

The second reason, reproduced with a real build tool that works in the same way:

```bash
echo 'console.log("browser calls", process.env.NEXT_PUBLIC_API_URL)' > page.js
npx esbuild page.js --define:process.env.NEXT_PUBLIC_API_URL='"value-when-building"' --outfile=bundle.js --log-level=error
cat bundle.js; NEXT_PUBLIC_API_URL=value-when-starting node bundle.js
```

Output:

```text
console.log("browser calls", "value-when-building");
browser calls value-when-building
```

The solution is simple: let the browser call the <b>path</b> <code>/api</code>, without a computer name. The Ingress brings it to the backend. That works on the laptop, in the test environment and in production, with the same image.

---

## Playing around

This is what a simulator is for. Destroy something and watch it recover:

```bash
kubectl delete pod -l app=backend                  # all gone. And now: kubectl get pods
kubectl set image deployment/backend app=notes-backend:99      # does not exist
kubectl rollout status deployment/backend          # hangs, but the old ones carry on
kubectl rollout undo deployment/backend
kubectl scale deployment backend --replicas=5
minikube addons enable metrics-server && kubectl top pods
```

And if something is stuck: <code>kubectl describe pod …</code>, the lines at the very bottom.

---

## Tidying up

| Command | Effect |
| --- | --- |
| <code>kubectl delete namespace notes</code> | Your app is gone, the cluster stays |
| <code>minikube stop</code> | Pause, everything is kept |
| <code>minikube delete</code> | Everything gone, ready for a new start |

---

## Alternatives

- <b>kind</b> (Kubernetes in Docker): very light, several "computers" possible. Popular in pipelines.
- <b>k3d</b>: runs k3s, a slim Kubernetes, in Docker.
- <b>Docker Desktop:</b> Kubernetes can be switched on with one tick.

The files are the same everywhere. That is what is nice about it.

---

## Common mistakes

- <b><code>image load</code> forgotten</b>, or label <code>latest</code>.
- <b>Changed the image but not the number.</b> Then the old one goes on running.
- <b>Waiting for an address with <code>LoadBalancer</code></b> without a tunnel.
- <b>Cluster names in the browser.</b>
- <b>Too little memory.</b> <code>minikube start --memory=4g --cpus=4</code>.
- <b>Using it as a server.</b> It is meant for practising.

---

## Deep dive (interview Q&A)

<toggle>
What is Minikube?

A tool that runs a complete Kubernetes cluster, usually with one node, on your own computer.
</toggle>

<toggle>
Why ImagePullBackOff although the image exists locally?

The cluster has its own image store. The image has to be loaded there, and the pull policy must not be Always.
</toggle>

<toggle>
When is imagePullPolicy Always the default?

If the image has the label latest or none at all. Otherwise IfNotPresent.
</toggle>

<toggle>
Why does a LoadBalancer service stay pending?

Because there is no cloud provider that could create a load balancer. minikube tunnel steps in.
</toggle>

<toggle>
Why does NEXT_PUBLIC_ not work with a ConfigMap?

Such variables are replaced in the code during the build. When the container starts, the code is already finished.
</toggle>

<toggle>
What is different from a real cluster?

One node, no failure of zones, no real load balancer, simple storage, little load.
</toggle>

---

## Interview cheatsheet

- start, image load, apply, service or tunnel.
- Numbers instead of latest.
- Browser = outside.
- describe → events.
- delete, start again.

## Where this leads

- [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture): the ideas
- [Kubernetes YAML Files, Line by Line](/wiki/computer-science/kubernetes-yaml-files-line-by-line): the files
- [Deploy with EKS](/wiki/computer-science/deploy-with-eks): the same files, for real
- [Docker](/wiki/computer-science/docker): building the images

Sources: [Minikube, start](https://minikube.sigs.k8s.io/docs/start/), [bringing images in](https://minikube.sigs.k8s.io/docs/handbook/pushing/), [getting access](https://minikube.sigs.k8s.io/docs/handbook/accessing/), [Next.js, environment variables](https://nextjs.org/docs/app/guides/environment-variables).
