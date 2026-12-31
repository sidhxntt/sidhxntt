---
title: "Docker"
slug: "docker"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6019
icon: "🐳"
cover: "https://images.unsplash.com/photo-1784116740430-8a5ebc57cddf"
coverPosition: "50%"
---

<callout icon="🐳" color="blue_bg">
<b>Docker packs a program together with everything it needs into a sealed box. The box runs the same on your laptop as on the server.</b>

- <b>Image</b> = the recipe, frozen. <b>Container</b> = one meal cooked from it, running right now
- An image is made of <b>layers</b>. Order in the Dockerfile = seconds or minutes when building
- A container is <b>disposable</b>. What should stay belongs in a <b>volume</b>
</callout>


<table-of-contents />

---

## In plain words

"It works on my computer!" Yes, because on your computer there is Python 3.13, a certain library and a setting you made two years ago and forgot. On the server there is none of that.

Think of a <b>ready meal</b>:

- The <b>Dockerfile</b> is the recipe.
- The <b>image</b> is the finished, deep-frozen pack. It does not change any more.
- The <b>container</b> is the pack in the microwave: warm, running, and afterwards the plate goes into the bin. You can warm up ten packs of the same meal at once.
- The <b>registry</b> is the supermarket freezer from which everyone fetches the pack.

Where the comparison stops: a ready meal brings its own everything. A container does <b>not</b> bring its own kernel, it uses that of the host. That is why it starts in under a second, and why it separates less strictly than a virtual machine: [Virtualisation](/wiki/computer-science/virtualisation).

---

## What is a container really?

An ordinary process, to which Linux shows a <b>smaller world</b>: its own file system, its own process numbers, its own name.

```bash
echo "outside: $(ps -e --no-headers | wc -l | awk '{print ($1 > 5) ? "many" : "few"}') processes, user $(id -un)"
docker run --rm --network none --hostname box --user app mini:1 sh -c 'echo "inside:  only $(ps -e --no-headers | wc -l) processes, user $(id -un), name $(hostname)"; echo "files:   $(ls /)"' | tr '\n' ' ' | sed 's/ files:/\nfiles:/'; echo
```

Output:

```text
outside: many processes, user root
inside:  only 4 processes, user app, name box
files:   app bin dev etc lib lib64 proc sys tmp usr usr-bin
```

(<i>mini</i> is a tiny image I built here from a few Linux tools, because the public registry can not be reached from this test computer. With you <code>alpine</code> or <code>debian</code> stands there.)

---

## Image and layers

Each instruction in the Dockerfile puts a <b>layer</b> on top, like transparent films. Docker reuses every layer in which nothing has changed. <b>From the first change on, everything after it is new.</b>

![Rarely changed things at the bottom](cs-docker-layers.svg)

Here is the difference, measured. "Installing libraries" is imitated with two seconds of waiting. Then only one line of the program changes:

```bash
echo '{"libs":["express"]}' > package.json; echo 'v1' > app.js
printf 'FROM mini:1\nWORKDIR /app\nCOPY . .\nRUN sleep 2 && touch libs\n' > bad
printf 'FROM mini:1\nWORKDIR /app\nCOPY package.json .\nRUN sleep 2 && touch libs\nCOPY . .\n' > good
build() { s=$(date +%s%N); docker build -q --network none -f $1 -t demo . >/dev/null 2>&1; e=$(( ($(date +%s%N) - s) / 1000000000 )); [ $e -ge 2 ] && echo "installs again" || echo "from the cache"; }
for f in bad good; do docker builder prune -af >/dev/null 2>&1; build $f >/dev/null; echo "v2 $f" > app.js; echo "$f order, only app.js changed: $(build $f)"; done
```

Output:

```text
bad order, only app.js changed: installs again
good order, only app.js changed: from the cache
```

With a real project this is the difference between 3 seconds and 3 minutes, many times a day.

---

## A good Dockerfile

For a Node application (not run here, because the base image comes from Docker Hub):

```dockerfile
# 1st stage: building, with all the tools
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# 2nd stage: only what is needed for running
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

| Instruction | Meaning |
| --- | --- |
| <code>FROM</code> | What it is based on. With a <b>version</b>, not just <code>node:alpine</code>, otherwise something different comes out next month |
| <code>WORKDIR</code> | Go into this folder |
| <code>COPY</code> | Files from outside to inside |
| <code>RUN</code> | Execute something <b>while building</b> |
| <code>ENV</code> | Environment variable |
| <code>USER</code> | From here on no longer as root |
| <code>EXPOSE</code> | Only a <b>note</b> about which port. It opens nothing |
| <code>CMD</code> | What runs <b>on starting</b> |

And a <code>.dockerignore</code> file with <code>node_modules</code>, <code>.git</code> and <code>.env</code>. Otherwise your secrets travel along in the image.

### Two stages: the scaffolding stays behind

```bash
printf '#include <stdio.h>\nint main(){puts("hello from a tiny box");}\n' > main.c && gcc -static -Os -s main.c -o hello
printf 'FROM mini:1\nCOPY . /app\nCMD ["/app/hello"]\n' > one; printf 'FROM mini:1 AS build\nCOPY . /app\n\nFROM scratch\nCOPY --from=build /app/hello /hello\nCMD ["/hello"]\n' > two
for f in one two; do docker build -q --network none -f $f -t size-$f . >/dev/null 2>&1; echo "$f stage(s): $(docker run --rm --network none size-$f) | $(( $(docker image inspect size-$f --format '{{.Size}}') / 100000 ))" | sed -E 's/([0-9]+)([0-9])$/\1.\2 MB/;s/\| ([0-9])$/| 0.\1 MB/'; done
```

Output:

```text
one stage(s): hello from a tiny box | 8.1 MB
two stage(s): hello from a tiny box | 0.5 MB
```

<code>scratch</code> is the empty image. Less inside means: fetched faster, and less that could have a security hole.

---

## Using containers

| Command | What it does |
| --- | --- |
| <code>docker build -t shop:1.4 .</code> | Make an image |
| <code>docker run -d -p 8080:3000 --name shop shop:1.4</code> | Start in the background. Port 8080 outside → 3000 inside |
| <code>docker ps</code>, <code>docker ps -a</code> | What is running? What has ever run? |
| <code>docker logs -f shop</code> | Read along |
| <code>docker exec -it shop sh</code> | Go in and look |
| <code>docker stop shop</code>, <code>docker rm shop</code> | Stop, remove |
| <code>docker pull</code>, <code>docker push</code> | Fetch from and take to the registry |
| <code>docker rmi</code>, <code>docker system prune</code> | Clean up |

<b>-p 8080:3000</b> is read as <b>outside:inside</b>. And the program inside must listen on <code>0.0.0.0</code>. If it listens on <code>127.0.0.1</code>, it only hears itself, because each container has its own <code>localhost</code>.

### What disappears, what stays

```bash
r="docker run --rm --network none"
$r mini:1 sh -c 'echo shopping list > /tmp/list'; echo "without a volume: $($r mini:1 sh -c 'cat /tmp/list 2>/dev/null || echo gone')"
$r -v notes:/data mini:1 sh -c 'echo shopping list > /data/list'; echo "with a volume:    $($r -v notes:/data mini:1 cat /data/list)"
docker volume rm notes >/dev/null
```

Output:

```text
without a volume: gone
with a volume:    shopping list
```

- <b>Volume</b> (<code>-v notes:/data</code>): managed by Docker. For databases.
- <b>Bind mount</b> (<code>-v ./src:/app/src</code>): a folder of yours, visible inside. For developing.

---

## Several containers: Compose

A shop needs a program, a database and a cache. Typing three long commands every time is tedious. <b>Docker Compose</b> puts it in a file, <code>compose.yaml</code>:

```yaml
services:
  db:
    image: postgres:18
    env_file: <file-with-your-password>
    volumes:
      - data:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
  api:
    build: .
    ports:
      - "8080:3000"
    environment:
      DB_HOST: db              # the name of the service is its address
    depends_on:
      db:
        condition: service_healthy

volumes:
  data:
```

(Not run here. The file with the password does not belong in Git.) <code>docker compose up -d</code> starts everything, <code>docker compose down</code> clears it away. (Old instructions write <code>docker-compose</code> with a hyphen and <code>version: '3'</code> in the first line. Both are out of date.)

A trap that costs many people hours: <b>depends_on alone only waits until the container has started, not until it is ready.</b> Tested with two mini services, of which the "database" needs two seconds:

```bash
make() { cat > compose.yaml <<E
name: demo
services:
  db:
    image: mini:1
    network_mode: none
    init: true
    volumes: [flag:/flag]
    command: sh -c "sleep 2; touch /flag/ready; sleep 30"
    healthcheck: { test: ["CMD", "cat", "/flag/ready"], interval: 300ms, retries: 30 }
  api:
    image: mini:1
    network_mode: none
    volumes: [flag:/flag]
    command: sh -c "cat /flag/ready 2>/dev/null && echo database is there || echo ERROR, no database"
    depends_on: { db: { condition: $1 } }
volumes: { flag: }
E
}
for c in service_started service_healthy; do make $c; docker compose up -d >/dev/null 2>&1; sleep 1; echo "$c: $(docker compose logs --no-log-prefix api)"; docker compose down -v -t 0 >/dev/null 2>&1; done
```

Output:

```text
service_started: ERROR, no database
service_healthy: database is there
```

Your program should nevertheless be able to wait and try again. In production the database can also disappear for a moment later on.

---

## Stopping properly

<code>docker stop</code> politely asks (signal SIGTERM) and after 10 seconds pulls the plug (SIGKILL). Whether your program hears the request depends on one small detail:

```bash
cat > server.sh <<'E'
trap 'echo tidied up; exit 0' TERM
while :; do sleep 0.2; done
E
printf 'FROM mini:1\nCOPY server.sh /server.sh\nCMD sh /server.sh; true\n' > shell; printf 'FROM mini:1\nCOPY server.sh /server.sh\nCMD ["sh", "/server.sh"]\n' > list
for f in shell list; do docker build -q --network none -f $f -t stop-$f . >/dev/null 2>&1; docker rm -f srv >/dev/null 2>&1; docker run -d --name srv --network none stop-$f >/dev/null; sleep 1; a=$(date +%s); docker stop -t 4 srv >/dev/null; b=$(( $(date +%s) - a )); echo "$f form: $([ $b -ge 3 ] && echo 'waited, then killed the hard way' || echo 'stopped at once') | last words: $(docker logs srv)"; docker rm -f srv >/dev/null; done
```

Output:

```text
shell form: waited, then killed the hard way | last words: 
list form: stopped at once | last words: tidied up
```

In the <b>shell form</b> an extra shell can stand in between and keep the message to itself. So write <code>CMD ["node", "index.js"]</code> with square brackets. Otherwise orders that were just being processed are torn off with every new version.

---

## Security

- <b>Not as root.</b> <code>USER node</code>. Whoever breaks out would otherwise be root on the host in the worst case.
- <b>No secrets in the image.</b> Also not "deleted" in a later layer. The lower one still contains it:

```bash
echo "<your-password>" > secret.txt
printf 'FROM mini:1\nCOPY secret.txt /secret.txt\nRUN ["sh", "-c", "echo > /secret.txt"]\n' > Dockerfile; docker build -q --network none -t leak . >/dev/null 2>&1
echo "in the container: '$(docker run --rm --network none leak cat /secret.txt)'"
docker save leak -o leak.tar; mkdir x; tar -xf leak.tar -C x; for l in $(find x -type f); do tar -xOf $l secret.txt 2>/dev/null; done | grep -m1 . | sed 's/^/in the layers:    /'
```

Output:

```text
in the container: ''
in the layers:    <your-password>
```

- <b>Small base, current base, scan.</b> <code>docker scout</code> or Trivy show known holes.
- <b>Never pass on the Docker socket.</b> Whoever has it owns the host.

---

## Do you always need Docker?

The format is an open standard (<b>OCI</b>). <b>Podman</b> understands almost the same commands and runs without a central service. Kubernetes no longer uses Docker itself for running, but containerd, and your images nevertheless work there. Docker Desktop costs money for larger companies.

For a single static website or a small script Docker is not worth it.

---

## Common mistakes

- <b><code>COPY . .</code> before installing.</b> Every small change installs everything again.
- <b>Tag <code>latest</code>.</b> Is not "the newest", only a name like any other.
- <b>Database without a volume.</b>
- <b>Port the wrong way round</b> or listening on 127.0.0.1.
- <b>Several programs in one container.</b> One box, one task.
- <b>Repairing in the running container.</b> The next one no longer has it. Change the image.
- <b>Intel image on an ARM server.</b> <code>exec format error</code>. Use <code>docker buildx build --platform</code>.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between an image and a container?

The image is an unchangeable template made of layers. The container is a running instance with a thin writable layer on top.
</toggle>

<toggle>
What is the difference between a container and a virtual machine?

A container shares the host's kernel and isolates processes. A virtual machine has its own kernel on virtual hardware: heavier, but more strictly separated.
</toggle>

<toggle>
How does the layer cache work?

Each instruction gives a layer. If the instruction and its files are unchanged, it is reused. From the first change on, everything after it is rebuilt.
</toggle>

<toggle>
CMD or ENTRYPOINT?

ENTRYPOINT is the fixed program, CMD are the default arguments or the default command, which can be overwritten when starting.
</toggle>

<toggle>
COPY or ADD?

COPY. ADD can also fetch addresses and unpack archives, which leads to surprises.
</toggle>

<toggle>
What does EXPOSE do?

It documents the port. It is only opened with -p or by the network.
</toggle>

<toggle>
What does a multi-stage build bring?

Build tools stay behind in the first stage. The final image is smaller and has less attack surface.
</toggle>

<toggle>
How do containers find each other in Compose?

By the service name, through a shared network with its own name resolution.
</toggle>

---

## Interview cheatsheet

- Image frozen, container disposable, volume permanent.
- Dependencies first, then code.
- Two stages, no root, fixed version.
- CMD in square brackets.
- depends_on + healthy.
- outside:inside.

## Where this leads

- [Virtualisation](/wiki/computer-science/virtualisation): how the separation works inside
- [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture): when there are a hundred containers
- [Deploy on EC2 with Docker Compose](/wiki/computer-science/deploy-on-ec2-with-docker-compose): one server with Compose
- [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate): containers on AWS
- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): who builds the images

Sources: [Docker, building best practices](https://docs.docker.com/build/building/best-practices/), [Compose, startup order](https://docs.docker.com/compose/how-tos/startup-order/), [Kubernetes, container runtimes](https://kubernetes.io/docs/setup/production-environment/container-runtimes/).
