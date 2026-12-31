---
title: "Deploy with ECR, ECS and Fargate"
slug: "deploy-with-ecr-ecs-and-fargate"
section: "Cloud & DevOps"
group: "Deployment Walkthroughs"
order: 6029
icon: "🚚"
cover: "https://images.unsplash.com/photo-1456082902841-3335005c3082"
coverPosition: "50%"
---

<callout icon="🚚" color="purple_bg">
<b>Image into the warehouse, recipe to the harbour master, and he keeps three copies running. No server you have to look after.</b>

- <b>The short way:</b> ECS Express Mode. One command, and you have HTTPS and growth
- <b>The long way:</b> task definition, service, load balancer. More work, more control
- The tool <code>ecs-cli</code> from old instructions is history. Take the normal <code>aws</code> command
</callout>


<table-of-contents />

---

## In plain words

You no longer run a kitchen, you deliver <b>recipes and packed boxes</b> to a caterer. You say: "Always keep three buffets of this kind filled." Which kitchen he uses, who washes up, what happens if an oven fails, is his business.

Where the comparison stops: with a caterer you have to phone if more guests come. ECS counts the guests itself and puts up another buffet.

The vocabulary (cluster, service, task, role) is explained in [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate). This page is the way through. The app is the one from [Deploy on Plain EC2](/wiki/computer-science/deploy-on-plain-ec2).

---

## What we build

![Image, recipe, service](cs-deploy-ecs-arch.svg)

(The <code>aws</code> commands were not run against AWS here. They were checked against the documentation in December 2026. The long way ran in the simulator moto.)

---

## Step 1: a good image

A frontend (Next.js) and a backend (Express), each with its own <code>Dockerfile</code> in two stages, as in [Docker](/wiki/computer-science/docker). In the second stage of many examples there is <code>COPY --from=builder /app ./</code>. That copies <b>everything</b>, including the building tools, and the second stage was for nothing. For Next.js, <code>output: "standalone"</code> in the configuration is right:

```dockerfile
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

Try both together on your laptop with Compose before you touch AWS. An error that is found there costs one minute, in ECS ten.

---

## Step 2: into the warehouse

```bash
REGION=eu-central-1; ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REG=$ACCOUNT.dkr.ecr.$REGION.amazonaws.com; TAG=$(git rev-parse --short HEAD)

for name in notes-frontend notes-backend; do aws ecr create-repository --repository-name $name --image-tag-mutability IMMUTABLE; done
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $REG

docker buildx build --platform linux/arm64 -t $REG/notes-frontend:$TAG --push ./frontend
docker buildx build --platform linux/arm64 -t $REG/notes-backend:$TAG  --push ./backend
```

As a label use the <b>commit</b>, not <code>latest</code>. Then you always know what is running.

---

## The short way: Express Mode

Since November 2025. For one web application or API it is enough:

```bash
aws ecs create-express-gateway-service \
  --service-name notes-backend \
  --primary-container '{"image": "<registry>/notes-backend:<commit>", "containerPort": 3000}' \
  --execution-role-arn arn:aws:iam::<account>:role/ecsTaskExecutionRole \
  --infrastructure-role-arn arn:aws:iam::<account>:role/ecsInfrastructureRoleForExpressServices \
  --health-check-path /health \
  --scaling-target '{"minTaskCount": 1, "maxTaskCount": 4}' \
  --monitor-resources
```

Out come: a Fargate service, a load balancer (several Express services share one), an address with HTTPS, growth, logs. You have to create the two roles once beforehand. Everything it builds are normal ECS resources that you can go on changing.

If this is enough for you, you are finished here.

---

## The long way

You need it if you want your own network, several containers per task, or to describe everything as code.

### Step 3: the recipe

```py
import boto3, json
from moto import mock_aws
def recipe(tag):
    return dict(family="notes-backend", requiresCompatibilities=["FARGATE"], networkMode="awsvpc", cpu="256", memory="512",
        runtimePlatform={"cpuArchitecture": "ARM64", "operatingSystemFamily": "LINUX"},
        executionRoleArn="arn:aws:iam::123456789012:role/notes-start", taskRoleArn="arn:aws:iam::123456789012:role/notes-program",
        containerDefinitions=[{"name": "app", "image": f"123456789012.dkr.ecr.eu-central-1.amazonaws.com/notes-backend:{tag}",
            "portMappings": [{"containerPort": 3000}], "environment": [{"name": "LOG_LEVEL", "value": "info"}],
            "logConfiguration": {"logDriver": "awslogs", "options": {"awslogs-group": "/ecs/notes", "awslogs-region": "eu-central-1", "awslogs-stream-prefix": "app"}}}])
with mock_aws():
    ecs, ec2 = boto3.client("ecs"), boto3.client("ec2"); ecs.create_cluster(clusterName="notes")
    vpc = ec2.create_vpc(CidrBlock="10.0.0.0/16")["Vpc"]["VpcId"]; subnets = [ec2.create_subnet(VpcId=vpc, CidrBlock=f"10.0.{32 + 16 * i}.0/20", AvailabilityZone="eu-central-1" + z)["Subnet"]["SubnetId"] for i, z in enumerate("ab")]
    group = ec2.create_security_group(VpcId=vpc, GroupName="app", Description="tasks")["GroupId"]
    net = {"awsvpcConfiguration": {"subnets": subnets, "securityGroups": [group], "assignPublicIp": "DISABLED"}}
    ecs.register_task_definition(**recipe("a1b2c3d"))
    ecs.create_service(cluster="notes", serviceName="backend", taskDefinition="notes-backend", desiredCount=2, launchType="FARGATE", networkConfiguration=net,
                       deploymentConfiguration={"deploymentCircuitBreaker": {"enable": True, "rollback": True}, "minimumHealthyPercent": 100, "maximumPercent": 200})
    look = lambda: (lambda s: f"{s['serviceName']}: {s['desiredCount']} copies of {s['taskDefinition'].split('/')[-1]}")(ecs.describe_services(cluster="notes", services=["backend"])["services"][0])
    print(look())
    new = ecs.register_task_definition(**recipe("e4f5a6b"))["taskDefinition"]; ecs.update_service(cluster="notes", service="backend", taskDefinition=f"notes-backend:{new['revision']}"); print("new version ->", look())
    ecs.update_service(cluster="notes", service="backend", taskDefinition="notes-backend:1"); print("back        ->", look())
```

Output:

```text
backend: 2 copies of notes-backend:1
new version -> backend: 2 copies of notes-backend:2
back        -> backend: 2 copies of notes-backend:1
```

Look at these points:

- <b>Two roles.</b> <i>notes-start</i> fetches the image and writes logs. <i>notes-program</i> is what your program may do.
- <b>Circuit breaker:</b> if the new version does not become healthy, ECS goes back <b>by itself</b>. Is off by default. Switch it on.
- <b>100 / 200:</b> never fewer than all, for a moment up to twice as many. So there is no gap.
- <b>Every version is a numbered recipe.</b> Going back = naming the old number.

The database password belongs in Secrets Manager. In the recipe there is only a reference under <code>secrets</code>, never the value.

### Step 4: network and load balancer

| Thing | Setting |
| --- | --- |
| Load balancer (ALB) | Public subnets, group <i>lb</i>: 443 from everywhere |
| Certificate | ACM, free, in the <b>same</b> region |
| Target group frontend | Type <b>ip</b> (not "instance"), port 3000 |
| Target group backend | Type <b>ip</b>, port 3000, health address <code>/health</code> |
| Rule | <code>/api/*</code> → backend, everything else → frontend |
| Tasks | Private subnets, group <i>app</i>: 3000 only from <i>lb</i> |
| Way out | NAT gateway, or endpoints for ECR, S3 and logs |

The rules of the load balancer really apply in the order of their <b>number</b>, unlike with Nginx:

```py
from fnmatch import fnmatchcase
rules = [(10, "/api/*", "backend"), (20, "/health", "backend"), (999, "*", "frontend")]
def target(path, rules): return next(t for _, p, t in sorted(rules) if fnmatchcase(path, p))
print({p: target(p, rules) for p in ("/", "/api/notes", "/api", "/health")})
print("with the general rule in front:", {p: target(p, [(1, "*", "frontend")] + rules) for p in ("/", "/api/notes")})
```

Output:

```text
{'/': 'frontend', '/api/notes': 'backend', '/api': 'frontend', '/health': 'backend'}
with the general rule in front: {'/': 'frontend', '/api/notes': 'frontend'}
```

Note <code>/api</code> without a slash: does not match <code>/api/*</code>.

### Step 5: grow

"Keep the processors at about 60%, between 2 and 10 copies." This is a <b>target tracking</b> rule, the same idea as in [EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers). For work from a queue it is better to use the length of the queue.

---

## And from then on: automatically

![From a push to a running version](cs-deploy-ecs-pipeline.svg)

The pipeline does steps 2 and 3 with every push to <i>main</i>. The complete example with a role instead of a key is in [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines).

And all the clicking belongs in a file: [Terraform](/wiki/computer-science/terraform).

---

## When it does not start

| Message | Usually |
| --- | --- |
| <code>CannotPullContainerError</code> | No way to ECR, or the start role lacks the right, or the label is wrong |
| <code>exec format error</code> | Image for the wrong processor |
| <code>ResourceInitializationError</code> | Secrets or logs can not be reached: network or start role |
| Starts and stops again and again | Health check fails. Is the program listening on 0.0.0.0? Does it need longer to start? |
| <code>OutOfMemoryError</code>, code 137 | More memory |
| 503 from the load balancer | No healthy copies in the target group |

Look first at "Stopped tasks → reason", then at the logs. To look <b>inside</b>: <code>aws ecs execute-command</code> (has to be enabled on the service).

---

## What does it cost?

```py
def fargate(copies, cpu, gb): return copies * 730 * (cpu * .04048 + gb * .004445)
parts = {"2 x frontend (0.5 / 1 GB)": fargate(2, .5, 1), "2 x backend (0.25 / 0.5 GB)": fargate(2, .25, .5), "load balancer (assumption)": 20, "NAT gateway, little traffic": 730 * .045}
for k, v in parts.items(): print(f"{k:<30}${v:>6.0f}")
print(f"{'a month, about':<30}${sum(parts.values()):>6.0f}")
```

Output:

```text
2 x frontend (0.5 / 1 GB)     $    36
2 x backend (0.25 / 0.5 GB)   $    18
load balancer (assumption)    $    20
NAT gateway, little traffic   $    33
a month, about                $   107
```

(List prices US East for Intel, ARM is about 20% cheaper.) The NAT gateway is almost as expensive as the whole backend. For small projects some put the tasks in public subnets with a strict security group. That works, but every one then has a public address.

To tidy up: set the service to 0, delete the service, load balancer, NAT gateway, then the rest.

---

## Common mistakes

- <b>Instructions with <code>ecs-cli</code>, Copilot or App Runner.</b> All discontinued or closed to new customers.
- <b>Target type "instance" with Fargate.</b>
- <b>Circuit breaker off.</b> Then ECS tries to start a broken version for hours.
- <b>Passwords under <code>environment</code>.</b> Visible to everyone who may read the recipe.
- <b>Changing the database with every start of every copy.</b> Better a separate single task before the delivery.
- <b><code>latest</code>.</b>

---

## Deep dive (interview Q&A)

<toggle>
Describe the way from the code to the running service.

Build the image, push it to ECR, register a new revision of the task definition, update the service. ECS starts new tasks, waits for the health check and stops the old ones.
</toggle>

<toggle>
How does ECS prevent a gap?

Minimum 100% healthy, maximum 200%: first start new ones, then stop old ones, controlled by the health checks of the target group.
</toggle>

<toggle>
What does the circuit breaker do?

It recognises that a delivery does not become healthy, stops it and on request goes back to the last good version.
</toggle>

<toggle>
Why target type ip?

With the awsvpc network mode every task has its own address. There is no instance that could be registered.
</toggle>

<toggle>
What is Express Mode?

A simplified way that creates a Fargate service with load balancer, HTTPS and scaling from an image and two roles.
</toggle>

<toggle>
How do you go back?

Set the service to the earlier revision of the task definition.
</toggle>

---

## Interview cheatsheet

- Express Mode first.
- Commit as label, immutable.
- Start role and program role.
- 100/200 + circuit breaker.
- Target type ip, tasks private.
- Back = old revision.

## Where this leads

- [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate): the vocabulary
- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): letting it run by itself
- [Deploy with EKS](/wiki/computer-science/deploy-with-eks): the same with Kubernetes
- [Load balancer](/wiki/system-design/load-balancer): what the ALB does

Sources: [AWS, Express Mode, first service](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-getting-started.html), [ECS prices](https://aws.amazon.com/ecs/pricing/), [deployment circuit breaker](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html), [end of Copilot](https://aws.amazon.com/blogs/containers/announcing-the-end-of-support-for-the-aws-copilot-cli/).
