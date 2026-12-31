---
title: "IAM: Who Can Do What"
slug: "iam-who-can-do-what"
section: "Cloud & DevOps"
group: "AWS"
order: 6007
icon: "🪪"
cover: "https://images.unsplash.com/photo-1781550438501-1a2bbd262d46"
coverPosition: "50%"
---

<callout icon="🔑" color="red_bg">
<b>IAM answers one question for every single click and every API call: may this one do that with this thing?</b>

- <b>Everything is forbidden</b> until something allows it. And a <b>"Deny" always wins</b>
- <b>People</b> log in centrally and get access for a few hours. <b>Programs</b> get a <b>role</b>. Permanent keys: as few as possible
- Most cloud break-ins do not begin with a clever attack, but with a key that was lying around
</callout>


<table-of-contents />

---

## In plain words

A large hotel.

- The <b>root user</b> is the owner. His key opens everything, even the safe. It belongs in a bank vault, not on the key ring.
- An <b>IAM user</b> is a permanent employee with their own key.
- A <b>group</b> is a department. "Everybody in housekeeping may go into the rooms."
- A <b>role</b> is a <b>uniform on a hook</b>. Whoever puts on the technician's overalls may go into the boiler room. In the evening they hang it up again. It belongs to nobody.
- A <b>policy</b> is the notice that says what the overalls allow.

The clever thing about the uniform: nobody can lose it at home. It is only valid today.

Where the comparison stops: in the hotel you know the technician by sight. In the cloud a program puts on the uniform. So the notice also has to say <b>who</b> may take it off the hook at all.

---

## The parts

| | For | Remark |
| --- | --- | --- |
| <b>Root user</b> | The account itself | Second factor is required. Only for a handful of tasks, such as closing the account |
| <b>IAM user</b> | One person or an old system | New ones have <b>no</b> password, no key and no rights. Avoid where possible |
| <b>Group</b> | Users with the same rights | No groups within groups. A user can be in several |
| <b>Role</b> | Programs, services, people for a time, other accounts | Has no password. Gives out <b>temporary</b> access |
| <b>Policy</b> | The rule itself, in JSON | Is attached to users, groups, roles, or to a thing (for example a bucket) |
| <b>IAM Identity Center</b> | <b>All the people</b> in a company | One login for all accounts |

An <b>AWS account</b> is something else: the container with everything in it, including the bill. Good practice: a separate account each for testing and for production. The wall between two accounts is thicker than any rule.

---

## Reading a policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "ReadReports",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::shop-reports/2026/*",
      "Condition": { "Bool": { "aws:SecureTransport": "true" } } }
  ]
}
```

"<b>Allow</b> to <b>read</b>, namely everything <b>under 2026 in the bucket shop-reports</b>, but only <b>if encrypted</b>." Four questions: effect, what, on what, under which condition. (With a policy attached to a <b>thing</b> there is a fifth: <code>Principal</code>, who?)

The <code>Version</code> is not a date to be updated. It is the version of the language, and always looks like this.

An <b>ARN</b> is the full address of a thing: <code>arn:aws:service:region:account:thing</code>.

---

## How is it decided?

![Three questions, in this order](cs-iam-decision.svg)

```py
from fnmatch import fnmatchcase
def decide(policies, action, resource):
    hits = [s["Effect"] for p in policies for s in p if any(fnmatchcase(action, a) for a in s["Action"]) and fnmatchcase(resource, s["Resource"])]
    if "Deny" in hits: return "no  (explicitly forbidden)"
    return "yes" if "Allow" in hits else "no  (nobody has allowed it)"
developer = [{"Effect": "Allow", "Action": ["s3:*"], "Resource": "arn:aws:s3:::shop-*"}]
guard = [{"Effect": "Deny", "Action": ["s3:Delete*"], "Resource": "arn:aws:s3:::shop-invoices/*"}]
for a, r in (("s3:GetObject", "shop-images/cat.png"), ("s3:DeleteObject", "shop-images/cat.png"), ("s3:DeleteObject", "shop-invoices/7.pdf"), ("ec2:StartInstances", "x")):
    print(f"{a:<20}{r:<22}{decide([developer, guard], a, 'arn:aws:s3:::' + r)}")
```

Output:

```text
s3:GetObject        shop-images/cat.png   yes
s3:DeleteObject     shop-images/cat.png   yes
s3:DeleteObject     shop-invoices/7.pdf   no  (explicitly forbidden)
ec2:StartInstances  x                     no  (nobody has allowed it)
```

(A model of the basic rule. The real thing also knows limits from the organisation, permissions boundaries and rules at the resource. The principle stays: <b>default no, allow makes yes, deny makes no for good</b>.)

And here the same against the simulator, with real AWS commands:

```py
import boto3, json
from moto import mock_aws
with mock_aws():
    iam = boto3.client("iam")
    trust = {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": "lambda.amazonaws.com"}, "Action": "sts:AssumeRole"}]}
    role = iam.create_role(RoleName="invoice-writer", AssumeRolePolicyDocument=json.dumps(trust))["Role"]
    rule = {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Action": "s3:PutObject", "Resource": "arn:aws:s3:::shop-invoices/*"}]}
    iam.put_role_policy(RoleName="invoice-writer", PolicyName="write-invoices", PolicyDocument=json.dumps(rule))
    got = boto3.client("sts").assume_role(RoleArn=role["Arn"], RoleSessionName="demo", DurationSeconds=3600)["Credentials"]
    print(role["Arn"]); print("temporary access:", sorted(k for k in got), "| begins with", got["AccessKeyId"][:4])
```

Output:

```text
arn:aws:iam::123456789012:role/invoice-writer
temporary access: ['AccessKeyId', 'Expiration', 'SecretAccessKey', 'SessionToken'] | begins with ASIA
```

A role always has <b>two</b> documents: <b>who may put it on?</b> (trust policy) and <b>what may you do in it?</b> (permissions). Temporary keys begin with <code>ASIA</code>, permanent ones with <code>AKIA</code>. If you find an <code>AKIA...</code> in a program, you have found a problem.

---

## How should it be today?

| Who | Not like this | But |
| --- | --- | --- |
| <b>Person</b> | IAM user with a key in <code>~/.aws/credentials</code> | IAM Identity Center or your company's login, then <code>aws sso login</code> |
| <b>Program on EC2, ECS, Lambda</b> | Key in the settings file | <b>Role</b>. The program receives and renews the access by itself |
| <b>Pod in EKS</b> | Key as a secret | EKS Pod Identity |
| <b>GitHub Actions</b> | Key in the repository's settings | OIDC: GitHub proves who it is, and gets a role for this one run |
| <b>Another company</b> | Give them a user | Role with an external ID |
| <b>Server outside AWS</b> | Permanent key | IAM Roles Anywhere, with certificates |

### Least privilege, realistically

Nobody knows beforehand exactly which rights are needed. So:

1. Begin with a ready-made AWS policy.
2. Let it run for some weeks.
3. <b>Access Analyzer</b> looks at what was really used and proposes a tighter policy.
4. Take away what nobody has used for 90 days.

In addition guard rails for everybody: in <b>Organizations</b> you can forbid things for whole accounts (SCP), for example "nobody switches off CloudTrail".

---

## Worked example: "Access Denied"

The most frequent error message of all. In this order:

1. <b>Who am I really?</b> <code>aws sts get-caller-identity</code>. Surprisingly often: somebody else.
2. <b>Which action exactly?</b> It is in the message. <code>ListBucket</code> applies to the bucket, <code>GetObject</code> to the content (<code>/*</code>). You need both lines.
3. <b>Is there a Deny somewhere?</b> In the bucket, in the organisation?
4. <b>Is it encrypted?</b> Then you also need the right to the KMS key.
5. <b>Is the role allowed to be put on at all?</b> (Trust policy)

What you do <b>not</b> do: write <code>"Action": "*"</code>, see that it works, and leave it like that.

---

## A key has ended up on GitHub

It takes <b>minutes</b> until programs find it. Immediately:

1. <b>Deactivate</b> the key. Do not only delete the commit.
2. Look in CloudTrail for what has happened with it. In <b>all</b> regions.
3. Look for new users, roles and servers.
4. Replace it, with a role if possible.

---

## Common mistakes

- <b>AdministratorAccess for everybody</b>, "just for now".
- <b>One shared user for the whole team.</b> Nobody knows who it was.
- <b>Only thinking of Allow.</b> For really important things add a Deny.
- <b><code>iam:PassRole</code> with <code>*</code>.</b> Then somebody can give a server more rights than they have themselves.
- <b>Never clearing up.</b> The trainee from 2021 is still an administrator.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a user and a role?

A user has permanent credentials and belongs to a person or system. A role has none, is assumed for a time and provides temporary credentials.
</toggle>

<toggle>
What happens if one policy allows and another denies?

The explicit deny wins.
</toggle>

<toggle>
What is the difference between identity-based and resource-based policies?

The former is attached to a user, group or role. The latter is attached to the resource itself and names who has access.
</toggle>

<toggle>
How does a program on EC2 get access to S3?

Through a role attached to the instance. The SDK fetches temporary credentials from the instance's metadata service.
</toggle>

<toggle>
What is a trust policy?

The part of a role that states who may assume it.
</toggle>

<toggle>
What does least privilege mean?

Giving only the rights that are needed for the task, on only the necessary resources.
</toggle>

---

## Interview cheatsheet

- No → allow → deny wins.
- Role = uniform, for hours.
- AKIA = permanent, ASIA = temporary.
- Two documents per role: who, what.
- First question: who am I?

## Where this leads

- [S3: Object Storage](/wiki/computer-science/s3-object-storage): rights at the bucket
- [Lambda: Code Without Servers](/wiki/computer-science/lambda-code-without-servers): every function has a role
- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): deploying without permanent keys
- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): the same question for the users of your app

Sources: [AWS, best practices in IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html), [How IAM works](https://docs.aws.amazon.com/IAM/latest/UserGuide/intro-structure.html). The role example ran against the simulator moto, not against AWS.
