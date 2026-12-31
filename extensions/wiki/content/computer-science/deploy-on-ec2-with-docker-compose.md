---
title: "Deploy on EC2 with Docker Compose"
slug: "deploy-on-ec2-with-docker-compose"
section: "Cloud & DevOps"
group: "Deployment Walkthroughs"
order: 6027
icon: "📦"
cover: "https://images.unsplash.com/photo-1534732806146-b3bf32171b48"
coverPosition: "50%"
---

<callout icon="📦" color="blue_bg">
<b>One computer, one file, one command. For small projects this is often the best way: containers, but no harbour master.</b>

- Build the image on your side, put it in a registry, <b>only fetch</b> it on the server
- <code>compose.yaml</code> describes program, database and HTTPS together
- One server = one point of failure. Backups are not optional
</callout>


<table-of-contents />

---

## In plain words

A <b>food truck</b> instead of a restaurant. Kitchen, fridge and counter are in one vehicle, everything pre-packed. You drive up, open the hatch, and it works.

For a street festival that is perfect. If the truck breaks down, there is nothing to eat. And if five hundred people come, a second fridge does not help either.

Where the comparison stops: a second truck would have to be bought. A second server is there in two minutes, provided your data are not in the first one.

What Docker and Compose are: [Docker](/wiki/computer-science/docker). The app is the same as in [Deploy on Plain EC2](/wiki/computer-science/deploy-on-plain-ec2).

---

## What we build

![Everything in one file](cs-deploy-compose-arch.svg)

(The steps on AWS were not run here. What has an output below it really ran.)

---

## Step 1: build the image and put it in the registry

<b>Not on the server.</b> Building needs a lot of memory, and a small server simply falls over.

```bash
aws ecr create-repository --repository-name notes --region eu-central-1
aws ecr get-login-password --region eu-central-1 | docker login --username AWS --password-stdin <account>.dkr.ecr.eu-central-1.amazonaws.com
docker buildx build --platform linux/arm64 -t <account>.dkr.ecr.eu-central-1.amazonaws.com/notes:1.0.0 --push .
```

<code>--platform</code> must fit the server: <code>linux/arm64</code> for t4g and other g types, <code>linux/amd64</code> for the rest. A Mac builds arm64 by default.

---

## Step 2: the server

An instance as in [Deploy on Plain EC2](/wiki/computer-science/deploy-on-plain-ec2), with <b>20 to 30 GB</b> of disk (images take up space) and a role with <code>AmazonSSMManagedInstanceCore</code> and <code>AmazonEC2ContainerRegistryPullOnly</code>. Then the server may fetch images without a password lying around.

Install Docker from Docker's own source, for example on Ubuntu:

```bash
curl -fsSL https://get.docker.com | sudo sh
docker compose version
```

The old way (<code>docker-compose</code> 1.29 as a single file) is no longer maintained. Compose is now part of Docker, <b>without a hyphen</b>.

A note on <code>sudo usermod -aG docker ubuntu</code>, which is in almost all instructions: whoever is in this group can become root. That is convenient, but not harmless.

---

## Step 3: the file

<code>/srv/notes/compose.yaml</code>:

```yaml
services:
  web:
    image: caddy:2
    restart: unless-stopped
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - certificates:/data
    depends_on:
      app: { condition: service_healthy }

  app:
    image: ${REGISTRY:?missing}/notes:${TAG:?missing}
    restart: unless-stopped
    env_file: app.env
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
      interval: 10s
    depends_on:
      db: { condition: service_healthy }
    mem_limit: 512m

  db:
    image: postgres:18
    restart: unless-stopped
    env_file: db.env
    volumes: ["data:/var/lib/postgresql"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s

volumes:
  data:
  certificates:
```

And the <code>Caddyfile</code>. Caddy is a web server that fetches the certificate by itself:

```txt
notes.example.com {
    reverse_proxy app:3000
}
```

What is behind it:

- Only <b>web</b> has <code>ports</code>. The program and the database can not be reached from outside, but they find each other by name.
- <code>restart: unless-stopped</code>: starts again after a crash and after a reboot.
- <code>:?missing</code>: without a version Compose refuses to start, instead of taking just anything.
- <code>app.env</code> and <code>db.env</code> hold the passwords. Rights <code>600</code>, not in Git, not sent by <code>scp</code> from laptop to laptop.

The file was checked here:

```bash
echo "without a version: $(docker compose config 2>&1 | grep -o 'required variable.*' | head -1)"
export REGISTRY=example TAG=1.0.0; docker compose config --quiet && echo "with a version: file is all right"
docker compose config --format json | python3 -c "import json,sys; s=json.load(sys.stdin)['services']; [print(' ', n, '| open to the outside:', [p['published'] for p in v.get('ports', [])] or 'nothing') for n, v in s.items()]"
```

Output:

```text
without a version: required variable REGISTRY is missing a value: missing
with a version: file is all right
  app | open to the outside: nothing
  db | open to the outside: nothing
  web | open to the outside: ['80', '443']
```

<b>Beware of the firewall:</b> Docker enters its ports into the firewall itself. A rule in <code>ufw</code> does <b>not</b> protect a database with <code>ports: 5432:5432</code>. So do not give it any ports, and let the security group in front take care of the rest.

---

## Step 4: start

```bash
aws ecr get-login-password --region eu-central-1 | docker login --username AWS --password-stdin <account>.dkr.ecr.eu-central-1.amazonaws.com
export REGISTRY=<account>.dkr.ecr.eu-central-1.amazonaws.com TAG=1.0.0
docker compose up -d --wait
docker compose ps
docker compose logs -f app
```

Does it really come back after a crash? Tried out with a mini container that gives up after a second:

```bash
docker run -d --name watch --network none --restart unless-stopped mini:1 sh -c 'echo started; sleep 1; exit 1' >/dev/null
sleep 6; n=$(docker inspect watch --format '{{.RestartCount}}'); [ $n -ge 2 ] && echo "crashed several times, started again each time: yes"
docker stop -t 1 watch >/dev/null; sleep 2; echo "stopped by hand, stays: $(docker inspect watch --format '{{.State.Status}}')"; docker rm watch >/dev/null
```

Output:

```text
crashed several times, started again each time: yes
stopped by hand, stays: exited
```

The pauses between the attempts double. So a program that is permanently broken does not eat up the whole processor.

---

## A new version

```bash
export TAG=1.1.0
docker compose pull app && docker compose up -d --wait app
docker image prune -f        # throw away old images, otherwise the disk fills up
```

And back: <code>TAG=1.0.0</code>, same command. There is a gap of a few seconds, because the old container stops before the new one starts. For most small projects that is acceptable.

Automatic: the pipeline builds the image and then sends the server a command through Session Manager (<code>aws ssm send-command</code>): [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines).

---

## Backup

The database lives on the disk of <b>one</b> computer. Every night, by cron or a systemd timer:

```bash
docker compose exec -T db pg_dump -U postgres --format=custom notes | aws s3 cp - s3://<your-backup-bucket>/notes/$(date +%F).dump
```

Plus a daily snapshot of the disk. And once a quarter <b>restore it</b>, otherwise you do not know whether it works: [Backup and Recovery](/wiki/computer-science/backup-and-recovery).

Better still: do not run the database here at all, but take RDS. Then the server is disposable: [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases).

---

## Where it ends

| Question | Answer with one server |
| --- | --- |
| More visitors | A larger instance. That goes surprisingly far |
| Server fails | Everything is gone until you have set up a new one |
| Updates without a gap | Only with tricks |
| Several developers, many services | Becomes confusing |

(<code>docker compose up --scale app=3</code> starts three copies, but on the same computer. Against its failure that does not help.)

When this begins to hurt, move on: [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate). Your image stays the same.

---

## Common mistakes

- <b>Building on the server.</b>
- <b><code>ports</code> on the database.</b>
- <b><code>latest</code></b>, so that nobody knows what is running and there is no way back.
- <b>Intel image on an ARM server</b>, or the other way round.
- <b>Disk full</b> of old images and logs. Limit the logs (<code>max-size</code>) in Docker.
- <b><code>docker compose down -v</code>.</b> The <code>-v</code> also deletes the database.
- <b>No backup outside the server.</b>

---

## Deep dive (interview Q&A)

<toggle>
When is Compose enough in production?

With one server, few services, and if a short outage is acceptable.
</toggle>

<toggle>
Why not build on the server?

It costs memory and time, needs the source code and build tools there, and what runs is not what was tested.
</toggle>

<toggle>
How does the server get images from ECR without a stored password?

Through its IAM role. The login command fetches a temporary password valid for 12 hours.
</toggle>

<toggle>
Why does ufw not protect published ports?

Docker writes its own rules, which take effect before those of ufw.
</toggle>

<toggle>
What does unless-stopped mean?

Always restart, except if the container was stopped by hand.
</toggle>

<toggle>
How would you add high availability?

Database out to RDS, at least two servers behind a load balancer, or straight to ECS.
</toggle>

---

## Interview cheatsheet

- Build outside, fetch inside.
- Only the web container has ports.
- Role instead of password for ECR.
- Version fixed, way back = old number.
- Backup away from the server, tested.

## Where this leads

- [Docker](/wiki/computer-science/docker): layers, volumes, health checks
- [Deploy with ECR, ECS and Fargate](/wiki/computer-science/deploy-with-ecr-ecs-and-fargate): the next size up
- [Deploy with Elastic Beanstalk and Docker](/wiki/computer-science/deploy-with-elastic-beanstalk-and-docker): let AWS look after the server
- [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate): which container service?

Sources: [Docker, install on Ubuntu](https://docs.docker.com/engine/install/ubuntu/), [Docker and ufw](https://docs.docker.com/engine/network/packet-filtering-firewalls/), [AWS, ECR login](https://docs.aws.amazon.com/AmazonECR/latest/userguide/registry_auth.html), [Caddy](https://caddyserver.com/docs/automatic-https).
