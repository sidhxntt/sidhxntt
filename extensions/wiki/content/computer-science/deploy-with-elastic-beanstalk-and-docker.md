---
title: "Deploy with Elastic Beanstalk and Docker"
slug: "deploy-with-elastic-beanstalk-and-docker"
section: "Cloud & DevOps"
group: "Deployment Walkthroughs"
order: 6028
icon: "🌱"
cover: "https://images.unsplash.com/photo-1696824711733-2e3dcd89d0f9"
coverPosition: "50%"
---

<callout icon="🌱" color="green_bg">
<b>Elastic Beanstalk takes your folder and turns it into a running website: server, load balancer, growth, monitoring. You keep access to everything underneath.</b>

- <code>eb init</code>, <code>eb create</code>, <code>eb deploy</code>. That is almost all
- With a Compose file, <b>port 80</b> of the computer must lead to one of your containers
- Beanstalk itself costs nothing. The servers it starts do
</callout>


<table-of-contents />

---

## In plain words

You want to open a café, but not to do plumbing. A <b>shop fitter</b> asks you: which kind of café, how big? A week later everything is there: water, electricity, till. The pipes belong to you, you may even change them. But as long as everything runs, you do not have to know where they are.

Where the comparison stops: a shop fitter goes home afterwards. Beanstalk stays, watches over the servers and exchanges broken ones.

What such a service is among the other models (it is a <b>PaaS</b>): [Cloud Models: Public, Private, IaaS, PaaS and SaaS](/wiki/computer-science/cloud-models-public-private-iaas-paas-and-saas).

---

## What it sets up

![You supply the folder, it does the rest](cs-deploy-eb-arch.svg)

| Word | Meaning |
| --- | --- |
| <b>Application</b> | The bracket around everything, for example "notes" |
| <b>Version</b> | One uploaded state of your folder |
| <b>Environment</b> | One running installation: <i>notes-test</i>, <i>notes-prod</i> |
| <b>Platform</b> | What is on the servers: Docker, Node.js, Python, Java, … on Amazon Linux 2023 |

There are two sizes: <b>single instance</b> (one server, cheap, for trying out) and <b>load balanced</b> (several, with growth).

(The <code>eb</code> commands were not run here. They were checked against the AWS documentation in December 2026. What has an output below it really ran.)

---

## Step 1: the folder

```txt
notes/
  docker-compose.yml
  proxy/nginx.conf
  frontend/   Dockerfile, ...
  backend/    Dockerfile, ...
```

The <code>docker-compose.yml</code>:

```yaml
services:
  proxy:
    image: nginx:1.29-alpine
    ports: ["80:80"]                # this line decides whether anything can be reached
    volumes:
      - ./proxy/nginx.conf:/etc/nginx/nginx.conf:ro
    depends_on: [frontend, backend]
  frontend:
    build: ./frontend
    expose: ["3000"]
  backend:
    build: ./backend
    expose: ["5000"]
    env_file: .env                  # is written by Beanstalk
```

A trap that is in many instructions: there the frontend has <code>"3000:3000"</code> and the backend <code>"5000:5000"</code>, and nothing on 80. On the laptop that works. In Beanstalk the load balancer knocks on <b>port 80</b> of the computer. With Compose, Beanstalk does <b>not</b> put an Nginx in front itself, it assumes that you bring one along. The result would be <b>502</b>. A small check before uploading:

```bash
for f in old.yml good.yml; do echo "$f: $(docker compose -f $f config --format json 2>/dev/null | python3 -c "import json,sys; p=[(n,x['published']) for n,s in json.load(sys.stdin)['services'].items() for x in s.get('ports',[])]; hit=[n for n,q in p if q=='80']; print('port 80 leads to', hit[0] if hit else 'NOBODY. Open are only '+', '.join(q for _,q in p))")"; done
```

Output:

```text
old.yml: port 80 leads to NOBODY. Open are only 5000, 3000
good.yml: port 80 leads to proxy
```

The <code>proxy/nginx.conf</code> sends <code>/api/</code> to <code>backend:5000</code> and everything else to <code>frontend:3000</code>. How: [Nginx](/wiki/computer-science/nginx).

With only <b>one</b> container you need neither Compose nor a proxy. A <code>Dockerfile</code> with <code>EXPOSE 3000</code> is enough, and Beanstalk puts Nginx in front by itself.

---

## Step 2: set up

Install the EB CLI (<code>pipx install awsebcli</code>, or with Homebrew) and sign in to AWS, best through IAM Identity Center and without a permanent key ([IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what)). Then:

```bash
cd notes
eb init -p "Docker running on 64bit Amazon Linux 2023" notes --region eu-central-1
eb create notes-test --single
```

<code>eb create</code> takes about five minutes. Without <code>--single</code> you get the variant with a load balancer. What is uploaded is what is in <b>Git</b> (the last commit). Changes that are not committed do not go along, unless you write <code>eb deploy --staged</code>. This confuses everyone once.

---

## Step 3: settings

```bash
eb setenv DB_HOST=<address-of-your-database> LOG_LEVEL=info
eb printenv
```

Beanstalk puts these values into a file called <code>.env</code> next to your Compose file, which is why there is <code>env_file: .env</code> above. For passwords rather Secrets Manager.

The <b>database</b> does not belong in the Compose file (servers here are disposable), and not "attached" to the environment either. That is offered in the console, but then the database may disappear together with the environment. Create it separately: [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases).

---

## Step 4: deliver, look, tidy up

```bash
eb deploy                  # new version
eb status                  # what is running, how is it doing?
eb health --refresh        # live
eb logs                    # if not
eb open                    # in the browser
eb terminate notes-test    # remove everything. Otherwise it goes on costing money
```

---

## How a new version gets out

This is the most important setting, and the default is the crudest:

```py
servers = 4
def show(name, steps): print(f"{name:<26}" + " | ".join(steps))
show("All at once (default)", ["0 of 4 serve", "4 new"])
show("Rolling, 2 at a time", ["2 old", "2 new", "4 new"])
show("Rolling + extra batch", ["4 old, 2 new are starting", "2 old, 2 new", "4 new"])
show("Immutable", ["4 old, 4 new are starting", "4 new"])
print("lowest capacity:   ", {"all at once": 0, "rolling": 2, "rolling + extra": 4, "immutable": 4}, "of", servers)
```

Output:

```text
All at once (default)     0 of 4 serve | 4 new
Rolling, 2 at a time      2 old | 2 new | 4 new
Rolling + extra batch     4 old, 2 new are starting | 2 old, 2 new | 4 new
Immutable                 4 old, 4 new are starting | 4 new
lowest capacity:    {'all at once': 0, 'rolling': 2, 'rolling + extra': 4, 'immutable': 4} of 4
```

- <b>All at once:</b> quick, but with a gap. For testing.
- <b>Immutable:</b> new servers beside the old ones. The way back is simply to throw the new ones away. For production.
- <b>Blue-green:</b> second environment, then <code>eb swap</code> exchanges the addresses. The old one remains until you are sure.

What is behind these words in general: [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

---

## Going further

- Folder <code>.ebextensions/</code>: files with settings for the environment (number of servers, health address, additional AWS resources).
- Folder <code>.platform/hooks/</code>: scripts before and after delivery.
- <code>eb config save</code>: put the settings of an environment into a file. Otherwise they exist only in the console, and nobody can build it again.

```yaml
option_settings:
  aws:elasticbeanstalk:environment:process:default:
    HealthCheckPath: /health
  aws:elasticbeanstalk:command:
    DeploymentPolicy: Immutable
  aws:autoscaling:asg:
    MinSize: 2
    MaxSize: 6
```

---

## Does it still fit?

Beanstalk has existed since 2011, and it is still maintained. It is a good choice if you want to have <b>servers</b> without looking after them, or if a course or a company uses it.

For new container projects many take <b>ECS</b> today: the images are built once and not on every server, and nothing runs on your own computers. With <b>Express Mode</b> that is just as simple by now: [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate).

| | Beanstalk | ECS on Fargate |
| --- | --- | --- |
| You supply | A folder | An image |
| Runs on | EC2 in your account | Computers of AWS |
| Logging in to the server | Possible | Not (only into the container) |
| New version | Minutes | A minute or two |

---

## Common mistakes

- <b>Nothing on port 80.</b>
- <b>Not committed</b>, and wondering why the old version is running.
- <b>Database in the environment.</b>
- <b>Building on the small server.</b> A Next.js build needs more memory than a micro instance has. Better to build images beforehand and only name them in the Compose file.
- <b>Environment forgotten.</b> It costs money by the hour.
- <b>All at once in production.</b>
- <b>Settings clicked together</b> and never saved.

---

## Deep dive (interview Q&A)

<toggle>
What is Elastic Beanstalk?

A PaaS that builds the usual infrastructure from your code: EC2, Auto Scaling, load balancer, monitoring. The resources lie in your account.
</toggle>

<toggle>
What is the difference between an application and an environment?

The application is the bracket with all versions. An environment is a running installation of one of them.
</toggle>

<toggle>
Which delivery policies are there?

All at once, rolling, rolling with an additional batch, immutable, traffic splitting, and blue-green through swapping addresses.
</toggle>

<toggle>
What do you have to watch out for with Docker Compose?

A container must publish port 80, because Beanstalk does not provide its own proxy then.
</toggle>

<toggle>
What does it cost?

Nothing itself, only the resources it creates.
</toggle>

<toggle>
Beanstalk or ECS?

Beanstalk for the simple way from code to servers, ECS for containers with finer control and without your own servers.
</toggle>

---

## Interview cheatsheet

- init, create, deploy, terminate.
- Compose: port 80 is yours.
- Database separately.
- Immutable or blue-green in production.
- Save the configuration in files.

## Where this leads

- [Cloud Models: Public, Private, IaaS, PaaS and SaaS](/wiki/computer-science/cloud-models-public-private-iaas-paas-and-saas): what a PaaS is
- [Docker](/wiki/computer-science/docker): what is in the folder
- [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate): the way without servers
- [Deploy on EC2 with Docker Compose](/wiki/computer-science/deploy-on-ec2-with-docker-compose): the same Compose file by hand

Sources: [AWS, Docker Compose quick start](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/docker-compose-quickstart.html), [Docker settings](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/create_deploy_docker.container.console.html), [eb init](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/eb3-init.html).
