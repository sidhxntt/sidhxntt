---
title: "ECR, ECS, EKS and Fargate"
slug: "ecr-ecs-eks-and-fargate"
section: "Cloud & DevOps"
group: "AWS"
order: 6014
icon: "🚢"
cover: "https://images.unsplash.com/photo-1558877385-81a1c7e67d72"
coverPosition: "50%"
---

<callout icon="🚢" color="blue_bg">
<b>Four names, three questions. Where are the images kept (ECR)? Who decides what runs where (ECS or EKS)? Whose computers do they run on (Fargate or your own EC2)?</b>

- <b>ECR</b> = warehouse. <b>ECS / EKS</b> = harbour master. <b>Fargate / EC2</b> = the ship
- Without a special reason: <b>ECS on Fargate</b>
- <b>EKS</b> if you want Kubernetes. Then you also get its complexity
</callout>


<table-of-contents />

---

## In plain words

You want to ship goods in <b>containers</b>. (What a container is: [Docker](/wiki/computer-science/docker).)

- <b>ECR</b> (Elastic Container Registry) is the <b>warehouse</b> with the packed containers. You bring them there, and from there they are fetched.
- <b>ECS</b> (Elastic Container Service) is the <b>harbour master</b>. You tell him: "three of these must always be under way." He takes care of it. If one sinks, he sends a new one.
- <b>EKS</b> (Elastic Kubernetes Service) is another harbour master who works by the <b>international rule book</b>, Kubernetes. The book is thick, but it applies in every harbour in the world.
- <b>Fargate</b> is a <b>shipping company</b>. You book space, whose ship it is does not matter to you.
- <b>EC2</b> is <b>your own ship</b>. You can load it as full as you like, but you also do the painting.

Where the comparison stops: harbour masters do not start new containers within a minute because more customers are coming. These do.

---

## How the parts fit together

![Three questions, three layers](cs-containers-map.svg)

The way of a new version:

1. Build the image: <code>docker build</code>
2. Push it into <b>ECR</b>
3. Tell the <b>harbour master</b>: from now on version 1.4.2
4. He starts new containers, waits until they are healthy, and stops the old ones

The commands step by step: [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate) and [Deploy with EKS](/wiki/computer-science/deploy-with-eks).

---

## ECR: the warehouse

One <b>repository</b> per application, in it many versions. Important settings:

- <b>Tags immutable:</b> version 1.4.2 may not be overwritten. Otherwise nobody knows what is really running.
- <b>Scan on push:</b> looks for known security holes.
- <b>Clean up:</b> otherwise you pay for every build of the last three years.

```py
import boto3, json
from moto import mock_aws
with mock_aws():
    ecr = boto3.client("ecr")
    r = ecr.create_repository(repositoryName="shop/api", imageTagMutability="IMMUTABLE", imageScanningConfiguration={"scanOnPush": True})["repository"]
    print(r["repositoryUri"]); print(r["imageTagMutability"], "| scan on push:", r["imageScanningConfiguration"]["scanOnPush"])
    rule = {"rules": [{"rulePriority": 1, "description": "keep 20", "selection": {"tagStatus": "any", "countType": "imageCountMoreThan", "countNumber": 20}, "action": {"type": "expire"}}]}
    ecr.put_lifecycle_policy(repositoryName="shop/api", lifecyclePolicyText=json.dumps(rule))
    print(json.loads(ecr.get_lifecycle_policy(repositoryName="shop/api")["lifecyclePolicyText"])["rules"][0]["description"], "images, the older ones go")
```

Output:

```text
123456789012.dkr.ecr.eu-central-1.amazonaws.com/shop/api
IMMUTABLE | scan on push: True
keep 20 images, the older ones go
```

ECR lies in <b>one region</b>. (Copying to others is possible, but you have to switch it on.)

---

## ECS: four words

![Cluster, service, task, container](cs-ecs-words.svg)

| Word | Meaning |
| --- | --- |
| <b>Task definition</b> | The recipe: which image, how much processor and memory, which port, which role, where do the logs go. Every change is a new <b>revision</b> |
| <b>Task</b> | One running copy of the recipe. One or several containers that belong together |
| <b>Service</b> | "Always keep 3 of them running", with load balancer and automatic growth |
| <b>Cluster</b> | A named group in which all this runs |

A single <b>task</b> without a service suits jobs that end: a nightly report, a database change.

```py
import boto3
from moto import mock_aws
with mock_aws():
    ecs = boto3.client("ecs"); ecs.create_cluster(clusterName="shop")
    def recipe(version): return ecs.register_task_definition(family="api", requiresCompatibilities=["FARGATE"], networkMode="awsvpc", cpu="512", memory="1024",
        containerDefinitions=[{"name": "api", "image": f"123456789012.dkr.ecr.eu-central-1.amazonaws.com/shop/api:{version}", "portMappings": [{"containerPort": 8080}]}])["taskDefinition"]
    t = recipe("1.4.1"); ecs.create_service(cluster="shop", serviceName="api", taskDefinition="api", desiredCount=3, launchType="FARGATE")
    t = recipe("1.4.2"); s = ecs.update_service(cluster="shop", service="api", taskDefinition=f"api:{t['revision']}")["service"]
    print("recipe:", t["family"], "revision", t["revision"], "|", t["cpu"], "CPU units =", int(t["cpu"]) / 1024, "processor,", t["memory"], "MB"); print("service wants", s["desiredCount"], "of", s["taskDefinition"].split("/")[-1])
```

Output:

```text
recipe: api revision 2 | 512 CPU units = 0.5 processor, 1024 MB
service wants 3 of api:2
```

(1,024 CPU units = one processor.)

### Two roles that are always mixed up

- <b>Execution role:</b> for ECS itself. Fetch the image, write logs, read secrets at the start.
- <b>Task role:</b> for <b>your program</b>. For example reading from S3.

If starting fails with "CannotPullContainerError", it is the first one (or the network). If the program gets "AccessDenied", it is the second.

---

## EKS: Kubernetes, managed

What Kubernetes is and how it thinks: [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture). EKS takes the unpleasant part off you, the <b>control plane</b>: the servers that store the state and make the decisions, spread over several zones.

What remains with you: updating Kubernetes several times a year, extensions, network, permissions. For the computers underneath there are these ways:

- <b>Auto Mode:</b> AWS also takes care of computers, network and disks. Recommended for new clusters.
- <b>Managed node groups:</b> EC2 computers in your account, updates at the push of a button.
- <b>Fargate:</b> one small virtual machine per pod. Has restrictions, for instance no DaemonSets.
- <b>Self-managed:</b> everything yourself.

The control plane costs <b>$0.10 an hour</b>, about $73 a month, before the first container runs. On an old version that has fallen out of support, it is six times that.

---

## Fargate or your own computers?

![Whose computer is it?](cs-fargate-vs-ec2.svg)

| | Fargate | EC2 |
| --- | --- | --- |
| Pay for | What the container has <b>ordered</b>, by the second | The whole computer, full or empty |
| Updating the system | AWS | You |
| Separation | Each task in its own small virtual machine | Shared computer |
| Graphics card, special types | No | Yes |
| Cheaper with | Few or irregular loads | Many, evenly well-filled computers |

What it depends on is how well you <b>fill</b> your own computers:

```py
def fargate(tasks, cpu, gb): return tasks * 730 * (cpu * .04048 + gb * .004445)
tasks, cpu, gb = 24, .5, 1
print(f"24 tasks of 0.5 processor and 1 GB on Fargate: ${fargate(tasks, cpu, gb):.0f} a month")
machine = .0963 * 730                                                # 2 processors, 8 GB, on demand (assumption)
for filled in (1, .7, .4, .2): n = -(-tasks * cpu // (2 * filled)); print(f"  own computers filled to {filled:>4.0%}: {n:>4.0f} of them, ${n * machine:.0f}")
```

Output:

```text
24 tasks of 0.5 processor and 1 GB on Fargate: $432 a month
  own computers filled to 100%:    6 of them, $422
  own computers filled to  70%:    9 of them, $633
  own computers filled to  40%:   15 of them, $1054
  own computers filled to  20%:   30 of them, $2109
```

(Fargate: list price US East, December 2026.) On paper your own ships are cheaper, if they are <b>full</b>. In practice they often are not, and the time for looking after them is not in this sum. If something may be interrupted, <b>Fargate Spot</b> is up to 70% cheaper.

There is also something in between: <b>ECS Managed Instances</b>. EC2 computers that AWS selects, updates and packs.

---

## ECS or EKS?

| Ask yourself | then |
| --- | --- |
| Nobody in the team knows Kubernetes | <b>ECS</b> |
| Everything is on AWS and stays there | <b>ECS</b> |
| Few services, small team | <b>ECS</b> |
| You already use Kubernetes elsewhere | <b>EKS</b> |
| You need tools from the Kubernetes world (Helm, operators, Argo) | <b>EKS</b> |
| Same setup in several clouds or in your own cellar | <b>EKS</b> |

And even simpler? <b>ECS Express Mode</b> (since November 2025): state an image, and you get a service on Fargate with load balancer, HTTPS and automatic growth. Its predecessor <b>App Runner</b> has taken no new customers since April 2026, even though many instructions still recommend it. And for single short functions there is [Lambda: Code Without Servers](/wiki/computer-science/lambda-code-without-servers).

---

## Common mistakes

- <b>Using the tag <code>latest</code>.</b> Two copies of the "same" version may be different.
- <b>EKS because it looks good on the CV.</b>
- <b>Execution role and task role mixed up.</b>
- <b>Secrets as plain environment variables in the task definition.</b> They belong in Secrets Manager, and the definition only points there.
- <b>Private subnet without a way to ECR.</b> The container never starts. NAT or endpoints: [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network).
- <b>Storing data in the container.</b> Gone with the next version.
- <b>No health check.</b> Then broken copies get visitors too.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between ECS and Fargate?

ECS decides what runs and how many. Fargate supplies the computers. ECS can run on Fargate or on EC2.
</toggle>

<toggle>
What is the difference between ECS and EKS?

Both orchestrate containers. ECS is AWS's own and simpler. EKS is managed Kubernetes, portable and with a big ecosystem, but more demanding.
</toggle>

<toggle>
What is in a task definition?

Image, processor, memory, ports, environment, secrets, roles, logging and network mode.
</toggle>

<toggle>
What is the difference between a task and a service?

A task is one run. A service keeps a desired number of tasks running and replaces failed ones.
</toggle>

<toggle>
What is the difference between the execution role and the task role?

The execution role is used by the platform for starting, the task role by the application while running.
</toggle>

<toggle>
When is EC2 cheaper than Fargate?

With an even load and well-filled computers, or with a long commitment.
</toggle>

<toggle>
What does AWS manage in EKS?

The control plane, that is API server, etcd and scheduler. With Auto Mode also nodes, storage and load balancing.
</toggle>

---

## Interview cheatsheet

- ECR stores, ECS/EKS steer, Fargate/EC2 carry.
- Definition → task → service → cluster.
- Execution role: start. Task role: program.
- ECS + Fargate as a starting point.
- EKS costs even when empty.
- Immutable tags.

## Where this leads

- [Docker](/wiki/computer-science/docker): what is in the containers
- [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture): the thick rule book
- [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate): actually doing it
- [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture): why there are so many containers at all

Sources: [AWS, ECS prices](https://aws.amazon.com/ecs/pricing/), [ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html), [product lifecycle](https://aws.amazon.com/products/lifecycle). The examples ran against the simulator moto, not against AWS.
