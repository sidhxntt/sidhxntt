---
title: "Infrastructure as Code"
slug: "infrastructure-as-code"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6023
icon: "📐"
cover: "https://images.unsplash.com/photo-1672267273720-053bee27b9a2"
coverPosition: "50%"
---

<callout icon="📐" color="green_bg">
<b>Infrastructure as Code means: servers, networks and permissions are not clicked together, but written down in a file. A program makes reality match the file.</b>

- <b>Describe the goal</b> (declarative) instead of listing steps (imperative)
- Running it twice changes <b>nothing</b> the second time. That is called <b>idempotent</b>
- The file is in Git: who changed what, when, why. And the way back
</callout>


<table-of-contents />

---

## In plain words

You want to build the same <b>garden shed</b> as your neighbour.

- <b>Clicking</b> is: he points and says "somehow like that, there was something with the screws too." Your shed becomes similar. Nobody will ever know exactly why the door sticks.
- A <b>script</b> is a list of steps: "saw a board, drill four holes". If you follow it a second time, you have two sheds. If you were interrupted halfway through, you do not know where to continue.
- <b>Infrastructure as Code</b> is the <b>drawing</b>: "a shed, 2 by 3 metres, one door on the left." The builder looks at what is already standing and does only what is missing.

Where the comparison stops: a builder says "are you sure?" when you cross out a supporting wall. The program tears it down if it says so in the drawing. That is why you always look at the plan first.

---

## Goal or steps?

![Compare the drawing with reality](cs-iac-goal.svg)

Here the difference, tried out. First a script with <b>steps</b>, run twice:

```py
import boto3
from moto import mock_aws
def script(ec2):                                                         # imperative: do this, do that
    ec2.run_instances(ImageId="ami-12c6146b", InstanceType="t3.small", MinCount=2, MaxCount=2, TagSpecifications=[{"ResourceType": "instance", "Tags": [{"Key": "app", "Value": "shop"}]}])
def count(ec2): return sum(len(r["Instances"]) for r in ec2.describe_instances(Filters=[{"Name": "tag:app", "Values": ["shop"]}, {"Name": "instance-state-name", "Values": ["running"]}])["Reservations"])
def goal(ec2, n):                                                        # declarative: this is how it should be
    have = [i["InstanceId"] for r in ec2.describe_instances(Filters=[{"Name": "tag:app", "Values": ["shop"]}, {"Name": "instance-state-name", "Values": ["running"]}])["Reservations"] for i in r["Instances"]]
    for _ in range(n - len(have)): ec2.run_instances(ImageId="ami-12c6146b", InstanceType="t3.small", MinCount=1, MaxCount=1, TagSpecifications=[{"ResourceType": "instance", "Tags": [{"Key": "app", "Value": "shop"}]}])
    if have[n:]: ec2.terminate_instances(InstanceIds=have[n:])
with mock_aws(): ec2 = boto3.client("ec2"); script(ec2); script(ec2); print("steps, run twice:", count(ec2), "servers")
with mock_aws():
    ec2 = boto3.client("ec2"); seen = []
    for n in (2, 2, 3, 1): goal(ec2, n); seen.append(count(ec2))
    print("goal 2, 2, 3, 1: ", seen, "servers")
```

Output:

```text
steps, run twice: 4 servers
goal 2, 2, 3, 1:  [2, 2, 3, 1] servers
```

The second one can be run as often as you like. This property is called <b>idempotency</b>, and in a design it plays a role everywhere: [Idempotency](/wiki/system-design/idempotency).

---

## A real example: CloudFormation

AWS's own tool. A file describes what there should be, a <b>stack</b> is the result:

```bash
cat > site.yaml <<'E'
AWSTemplateFormatVersion: "2010-09-09"
Parameters:
  Stage: { Type: String, AllowedValues: [test, prod] }
Resources:
  Files:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain
    UpdateReplacePolicy: Retain
    Properties:
      BucketName: !Sub "shop-${Stage}-files"
      VersioningConfiguration: { Status: Enabled }
  Orders:
    Type: AWS::SQS::Queue
    Properties: { QueueName: !Sub "shop-${Stage}-orders" }
Outputs:
  Queue: { Value: !Ref Orders }
E
/home/claude/cs/awsenv/bin/cfn-lint site.yaml && echo "checked: no mistakes"
sed 's/Status: Enabled/Status: On/; s/QueueName/QueName/' site.yaml > wrong.yaml; /home/claude/cs/awsenv/bin/cfn-lint --format parseable wrong.yaml | cut -d: -f7- 
cat > go.py <<'E'
import boto3
from moto import mock_aws
with mock_aws():
    cf, s3 = boto3.client("cloudformation"), boto3.client("s3")
    for stage in ("test", "prod"): cf.create_stack(StackName="shop-" + stage, TemplateBody=open("site.yaml").read(), Parameters=[{"ParameterKey": "Stage", "ParameterValue": stage}])
    for s in cf.describe_stacks()["Stacks"]: print(s["StackName"], s["StackStatus"], "->", [r["PhysicalResourceId"].split("/")[-1] for r in cf.describe_stack_resources(StackName=s["StackName"])["StackResources"]])
E
/home/claude/cs/awsenv/bin/python -W ignore go.py
```

Output:

```text
checked: no mistakes
True is not one of ['Enabled', 'Suspended']
Additional properties are not allowed ('QueName' was unexpected. Did you mean 'QueueName'?)
shop-test CREATE_COMPLETE -> ['shop-test-files', 'shop-test-orders']
shop-prod CREATE_COMPLETE -> ['shop-prod-files', 'shop-prod-orders']
```

(Run against the simulator moto.) Two environments from <b>one</b> file. They can not drift apart, because there is only one drawing. And the mistakes are found <b>before</b> anything is built. (The first one shows a well-known trap: YAML reads the word <code>On</code> as "true".)

Before every change you have a <b>change set</b> made: "this is added, that is replaced, this is deleted". "Replaced" for a database means: new and <b>empty</b>. So read it.

---

## The tools

| Tool | Language | What for | Remark |
| --- | --- | --- | --- |
| <b>Terraform</b>, <b>OpenTofu</b> | HCL | Everything, any cloud | The most widespread: [Terraform](/wiki/computer-science/terraform) |
| <b>CloudFormation</b> | YAML, JSON | Only AWS | AWS keeps the state itself |
| <b>AWS CDK</b> | TypeScript, Python, … | Only AWS | A real programming language, generates CloudFormation |
| <b>Pulumi</b> | TypeScript, Python, Go, … | Any cloud | Like CDK, but broader |
| <b>Ansible</b> | YAML | Set up what is <b>on</b> the servers | Goes in by SSH, needs nothing installed |
| <b>Kubernetes files</b> | YAML | What runs <b>in</b> the cluster | [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture) |

Ansible is often called "imperative". That is only half true: the tasks run in order, but the individual building blocks describe a goal ("nginx should be installed") and can be repeated.

Two different jobs, often together: <b>create</b> the computers (Terraform) and <b>set them up</b> (Ansible, a finished image, or containers).

---

## Drift: when reality wanders off

At night a colleague opens a port by hand, "only for a moment". The file knows nothing about it. That is <b>drift</b>:

```py
wanted = {"port 443": "everyone", "port 5432": "only app", "servers": 2}
real = {"port 443": "everyone", "port 5432": "everyone", "port 22": "everyone", "servers": 2}
for k in sorted(wanted.keys() | real.keys()):
    w, r = wanted.get(k), real.get(k)
    if w != r: print(f"  {k}: " + (f"not in the file, but there ({r})" if w is None else f"missing, should be {w}" if r is None else f"is '{r}', should be '{w}'"))
```

Output:

```text
  port 22: not in the file, but there (everyone)
  port 5432: is 'everyone', should be 'only app'
```

What helps against it:

- <b>Look regularly</b>, every night: does the plan show changes although nobody changed the file?
- <b>Take away the rights to click</b> in production. Reading yes, changing only through the pipeline.
- If it has to be done by hand in an emergency: put it into the file afterwards, on the same day.

---

## Do not repair, replace

![Pets and cattle](cs-iac-immutable.svg)

Servers that are patched by hand for years become <b>unique pieces</b>. Nobody dares to restart them. The alternative is <b>immutable</b> infrastructure: a server is never changed after starting. New version = new server from a new image, the old one goes. Then you know for certain that what is running is what is in the file.

With containers this is a matter of course: [Docker](/wiki/computer-science/docker).

---

## Letting a program check it

Because it is text, a program can read it before it is built. A real run of the checker <b>Checkov</b> over a careless file:

```bash
mkdir t && cat > t/main.tf <<'E'
resource "aws_security_group_rule" "db" {
  type              = "ingress"
  description       = "for a moment"
  from_port         = 22
  to_port           = 22
  protocol          = "tcp"
  cidr_blocks       = ["0.0.0.0/0"]
  security_group_id = aws_security_group.db.id
}
resource "aws_db_instance" "shop" {
  engine                      = "postgres"
  instance_class              = "db.t4g.medium"
  allocated_storage           = 50
  publicly_accessible         = true
  storage_encrypted           = false
  manage_master_user_password = true
}
E
/home/claude/cs/awsenv/bin/checkov -d t --quiet --compact --skip-download --framework terraform -o json 2>/dev/null | python3 -c "
import json,sys
d=json.load(sys.stdin); f=d['results']['failed_checks']; print(len(f),'remarks, among them:')
for want in ('CKV_AWS_24','CKV_AWS_16','CKV_AWS_17'):
    for x in f:
        if x['check_id']==want: print('  -',x['resource'],'|',x['check_name'])"
```

Output:

```text
12 remarks, among them:
  - aws_security_group_rule.db | Ensure no security groups allow ingress from 0.0.0.0:0 to port 22
  - aws_db_instance.shop | Ensure all data stored in the RDS is securely encrypted at rest
  - aws_db_instance.shop | Ensure all data stored in RDS is not publicly accessible
```

This belongs in the pipeline: [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines).

---

## How it is done in a team

1. Change the file in a branch, open a pull request.
2. The pipeline checks and shows the <b>plan</b>: this is what would happen.
3. A second person reads the plan.
4. After merging, the pipeline applies it. Nobody does that from a laptop.

And:

- <b>One building block for each recurring thing</b> (module), with parameters.
- <b>Test and production from the same files</b>, only different values.
- <b>Keep it small.</b> Network, database and application separately. A slip in the application must not be able to delete the database.
- <b>Secrets do not belong in the files.</b> Only the reference to where they lie.
- <b>Protect against deleting</b> what holds data.

---

## Is it always worth it?

No. For an afternoon experiment clicking is quicker. The rule of thumb: as soon as something is to <b>remain</b>, exist <b>twice</b>, or as soon as a <b>second person</b> is involved. A good way of starting is to click it together once in order to understand it, then to write it down and delete the clicked version.

---

## Common mistakes

- <b>Not reading the plan.</b> "Replaced" was in there.
- <b>Half by hand, half in files.</b>
- <b>Everything in one enormous file.</b> Then every change takes twenty minutes and can break everything.
- <b>Copying instead of a module.</b>
- <b>Never tested whether it can be built from nothing.</b> Then it does not help in a disaster either.
- <b>State file in Git.</b> See [Terraform](/wiki/computer-science/terraform).

---

## Deep dive (interview Q&A)

<toggle>
What is Infrastructure as Code?

Describing infrastructure in versioned files from which a tool creates or changes it repeatably.
</toggle>

<toggle>
What is the difference between declarative and imperative?

Declarative describes the desired result, and the tool finds the steps. Imperative describes the steps themselves.
</toggle>

<toggle>
What does idempotent mean here?

Applying it several times leads to the same result as applying it once.
</toggle>

<toggle>
What is configuration drift?

Reality deviating from the files, mostly because of changes by hand.
</toggle>

<toggle>
What is immutable infrastructure?

Servers are not changed but replaced by new ones from a new image.
</toggle>

<toggle>
What is the difference between Terraform and Ansible?

Terraform creates resources and keeps a state. Ansible sets up existing systems and keeps none.
</toggle>

<toggle>
How do you test infrastructure?

Static checks, security rules, looking at the plan, setting up and tearing down in a test account.
</toggle>

---

## Interview cheatsheet

- Drawing instead of list of steps.
- Idempotent, versioned, reviewed.
- Read the plan. Beware of "replaced".
- Drift: search, prevent.
- Replace instead of repair.

## Where this leads

- [Terraform](/wiki/computer-science/terraform): the most popular tool in detail
- [Git and GitHub](/wiki/computer-science/git-and-github): where the files live
- [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network): a good first exercise
- [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery): building everything a second time elsewhere

Sources: [AWS, CloudFormation](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/Welcome.html), [cfn-lint](https://github.com/aws-cloudformation/cfn-lint), [Checkov](https://www.checkov.io/1.Welcome/What%20is%20Checkov.html).
