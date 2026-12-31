---
title: "The Map of AWS Services"
slug: "the-map-of-aws-services"
section: "Cloud & DevOps"
group: "AWS"
order: 6006
icon: "🧭"
cover: "https://images.unsplash.com/photo-1780500098158-fb868d169a5b"
coverPosition: "50%"
---

<callout icon="🗺️" color="blue_bg">
<b>AWS has more than 200 services. For nine out of ten projects you need about fifteen of them.</b>

- Do not ask "what can this service do?", but <b>"what job do I have?"</b>
- Almost everything belongs to one of six groups: calculate, store, network, connect, protect, observe
- Services also disappear. Many lists on the internet name some that no longer exist
</callout>


<table-of-contents />

---

## In plain words

You go into a hardware store for the first time. 40,000 articles. Hopeless, if you walk through every aisle.

An experienced craftsman does it differently. He comes with a <b>job</b>: "I want to hang up a shelf." For that he needs four things: drill, plug, screw, spirit level. He knows the shelf with the drills. He ignores the garden department.

This page is the <b>plan of the store</b>, sorted by jobs. Read the fifteen most important ones. The rest you look up when you need it.

Where the comparison stops: in the hardware store a hammer is a hammer. At AWS there are often four services for the same task, because each appeared at a different time. That is why it says here which one you would normally take today.

---

## The fifteen you really need

![The most important services and how they belong together](cs-aws-map.svg)

| Job | Service | Page |
| --- | --- | --- |
| Who may do what? | <b>IAM</b> | [IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what) |
| A network of my own | <b>VPC</b> | [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network) |
| A computer | <b>EC2</b> | [EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers) |
| Its disk | <b>EBS</b> | [EBS and AMI: Disks and Machine Images](/wiki/computer-science/ebs-and-ami-disks-and-machine-images) |
| Files | <b>S3</b> | [S3: Object Storage](/wiki/computer-science/s3-object-storage) |
| A database | <b>RDS</b> / <b>Aurora</b> | [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases) |
| Key-value, enormous | <b>DynamoDB</b> | |
| Something very fast in between | <b>ElastiCache</b> | [ElastiCache](/wiki/computer-science/elasticache) |
| Code without a server | <b>Lambda</b> | [Lambda: Code Without Servers](/wiki/computer-science/lambda-code-without-servers) |
| Containers | <b>ECS</b> with Fargate, or <b>EKS</b> | [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate) |
| Distribute requests | <b>Elastic Load Balancing</b> | [Load balancer](/wiki/system-design/load-balancer) |
| Names | <b>Route 53</b> | [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book) |
| Close to the visitor | <b>CloudFront</b> | [CloudFront](/wiki/computer-science/cloudfront) |
| Queue, announcement | <b>SQS</b>, <b>SNS</b> | [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based) |
| What is going on? | <b>CloudWatch</b> | [CloudWatch](/wiki/computer-science/cloudwatch) |

---

## Which one should I take?

### Where does my program run?

![From "just run it" to "I want everything myself"](cs-aws-compute-choice.svg)

### Where do my data go?

| Data | Service |
| --- | --- |
| Files, images, backups | <b>S3</b> |
| Disk of one computer | <b>EBS</b> |
| Folder shared by several computers | <b>EFS</b> (Linux), <b>FSx</b> (Windows and special ones) |
| Archive for ten years | <b>S3 Glacier</b> |
| Tables with relations | <b>RDS</b>, <b>Aurora</b> |
| Key → value, millions per second | <b>DynamoDB</b> |
| Evaluating a lot | <b>Redshift</b>, or <b>Athena</b> directly on S3 |
| Network of relations | <b>Neptune</b> |
| Documents, compatible with MongoDB | <b>DocumentDB</b> |
| Full-text search | <b>OpenSearch Service</b> |

### How do parts talk to each other?

| I want to | Service |
| --- | --- |
| Put work aside, somebody will do it later | <b>SQS</b> |
| Tell several at once | <b>SNS</b> |
| "If this happens, do that", with rules | <b>EventBridge</b> |
| A never-ending stream of data | <b>Kinesis</b>, <b>MSK</b> (Kafka) |
| Several steps with conditions and repetition | <b>Step Functions</b> |
| An API to the outside | <b>API Gateway</b>, <b>AppSync</b> (GraphQL) |

---

## The rest, by department

| Department | Worth knowing |
| --- | --- |
| <b>Compute</b> | Elastic Beanstalk, Lightsail (simple small servers), Batch, Outposts, Compute Optimizer |
| <b>Network</b> | Transit Gateway, Direct Connect, Site-to-Site VPN, PrivateLink, Global Accelerator |
| <b>Security</b> | <b>KMS</b> (keys), <b>Secrets Manager</b>, Certificate Manager, Cognito (users of your app), WAF and Shield, GuardDuty (suspicious things), Inspector (holes), Macie (personal data in S3), Security Hub |
| <b>Developing</b> | CodeBuild, CodeDeploy, CodePipeline, CodeCommit, CodeArtifact, X-Ray, CloudShell |
| <b>Governance</b> | <b>CloudFormation</b>, <b>CloudTrail</b> (who did what?), Config, Systems Manager, Organizations, Control Tower, Trusted Advisor, Cost Explorer |
| <b>Data</b> | <b>Glue</b> (ETL and catalogue), <b>EMR</b> (Spark), Lake Formation, Quick Sight, DMS (move databases), DataSync |
| <b>AI</b> | <b>Bedrock</b> (language models of several makers), <b>SageMaker</b> (train your own), Textract, Transcribe, Polly, Translate, Rekognition, Comprehend |
| <b>Media, devices</b> | MediaConvert, MediaLive, IoT Core, Greengrass, GameLift |
| <b>Mail, contact</b> | SES (send mail), Connect (call centre) |

---

## What has gone

Lists of AWS services grow old quickly. Check on the official page before you build on something:

| Service in old lists | State at the end of 2026 | Instead |
| --- | --- | --- |
| <b>App Runner</b> | Closed to new customers since 30 April 2026 | ECS Express Mode |
| <b>Cloud9</b> | Closed to new customers since 2024 | Your own editor, CloudShell |
| <b>App Mesh</b> | Closed to new customers since 2024 | ECS Service Connect, VPC Lattice |
| <b>Pinpoint</b> | Switched off on 30 October 2026 | SES, Connect |
| <b>Elastic Transcoder</b>, <b>MediaStore</b> | Switched off | MediaConvert, S3 |
| <b>Kendra</b> | Closed to new customers since July 2026 | Search with Bedrock or OpenSearch |
| <b>Managed Blockchain</b> | Ends in September 2027 | |
| <b>CloudWatch Events</b> | Now called <b>EventBridge</b> | |
| <b>Elasticsearch Service</b> | Now called <b>OpenSearch Service</b> | |
| <b>QLDB, OpsWorks, Data Pipeline, Honeycode, Sumerian, RoboMaker, Lumberyard, DeepLens</b> | No longer for new projects | |

The lesson: for the core take things that <b>many</b> use. The probability that S3 or EC2 will be switched off is tiny. With a niche service from last year it is not.

---

## Worked example: an online shop

1. Name → <b>Route 53</b>. Images and pages → <b>S3</b> behind <b>CloudFront</b>, with <b>WAF</b> in front.
2. Program → <b>ECS with Fargate</b>, behind a <b>load balancer</b>, in two zones.
3. Orders → <b>RDS for PostgreSQL</b> with a standby. Shopping baskets → <b>ElastiCache</b>.
4. "Order received" → <b>SNS</b> → one queue (<b>SQS</b>) each for invoice, warehouse, mail. Processed by <b>Lambda</b>.
5. Database password → <b>Secrets Manager</b>. Rights → <b>IAM roles</b>.
6. Watch → <b>CloudWatch</b>. Who changed what → <b>CloudTrail</b>.

Twelve services. A real, medium-sized shop needs no more.

---

## Common mistakes

- <b>Wanting to know all of them.</b>
- <b>Choosing a service because it is new.</b>
- <b>Three queues, because each team took a different one.</b>
- <b>Trusting old lists.</b>
- <b>Forgetting that every service has limits</b> (quotas). Check them before the launch.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between SQS, SNS and EventBridge?

SQS is a queue from which one consumer takes each message. SNS sends each message to all subscribers. EventBridge distributes events by rules that look at the content.
</toggle>

<toggle>
When DynamoDB, when RDS?

DynamoDB for very high load with known, simple accesses by key. RDS for relations, flexible queries and transactions across tables.
</toggle>

<toggle>
What is the difference between CloudWatch and CloudTrail?

CloudWatch shows how systems are doing (metrics, logs). CloudTrail records who called which API.
</toggle>

<toggle>
What is the difference between EBS, EFS and S3?

EBS is a disk for one computer. EFS is a shared file system. S3 is object storage over HTTP without a file system.
</toggle>

<toggle>
What are managed services?

Services in which AWS takes over operation: updates, backups, failover. You pay more and have less work.
</toggle>

---

## Interview cheatsheet

- Job first, then service.
- SQS = one. SNS = all. EventBridge = rules.
- CloudWatch = how. CloudTrail = who.
- Look at the lifecycle page before you build.

## Where this leads

- [AWS: Regions, Zones and the Big Picture](/wiki/computer-science/aws-regions-zones-and-the-big-picture): regions and zones
- [Cloud Models: Public, Private, IaaS, PaaS and SaaS](/wiki/computer-science/cloud-models-public-private-iaas-paas-and-saas): how much do you want to do yourself?
- [API Design](/wiki/system-design/api-design): what goes in front of it
- [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code): creating all of this without clicking

Sources: [AWS, product lifecycle](https://aws.amazon.com/products/lifecycle), [AWS, availability changes March 2026](https://aws.amazon.com/about-aws/whats-new/2026/03/aws-service-availability), [June 2026](https://aws.amazon.com/about-aws/whats-new/2026/06/aws-service-availability/).
