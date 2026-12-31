---
title: "Terraform"
slug: "terraform"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6024
icon: "🏗️"
cover: "https://images.unsplash.com/photo-1555448049-f8657e9fc8f3"
coverPosition: "50%"
---

<callout icon="🏗️" color="purple_bg">
<b>Terraform reads your drawing (the files), looks in its notebook (the state) and at reality (the cloud), and says: this is missing, this has changed, this has to go. When you say yes, it does it.</b>

- <code>init</code> → <code>plan</code> → <code>apply</code>. <b>Always read the plan.</b>
- The <b>state</b> is the notebook. Shared, locked, encrypted, never in Git
- <b>OpenTofu</b> is the free sister. Almost everything here applies to both
</callout>


<table-of-contents />

---

## In plain words

An <b>interior decorator</b> furnishes your flat.

- You give her a <b>drawing</b>: two chairs, one table, the lamp above the table.
- She has a <b>notebook</b>: "chair no. 1 is the one from the red shop, article 4711". Without it she would not know which of the chairs in the room are <b>hers</b> and which you brought yourself.
- Before she starts, she reads out: "I buy a lamp, exchange the table, take one chair away. All right?" That is the <b>plan</b>.
- She works with <b>every shop</b>, because she has the right catalogue for each. These are the <b>providers</b>.

Where the comparison stops: a decorator exchanges the table and puts your things back on it. If Terraform "exchanges" a database, the new one is empty.

Why describe instead of click at all: [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code).

---

## The files

HCL, the language, consists of <b>blocks</b>. A small but complete project. (Checked for correct syntax here, not applied.)

```hcl
terraform {
  required_version = ">= 1.11"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"            # 6.x, but not 7
    }
  }
}

provider "aws" {
  region = var.region
}

variable "region" {
  type    = string
  default = "eu-central-1"
}

variable "servers" {
  type        = number
  description = "How many servers?"
  validation {
    condition     = var.servers >= 1 && var.servers <= 10
    error_message = "Between 1 and 10."
  }
}

data "aws_ssm_parameter" "image" {  # look something up, do not create it
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

resource "aws_security_group" "web" {
  name = "web"
}

resource "aws_instance" "web" {
  count                  = var.servers
  ami                    = data.aws_ssm_parameter.image.value
  instance_type          = "t4g.small"
  vpc_security_group_ids = [aws_security_group.web.id]
  tags = {
    Name = "web-${count.index}"
  }
}

output "addresses" {
  value = aws_instance.web[*].private_ip
}
```

| Block | Meaning |
| --- | --- |
| <code>terraform</code> | Which version, which catalogues, where is the notebook |
| <code>provider</code> | Access to a shop: AWS, Google, GitHub, Cloudflare, … |
| <code>variable</code> | What can be set from outside |
| <code>data</code> | <b>Look up</b> something that already exists |
| <code>resource</code> | <b>Create</b> something. Type + your own name for it |
| <code>output</code> | What is shown at the end |
| <code>module</code> | Use a ready-made building block |

Terraform reads <b>all</b> <code>.tf</code> files of the folder as if they were one. The names (<code>main.tf</code>, <code>variables.tf</code>, <code>outputs.tf</code>) are only habit. Values for the variables come from <code>terraform.tfvars</code>, from <code>-var</code> or from environment variables like <code>TF_VAR_servers</code>.

### It finds the order itself

The server refers to the group, so the group has to come first. Everything that does not depend on each other is built at the same time. Here from the file above, read by a real HCL reader:

```py
import hcl2
from graphlib import TopologicalSorter
tree = hcl2.loads(open("main.tf").read()); clean = lambda s: s.strip('"')
blocks = {f"{kind[:4].rstrip('o')}.{clean(t)}.{clean(n)}" if kind == "data" else f"{clean(t)}.{clean(n)}": str(body) for kind in ("data", "resource") for b in tree[kind] for t, x in b.items() for n, body in x.items()}
needs = {k: {o for o in blocks if o != k and o in v} for k, v in blocks.items()}
s = TopologicalSorter(needs); s.prepare(); step = 1
while s.is_active(): ready = sorted(s.get_ready()); print(f"step {step}: {', '.join(ready)}"); s.done(*ready); step += 1
```

Output:

```text
step 1: aws_security_group.web, data.aws_ssm_parameter.image
step 2: aws_instance.web
```

---

## init, plan, apply

![Files, notebook, reality](cs-tf-loop.svg)

| Command | What it does |
| --- | --- |
| <code>terraform init</code> | Fetch the catalogues, prepare the notebook. Once per project |
| <code>terraform fmt</code>, <code>validate</code> | Tidy up, look for mistakes |
| <code>terraform plan</code> | What <b>would</b> happen? |
| <code>terraform apply</code> | Do it (after asking) |
| <code>terraform destroy</code> | Remove everything again |

(These commands were not run here.) The plan uses four signs. The last one is the dangerous one:

```py
force_new = {"engine", "db_name"}                                       # some properties can not be changed afterwards
def plan(want, state):
    for k in sorted(want.keys() | state.keys()):
        if k not in state: print(f"  +    {k}  is created")
        elif k not in want: print(f"  -    {k}  is destroyed")
        else:
            diff = {p for p in want[k] if want[k][p] != state[k].get(p)}
            if diff & force_new: print(f"  -/+  {k}  is REPLACED, because of {', '.join(sorted(diff & force_new))}")
            elif diff: print(f"  ~    {k}  is changed: " + ", ".join(f"{p} {state[k][p]} -> {want[k][p]}" for p in sorted(diff)))
state = {"aws_instance.web": {"type": "t4g.small"}, "aws_db_instance.shop": {"db_name": "shop", "size": 50}, "aws_s3_bucket.old": {}}
want = {"aws_instance.web": {"type": "t4g.large"}, "aws_db_instance.shop": {"db_name": "webshop", "size": 50}, "aws_sqs_queue.mail": {}}
plan(want, state); print("second run without a change:"); plan(state, state); print("  no changes")
```

Output:

```text
  -/+  aws_db_instance.shop  is REPLACED, because of db_name
  ~    aws_instance.web  is changed: type t4g.small -> t4g.large
  -    aws_s3_bucket.old  is destroyed
  +    aws_sqs_queue.mail  is created
second run without a change:
  no changes
```

Somebody only wanted to <b>rename</b> the database. The plan says <code>-/+</code>: delete and create anew, empty. Whoever does not read that has a bad day.

Protection for what holds data:

```hcl
lifecycle {
  prevent_destroy = true
}
```

---

## The state: the notebook

The file <code>terraform.tfstate</code> records which block in your file belongs to which real thing. Without it Terraform would build everything a <b>second time</b>.

Three rules:

1. <b>Shared.</b> In S3 or a similar place, not on a laptop. Otherwise two colleagues have two notebooks.
2. <b>Locked.</b> Only one may write at a time.
3. <b>Protected.</b> It may contain passwords in <b>plain text</b>, even if they do not appear in your files. So encrypted, few readers, never in Git.

```hcl
terraform {
  backend "s3" {
    bucket       = "example-terraform-state"
    key          = "shop/prod/terraform.tfstate"
    region       = "eu-central-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

(Old instructions use a DynamoDB table for the lock, <code>dynamodb_table</code>. Since version 1.11 S3 can do it alone, and the old way is marked as outdated.) Switch on <b>versioning</b> on the bucket, that is the way back.

Why the lock is needed:

```py
import threading, time
def run(lock):
    state = {"servers": 2}; barrier = threading.Barrier(2)
    def add():
        if lock: lock.acquire()
        else: barrier.wait()
        read = state["servers"]; time.sleep(.05); state["servers"] = read + 1
        if lock: lock.release()
    ts = [threading.Thread(target=add) for _ in range(2)]; [t.start() for t in ts]; [t.join() for t in ts]; return state["servers"]
print("two colleagues each add one server to 2"); print("  without a lock the notebook says:", run(None)); print("  with a lock:                     ", run(threading.Lock()))
```

Output:

```text
two colleagues each add one server to 2
  without a lock the notebook says: 3
  with a lock:                      4
```

One server exists, but is in no notebook. Nobody will ever delete it, and you pay for it.

### Passwords

Better not to let them get into the state at all: have AWS invent the password (<code>manage_master_user_password</code>), or use <b>write-only</b> properties (ending in <code>_wo</code>, since 1.11), which are passed on but not noted down.

---

## Modules: ready-made building blocks

A module is simply a folder with <code>.tf</code> files. Variables go in, outputs come out:

```hcl
module "network" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 6.0"

  name            = "shop"
  cidr            = "10.0.0.0/16"
  azs             = ["eu-central-1a", "eu-central-1b"]
  public_subnets  = ["10.0.0.0/20", "10.0.16.0/20"]
  private_subnets = ["10.0.32.0/20", "10.0.48.0/20"]
}
```

A dozen lines instead of about twenty resources. Always <b>pin the version</b>. The lock file <code>.terraform.lock.hcl</code> (this one <b>does</b> belong in Git) notes the exact versions of the <b>providers</b>, but not those of the modules.

### count or for_each?

With <code>count</code> things are numbered. If you remove the first, all the others <b>move up</b>:

```py
def count(names): return {f"web[{i}]": n for i, n in enumerate(names)}
def for_each(names): return {f'web["{n}"]': n for n in names}
for f in (count, for_each):
    a, b = f(["berlin", "paris", "rome"]), f(["paris", "rome"]); print(f"{f.__name__:<9} remove berlin -> touched: {[k for k in a if a.get(k) != b.get(k)]}")
```

Output:

```text
count     remove berlin -> touched: ['web[0]', 'web[1]', 'web[2]']
for_each  remove berlin -> touched: ['web["berlin"]']
```

So for things with names always <code>for_each</code>.

---

## Test and production

- <b>One folder per environment</b>, both use the same modules. Usual, because you see what applies where, and each has its own access.
- <b>Workspaces:</b> one folder, several notebooks. Practical for short-lived copies. For production risky, because you do not see in which one you are.

---

## Clearing up without tearing down

| Wish | Way |
| --- | --- |
| Something already exists, clicked by hand | <code>import</code> block, then it is in the notebook |
| Rename a block | <code>moved</code> block, otherwise it is deleted and created anew |
| No longer manage it, but leave it standing | <code>removed</code> block with <code>destroy = false</code> |
| Drift: has somebody clicked? | <code>terraform plan -refresh-only</code> |

<b>Provisioners</b> (run commands on the server after creating it) are the emergency exit. Better: a finished image, a start script or containers.

---

## Terraform or OpenTofu?

In August 2023 HashiCorp changed the licence: from version 1.6 Terraform is no longer open source in the strict sense, but you may use it for your own infrastructure as before. Only competing products are forbidden. In reply a free continuation came into being under the Linux Foundation, <b>OpenTofu</b> (command <code>tofu</code>). HashiCorp has belonged to IBM since 2025.

For learning it makes no difference. OpenTofu can encrypt the state itself. By now each has a few things the other lacks, so in one project use <b>one</b> of them.

---

## Common mistakes

- <b><code>apply -auto-approve</code> without a plan having been read.</b>
- <b>State in Git or on a laptop.</b>
- <b>One state for everything.</b> Divide it: network, data, application.
- <b>Editing the state by hand.</b>
- <b>Access keys in the provider block.</b> Use roles: [IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what).
- <b>Provider without a version.</b>
- <b>Changing things in the console on the side.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the Terraform state for?

It assigns the blocks in the configuration to the real resources and stores their properties, so that differences can be calculated.
</toggle>

<toggle>
What happens with plan and apply?

plan compares configuration, state and reality and shows the steps. apply carries them out and updates the state.
</toggle>

<toggle>
How do several people work with it at the same time?

Remote state with a lock, for example in S3 with use_lockfile, and apply only from the pipeline.
</toggle>

<toggle>
What does -/+ in the plan mean?

The resource is destroyed and recreated because a property can not be changed in place.
</toggle>

<toggle>
What is the difference between resource and data?

resource creates and manages something. data only reads something that already exists.
</toggle>

<toggle>
count or for_each?

count for a number of equal things, for_each for things with a name, so that removing one does not shift the others.
</toggle>

<toggle>
How do you bring existing resources under Terraform?

With an import block and a matching configuration, until the plan shows no change.
</toggle>

---

## Interview cheatsheet

- init, plan, apply.
- State: shared, locked, protected.
- Signs in the plan: <code>+</code> new, <code>~</code> changed, <code>-</code> gone, <code>-/+</code> replaced.
- Pin versions. Lock file in Git, state not.
- <code>for_each</code> before <code>count</code>.
- moved, import, removed.

## Where this leads

- [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code): the idea in general
- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): the best exercise
- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): plan in the pull request, apply afterwards
- [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate): something to describe with it

Sources: [Terraform, S3 backend](https://developer.hashicorp.com/terraform/language/backend/s3), [write-only arguments](https://developer.hashicorp.com/terraform/language/manage-sensitive-data/write-only), [removed block](https://developer.hashicorp.com/terraform/language/block/removed), [OpenTofu](https://opentofu.org/docs/). Terraform itself could not be installed here. The examples that produce output are models in Python.
