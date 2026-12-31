---
title: "Deploy on Plain EC2"
slug: "deploy-on-plain-ec2"
section: "Cloud & DevOps"
group: "Deployment Walkthroughs"
order: 6026
icon: "🛠️"
cover: "https://images.unsplash.com/photo-1536846511313-4b07b637bff9"
coverPosition: "50%"
---

<callout icon="🛠️" color="orange_bg">
<b>The oldest way: rent a computer, install everything yourself, start the program. You do each step by hand once, and afterwards you understand what all the other ways do for you.</b>

- Nginx outside, your program behind it, the database deeper still
- <b>systemd</b> starts the program again after a crash and after a restart of the computer
- Do it once by hand, then as a <b>script</b>. Never a second time by hand
</callout>


<table-of-contents />

---

## In plain words

You move into an <b>empty shop</b>. First you need a door, electricity and a lock. Then shelves. Then the goods. Then somebody who is there even when you are asleep. And a sign outside.

- Empty room = the <b>EC2 instance</b>
- Door and lock = <b>security group</b>
- Shelves = <b>Node.js, Nginx</b>
- Goods = <b>your program</b>
- The night watchman = <b>systemd</b>
- The sign = <b>domain and certificate</b>

With the other ways (containers, Beanstalk) you move into a furnished shop. More convenient, but you do not learn where the pipes are.

Where the comparison stops: a shop can not be copied in five minutes. A server can, if you have written the steps down.

---

## What we build

![From outside to inside](cs-deploy-ec2-arch.svg)

| Part | Where | Who may get in |
| --- | --- | --- |
| Web server with Nginx | Public subnet | Everyone, only 80 and 443 |
| Program (Node.js) | Private subnet | Only the web server, port 3000 |
| Database | Private subnet | Only the program |

For a first try both fit on <b>one</b> computer. Then the program listens only on 127.0.0.1.

(The AWS and <code>sudo</code> steps on this page were not run here. They were checked against the documentation in December 2026. What has an output below it really ran.)

---

## Step 0: does it run on your own computer?

This small program is used in all six walkthroughs:

```js
const express = require("express");
const app = express(), notes = ["buy milk"];
app.use(express.json());
app.get("/health", (req, res) => res.json({ ok: true }));
app.get("/api/notes", (req, res) => res.json(notes));
app.post("/api/notes", (req, res) => { notes.push(req.body.text); res.status(201).json(notes); });
const server = app.listen(process.env.PORT || 3000, process.env.HOST || "0.0.0.0", () => console.log("ready"));
process.on("SIGTERM", () => server.close(() => { console.log("finished cleanly"); process.exit(0); }));
```

Four things make it <b>fit for deployment</b>: the port comes from outside, there is a health address, it writes to the console instead of into a file, and it finishes tidily when asked.

```bash
PORT=8110 HOST=127.0.0.1 node server.js > log & P=$!; sleep 1
curl -s localhost:8110/health; echo; curl -s -X POST -H 'content-type: application/json' -d '{"text":"post letter"}' localhost:8110/api/notes; echo
kill $P; wait $P; echo "exit code $?"; cat log
```

Output:

```text
{"ok":true}
["buy milk","post letter"]
exit code 0
ready
finished cleanly
```

(The notes are only in memory. In reality they belong in a database: [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases).)

---

## Step 1: the network

In the AWS console under VPC there is "Create VPC → <b>VPC and more</b>". It creates in one go: the network, two public and two private subnets in two zones, routes, internet gateway and, if you like, a NAT gateway (<b>costs money by the hour</b>) and an S3 endpoint. What these are: [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network).

Then two <b>security groups</b>:

- <i>web</i>: in on 80 and 443 from everywhere
- <i>app</i>: in on 3000 only from the group <i>web</i>

Port 22 stays closed. We come in through <b>Session Manager</b>.

---

## Step 2: the computers

Two instances, for example <code>t4g.small</code> with Ubuntu LTS:

- <i>web</i> in a public subnet, <i>app</i> in a private one
- Both with an IAM role that has the policy <code>AmazonSSMManagedInstanceCore</code>. That is what Session Manager needs
- The private one needs a way out for the installation: NAT gateway or endpoints

Log in: in the console "Connect → Session Manager", or

```bash
aws ssm start-session --target <instance-id>
```

---

## Step 3: the program

On the <i>app</i> computer:

```bash
sudo apt-get update && sudo apt-get -y upgrade
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs git

sudo useradd --system --create-home --home-dir /srv/notes notes      # a user of its own, without rights
sudo -u notes git clone <address-of-your-repository> /srv/notes/app
cd /srv/notes/app && sudo -u notes npm ci --omit=dev                 # exactly the versions from the lock file
```

What many instructions do differently, and why not here:

- <code>sudo npm install</code>: installs as root and may take newer versions than tested.
- Starting TypeScript with <code>ts-node</code> in production: slow start, more memory. Build beforehand (<code>npm run build</code>), then start the JavaScript.
- Running as <code>ubuntu</code> or <code>root</code>: if somebody breaks into the program, he has everything.

### The night watchman

If you start it with <code>node server.js</code>, it is dead as soon as you log out. <b>systemd</b> is already on every Linux. The file <code>/etc/systemd/system/notes.service</code>:

```ini
[Unit]
Description=Notes
After=network-online.target
Wants=network-online.target

[Service]
User=notes
WorkingDirectory=/srv/notes/app
Environment=NODE_ENV=production PORT=3000
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=full

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now notes        # start now and after every restart
systemctl status notes
journalctl -u notes -f                   # read the output along
```

Checking such a file is possible without starting it. Here with the real file and with a typing mistake:

```bash
systemd-analyze verify ./notes.service 2>&1 | grep notes.service || echo "notes.service: no mistakes"
systemd-analyze verify ./wrong.service 2>&1 | grep wrong.service | sed -E 's/^.*wrong.service:/wrong.service:/' | head -3
```

Output:

```text
notes.service: no mistakes
wrong.service:10: Unknown key name 'ExecStrat' in section 'Service', ignoring.
wrong.service:11: Failed to parse service restart specifier, ignoring: allways
wrong.service: Service has no ExecStart=, ExecStop=, or SuccessAction=. Refusing.
```

<b>PM2</b>, which many Node instructions use, can do the same and in addition start several copies. But it has to be started itself after a reboot (<code>pm2 startup</code>, <code>pm2 save</code>), which is forgotten again and again.

---

## Step 4: the web server

On the <i>web</i> computer <code>sudo apt-get install -y nginx</code>, then in <code>/etc/nginx/sites-available/notes</code>:

```nginx
server {
    listen 80;
    server_name notes.example.com;
    root /srv/notes-frontend;

    location / { try_files $uri /index.html; }
    location /api/ {
        proxy_pass http://<private-address-of-the-app-computer>:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/notes /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

The interplay, really tried out on one computer:

```bash
PORT=8111 HOST=127.0.0.1 node server.js > /dev/null & P=$!; sleep 1; ./nginx.sh up
echo "page:            $(curl -s localhost:8100/)"; echo "through nginx:   $(curl -s localhost:8100/api/notes)"
kill $P; wait $P 2>/dev/null; echo "program gone:    $(curl -s -o /dev/null -w '%{http_code}' localhost:8100/api/notes), but the page still comes: $(curl -s -o /dev/null -w '%{http_code}' localhost:8100/)"
./nginx.sh down
```

Output:

```text
page:            <h1>Notes</h1>
through nginx:   ["buy milk"]
program gone:    502, but the page still comes: 200
```

(<code>nginx.sh</code> is a small helper of mine that starts Nginx with a test configuration.) <b>502</b> therefore means: Nginx is fine, look at the program. All about the configuration: [Nginx](/wiki/computer-science/nginx).

If your frontend is <b>Next.js</b> with server rendering, it is itself a program. Then a second systemd service with <code>next start</code> takes the place of <code>root</code>, and Nginx forwards <code>/</code> as well.

---

## Step 5: name and HTTPS

1. Give the <i>web</i> computer a fixed address (<b>Elastic IP</b>).
2. Create an <b>A record</b> for the name with your domain provider: [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book).
3. Fetch the certificate:

```bash
sudo snap install --classic certbot
sudo certbot --nginx -d notes.example.com
```

Certbot changes the Nginx file and renews by itself. Port 80 must remain open for that.

---

## The same as a script

Everything from step 3 in one file, which you hand over as <b>user data</b> when starting. It runs once, as root:

```bash
#!/bin/bash
set -euxo pipefail
apt-get update
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt-get install -y nodejs git
id notes || useradd --system --create-home --home-dir /srv/notes notes
[ -d /srv/notes/app ] || sudo -u notes git clone <address-of-your-repository> /srv/notes/app
cd /srv/notes/app && sudo -u notes npm ci --omit=dev
cp deploy/notes.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now notes
```

If it goes wrong: <code>/var/log/cloud-init-output.log</code>. The two lines with <code>||</code> make sure that a second run does no harm.

Next step: make a finished image from it ([EBS and AMI: Disks and Machine Images](/wiki/computer-science/ebs-and-ami-disks-and-machine-images)) and let an Auto Scaling group start several of them ([EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers)).

---

## A new version

![A signpost instead of overwriting](cs-deploy-ec2-release.svg)

Do not overwrite the running files. Put each version into its <b>own folder</b> and turn a link round:

```bash
mkdir -p releases/1 releases/2 && echo "version 1" > releases/1/app && echo "version 2 (broken)" > releases/2/app
turn() { ln -sfn releases/$1 new && mv -T new current; }                  # in one go, there is no moment without a version
turn 1; cat current/app; turn 2; cat current/app; echo "back:"; turn 1; cat current/app
```

Output:

```text
version 1
version 2 (broken)
back:
version 1
```

After that <code>sudo systemctl restart notes</code>. The way back takes one second, because the old version is still there. With only one computer there is a short gap when restarting. If you do not want that, you need two behind a load balancer.

---

## What it costs, what it saves

Two small computers, disks and public address are around <b>$30</b> a month. A NAT gateway adds more than that again. In return: full control, no new concepts.

What stays with you: security updates, monitoring, backups, growing, certificates. For one application this is fine. For the third one you wish you had containers.

---

## Common mistakes

- <b>Port 22 open to the world.</b>
- <b>Program reachable from outside on port 3000.</b>
- <b>Runs in the terminal window</b>, and dies with it.
- <b>Everything as root.</b>
- <b>No script.</b> "I still have to write that down some time."
- <b>Passwords in the repository.</b> Parameter Store or Secrets Manager, read with the role of the instance.
- <b>Disk full of logs.</b>

---

## Deep dive (interview Q&A)

<toggle>
Why put Nginx in front of Node?

For HTTPS, static files, compression, limits and several programs under one address. Node is relieved and not directly reachable.
</toggle>

<toggle>
What does systemd do for a program?

Starts it when booting, restarts it after a crash, collects its output and runs it under its own user.
</toggle>

<toggle>
How do you reach a server in a private subnet?

With Session Manager, without an open port. Formerly through a bastion host.
</toggle>

<toggle>
How do you deliver a new version without a gap?

At least two instances behind a load balancer, updated one after the other, with a health check.
</toggle>

<toggle>
What is user data?

A script that runs on the first start of the instance.
</toggle>

<toggle>
Why npm ci and not npm install?

It installs exactly what is in the lock file, and fails if the lock file does not fit.
</toggle>

---

## Interview cheatsheet

- Web public, program private.
- Own user, systemd, health address.
- nginx -t, reload.
- Version folder + link = quick way back.
- Script → image → Auto Scaling.

## Where this leads

- [Deploy on EC2 with Docker Compose](/wiki/computer-science/deploy-on-ec2-with-docker-compose): the same computer, but with containers
- [Nginx](/wiki/computer-science/nginx): the web server in detail
- [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code): writing the network down too
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): new versions in larger systems

Sources: [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html), [AWS, Session Manager](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html), [Certbot](https://certbot.eff.org/instructions).
