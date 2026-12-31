---
title: "Deploy with EKS"
slug: "deploy-with-eks"
section: "Cloud & DevOps"
group: "Deployment Walkthroughs"
order: 6030
icon: "⛵"
cover: "https://images.unsplash.com/photo-1780600300103-fe7f38fa698e"
coverPosition: "50%"
---

<callout icon="⛵" color="blue_bg">
<b>EKS is Kubernetes in which AWS runs the head office. You write the same files as everywhere, and an address on the internet comes out.</b>

- Cluster with <code>eksctl</code> and <b>Auto Mode</b>: no computers to look after yourself
- Only the <b>front door</b> is AWS-specific. Everything else also runs on your laptop
- About <b>$73 a month</b> before anything is running. Delete it after practising
</callout>


<table-of-contents />

---

## In plain words

Kubernetes yourself is like an <b>airport with its own control tower</b>. EKS rents you the tower with staff. You still have to file flight plans in the international format (the YAML files), and you decide what flies.

If you only want to get from A to B, take a taxi: [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate).

Where the comparison stops: at an airport the planes are all different. Here identical ones take off by the dozen, and nobody minds if one disappears.

You should know what a pod, a Deployment and a Service are: [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture).

---

## What we build

![Head office at AWS, computers in your account](cs-deploy-eks-arch.svg)

(Commands not run here, checked against the AWS documentation in December 2026. The files were checked with a validator for Kubernetes 1.37.)

---

## Step 1: the tools

<code>aws</code>, <code>kubectl</code>, <code>eksctl</code> and Docker. All of them exist for Mac, Windows and Linux. Sign in to AWS with a role that may create clusters.

---

## Step 2: the cluster

```bash
eksctl create cluster --name notes --region eu-central-1 --enable-auto-mode
aws eks update-kubeconfig --name notes --region eu-central-1
kubectl get nodes          # may be empty: computers only come when there is something to do
```

This takes about 15 minutes. <code>eksctl</code> also creates network, subnets and roles.

With <b>Auto Mode</b> AWS chooses and starts the computers, puts a new system on them regularly, and takes care of disks and load balancers. For this there is a small surcharge on the price of the computers.

### Why old instructions get stuck here

There it says <code>--node-type t2.micro --nodes 2</code>, because that was once free. In EKS every pod needs its own address in the network, and small computers have few:

```py
def max_pods(cards, addresses): return cards * (addresses - 1) + 2
system = 4                                                                    # roughly: network, proxy, and usually two for name resolution on one of the nodes
for name, cards, addr in (("t2.micro", 2, 2), ("t3.small", 3, 4), ("t3.medium", 3, 6), ("m5.large", 3, 10)):
    m = max_pods(cards, addr); print(f"{name:<10} at most {m:>2} pods, for you about {max(0, m - system):>2} to {m - 2}")
```

Output:

```text
t2.micro   at most  4 pods, for you about  0 to 2
t3.small   at most 11 pods, for you about  7 to 9
t3.medium  at most 17 pods, for you about 13 to 15
m5.large   at most 29 pods, for you about 25 to 27
```

Four pods, and two to four of them are already taken by Kubernetes itself. Your own then hang in <b>Pending</b> with the message <code>Too many pods</code>. So at least <code>t3.medium</code>, or Auto Mode, which chooses suitable ones.

---

## Step 3: images into ECR

Exactly as with ECS: [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate), step 2. With the commit as a label, not <code>latest</code>. The computers of the cluster may fetch from ECR of the same account by their role.

---

## Step 4: the files

One file per part. Backend, with everything that belongs to it:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend
spec:
  replicas: 2
  selector:
    matchLabels: {app: backend}
  template:
    metadata:
      labels: {app: backend}
    spec:
      topologySpreadConstraints:        # spread over the zones
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: ScheduleAnyway
          labelSelector:
            matchLabels: {app: backend}
      containers:
        - name: app
          image: 123456789012.dkr.ecr.eu-central-1.amazonaws.com/notes-backend:a1b2c3d
          ports:
            - containerPort: 3000
          readinessProbe:
            httpGet: {path: /health, port: 3000}
          resources:
            requests: {cpu: 250m, memory: 256Mi}
            limits: {memory: 512Mi}
---
apiVersion: v1
kind: Service
metadata:
  name: backend
spec:
  selector: {app: backend}
  ports:
    - port: 80
      targetPort: 3000
```

The frontend looks the same with other names. Now the front door, the only part that is specific to AWS:

```yaml
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: alb
spec:
  controller: eks.amazonaws.com/alb
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: notes
  annotations:
    alb.ingress.kubernetes.io/scheme: internet-facing
    alb.ingress.kubernetes.io/target-type: ip
spec:
  ingressClassName: alb
  rules:
    - http:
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

Checked:

```bash
kubernetes-validate --strict -k 1.37 backend.yaml door.yaml 2>&1 | sed -E 's/^INFO +//; s/ against version 1.37//'
```

Output:

```text
backend.yaml passed for resource deployment/backend
backend.yaml passed for resource service/backend
door.yaml passed for resource ingressclass/alb
door.yaml passed for resource ingress/notes
```

Many instructions give the frontend a Service of the type <code>LoadBalancer</code> instead. That works too, but then every service gets its own load balancer, each of which costs money, and without HTTPS and paths.

---

## Step 5: off we go

```bash
kubectl apply -f backend.yaml -f frontend.yaml -f door.yaml
kubectl get pods -w                 # wait until 1/1 is there
kubectl get ingress notes           # after two or three minutes there is an address under ADDRESS
```

HTTPS: request a certificate in ACM and enter it in the settings of the IngressClass (<code>IngressClassParams</code>), then point your domain to the address.

---

## Permissions: two directions

- <b>Who may do something with the cluster?</b> People and pipelines are entered by <b>access entries</b> with an AWS role. (Formerly there was a file in the cluster called <code>aws-auth</code>, with which people regularly locked themselves out.)
- <b>What may the pods do in AWS?</b> With <b>EKS Pod Identity</b> a pod gets its own role. Never put keys into a Secret, and never give the whole computer all the rights.

---

## New version, back, grow

```bash
kubectl set image deployment/backend app=<registry>/notes-backend:<new-commit>
kubectl rollout status deployment/backend
kubectl rollout undo deployment/backend
kubectl autoscale deployment backend --cpu=60% --min=2 --max=10
```

Better than by hand: change the version in the file, commit, and let Argo CD or the pipeline apply it. Then what is in Git is what is running: [Kubernetes YAML Files, Line by Line](/wiki/computer-science/kubernetes-yaml-files-line-by-line).

If more pods are needed than there is room, Auto Mode adds a computer after a short time and takes it away again later.

---

## Two duties that ECS does not have

1. <b>Updates.</b> A Kubernetes version is supported in EKS for about 14 months. After that you pay six times as much for the head office ($0.60 instead of $0.10 an hour), until you update.
2. <b>Extensions.</b> Everything you install yourself with Helm (monitoring, certificates, …) you also have to update.

---

## What does it cost?

```py
hours = 730
parts = {"head office": .10 * hours, "2 computers t3.medium": 2 * .0416 * hours, "load balancer (assumption)": 20, "NAT gateway": .045 * hours}
for k, v in parts.items(): print(f"{k:<28}${v:>5.0f}")
print(f"{'a month, about':<28}${sum(parts.values()):>5.0f}   | on an old version: ${sum(parts.values()) + .5 * hours:.0f}")
```

Output:

```text
head office                 $   73
2 computers t3.medium       $   61
load balancer (assumption)  $   20
NAT gateway                 $   33
a month, about              $  187   | on an old version: $552
```

(List prices US East, without the surcharge for Auto Mode and without data transfer.)

### Tidying up, in the right order

```bash
kubectl delete -f door.yaml         # first the front door, otherwise the load balancer is left behind
kubectl delete pvc --all            # then the disks
eksctl delete cluster --name notes --region eu-central-1
```

If the load balancer still exists, it blocks the deletion of the network. Afterwards look in the console whether anything is still there.

---

## Common mistakes

- <b><code>t2.micro</code> as a node.</b>
- <b>One LoadBalancer per service.</b>
- <b>Label <code>latest</code>.</b> <code>kubectl apply</code> then sees no change and does nothing.
- <b>Cluster forgotten after practising.</b>
- <b>Database in the cluster</b>, although RDS is next door.
- <b>No requests.</b> Auto Mode plans according to them.
- <b>EKS for two containers.</b>

---

## Deep dive (interview Q&A)

<toggle>
What does AWS look after in EKS, and what do you?

AWS runs the control plane. With Auto Mode also nodes, disks and load balancing. You look after your workloads, permissions and version updates.
</toggle>

<toggle>
Why is the number of pods per node limited?

Each pod gets an address from the VPC, and a computer has only a certain number of network cards and addresses.
</toggle>

<toggle>
How does traffic get into the cluster?

An Ingress with the class alb creates an Application Load Balancer, which sends directly to the addresses of the pods.
</toggle>

<toggle>
How does a pod get AWS permissions?

Through EKS Pod Identity or IAM roles for service accounts, that is a role of its own with temporary credentials.
</toggle>

<toggle>
What happens when a version runs out of support?

It goes into extended support at a higher price, and at the end it is updated automatically.
</toggle>

<toggle>
When EKS and not ECS?

If Kubernetes is already used, its ecosystem is needed, or if portability matters.
</toggle>

---

## Interview cheatsheet

- eksctl … --enable-auto-mode.
- Pods per node = cards × (addresses − 1) + 2.
- One Ingress for everything.
- Pod Identity instead of keys.
- Delete the front door first.
- $0.10 an hour, always.

## Where this leads

- [Deploy on Your Laptop with Minikube](/wiki/computer-science/deploy-on-your-laptop-with-minikube): practise first, free of charge
- [How a Request Travels Through Kubernetes](/wiki/computer-science/how-a-request-travels-through-kubernetes): from the ALB to the pod
- [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate): EKS or ECS?
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): rolling out safely

Sources: [AWS, EKS Auto Mode with eksctl](https://docs.aws.amazon.com/eks/latest/userguide/automode-get-started-eksctl.html), [load balancer example](https://docs.aws.amazon.com/eks/latest/userguide/auto-elb-example.html), [pods per instance](https://docs.aws.amazon.com/eks/latest/userguide/choosing-instance-type.html).
