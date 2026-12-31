---
title: "CI/CD Pipelines"
slug: "ci-cd-pipelines"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6018
icon: "🔁"
cover: "https://images.unsplash.com/photo-1654426866689-de76ea93fa82"
coverPosition: "50%"
---

<callout icon="🔁" color="blue_bg">
<b>A CI/CD pipeline is an assembly line for software: code goes in at the front, is checked at every station, and comes out at the back at your users. Without anyone having to remember anything.</b>

- <b>CI</b>: every change is built and tested at once. <b>CD</b>: every good change <b>could</b> go live, or does so by itself
- Build <b>once</b>, then send the same package through all stages
- Small changes often are safer than large ones rarely
</callout>


<table-of-contents />

---

## In plain words

Think of a <b>car factory</b>.

- In the past the parts were made in five towns for half a year and then assembled on one day. Nothing fitted. That is what software projects were like: everyone worked for weeks on their own, and then came "integration week".
- <b>Continuous integration:</b> every part is put into the car immediately. If it does not fit, you know after ten minutes, and you still remember what you did.
- <b>Continuous delivery:</b> at the end of the line there is always a finished car. Whether it goes to the dealer is decided by a person pressing a button.
- <b>Continuous deployment:</b> no button. What passed all the checks drives off.

Where the comparison stops: you can not call a car back within a minute and swap it for yesterday's. With software you can, if you have prepared for it.

---

## CI, CD and CD

![Three words, one line](cs-cicd-line.svg)

| | What happens by itself | Who decides on going live |
| --- | --- | --- |
| <b>Continuous integration</b> | Build and test | Not part of it yet |
| <b>Continuous delivery</b> | Also install in the test environment, everything ready | A person |
| <b>Continuous deployment</b> | Also to the users | The tests |

Both the last ones are abbreviated CD. If somebody says "we do CD", ask which.

---

## The stations

![Fast and cheap first](cs-cicd-stages.svg)

1. <b>Trigger:</b> somebody pushes code or opens a pull request ([Git and GitHub](/wiki/computer-science/git-and-github)).
2. <b>Fetch</b> the code and <b>install</b> the libraries, exactly the versions from the lock file.
3. <b>Look at it:</b> format, linter, types. Seconds.
4. <b>Test:</b> first the unit tests, then those with a database, last the few through the browser ([Testing Basics](/wiki/computer-science/testing-basics)).
5. <b>Security:</b> known holes in libraries, forgotten passwords in the code.
6. <b>Package:</b> usually a container image ([Docker](/wiki/computer-science/docker)), named after the commit. This is the <b>artifact</b>.
7. <b>Test environment</b> (staging): install there, a quick check that it runs.
8. <b>Production:</b> with approval or without.
9. <b>Watch:</b> errors up? Then <b>back</b>.

How a new version is switched over without a break (rolling, blue-green, canary): [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

The order has a reason. What is quick and often finds something comes first:

```py
stages = [("linter", 20, .15), ("unit tests", 60, .20), ("with database", 180, .08), ("browser", 480, .05)]      # name, seconds, chance of failing here
def wait(order):
    t, left = 0, 1
    for _, s, p in order: t += left * s; left *= 1 - p
    return t
print(f"cheap first:     on average {wait(stages) / 60:.1f} minutes"); print(f"expensive first: on average {wait(stages[::-1]) / 60:.1f} minutes")
print(f"all four at once: {max(s for _, s, _ in stages) / 60:.0f} minutes at most, but more computers")
```

Output:

```text
cheap first:     on average 8.2 minutes
expensive first: on average 12.0 minutes
all four at once: 8 minutes at most, but more computers
```

---

## A small pipeline, really run

At its core a pipeline is a script that <b>stops at the first error</b>. Here is one for a mini project:

```bash
git init -q -b main shop && cd shop && git config user.email ci@example.com && git config user.name ci
cat > price.py <<'E'
def total(prices, discount=0): return round(sum(prices) * (1 - discount), 2)
E
cat > test_price.py <<'E'
import unittest; from price import total
class T(unittest.TestCase):
    def test_sum(self): self.assertEqual(total([10, 5.5]), 15.5)
    def test_discount(self): self.assertEqual(total([100], .2), 80)
E
cat > ci.sh <<'E'
set -euo pipefail                                    # stop at the first error
v=$(git rev-parse --short=7 HEAD)
step() { printf '  %-9s' "$1"; shift; if "$@" >log 2>&1; then echo ok; else echo "FAILED: $(grep -m1 -E 'Error:|Error' log)"; exit 1; fi; }
step compile python3 -m py_compile price.py
step test    python3 -m unittest -q
step package tar -czf "shop-$v.tar.gz" price.py
echo "  artifact  shop-<commit>.tar.gz is ready"
E
printf '__pycache__\nlog\n*.gz\n' > .gitignore; git add . && git commit -qm "first version"
echo "push 1:"; bash ci.sh || true
sed -i 's/1 - discount/1 + discount/' price.py; git commit -qam "tidy up"
echo "push 2, a mistake slipped in:"; bash ci.sh || echo "  -> nothing was packaged, nothing goes live"
```

Output:

```text
push 1:
  compile  ok
  test     ok
  package  ok
  artifact  shop-<commit>.tar.gz is ready
push 2, a mistake slipped in:
  compile  ok
  test     FAILED: AssertionError: 120.0 != 80
  -> nothing was packaged, nothing goes live
```

The second push never reaches the users. That is the whole point.

---

## The same with GitHub Actions

A file in the repository is enough: <code>.github/workflows/ci.yml</code>. (Not run here. Versions as of December 2026.)

```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read            # as little as possible

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: 26
          cache: npm
      - run: npm ci         # exactly the versions from the lock file
      - run: npm run lint
      - run: npm test

  deploy:
    needs: test             # only if the tests are green
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production # a person can be asked for approval here
    permissions:
      id-token: write       # sign in to AWS without a stored key
      contents: read
    steps:
      - uses: actions/checkout@v6
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::123456789012:role/shop-deploy
          aws-region: eu-central-1
      - run: ./deploy.sh ${{ github.sha }}
```

- <b>on</b>: what starts it. <b>jobs</b>: run at the same time unless <code>needs</code> says otherwise. <b>steps</b>: one after the other.
- Each job starts on a <b>fresh</b> computer. What the next one needs has to be passed on as an artifact.
- <b>No permanent AWS key in GitHub.</b> With <b>OIDC</b> GitHub vouches for "this is the shop repository, branch main", and AWS gives out access for one hour ([IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what)).

Other tools with the same idea: GitLab CI, Jenkins (runs on your own server, very flexible, a lot of maintenance), CircleCI, Azure DevOps.

---

## Build once

The most common mistake in the design: build one package for testing and then <b>another</b> for production. In between a library has published a new version, and what goes live was <b>never tested</b>.

So: one package, named after the commit. Only the <b>settings</b> differ, and they come from outside:

| Belongs in the package | Comes from outside |
| --- | --- |
| Code, libraries, system tools | Address of the database |
| | Passwords, from a secret store |
| | Switches for unfinished features |

---

## Flaky tests: the slow poison

A test that <b>sometimes</b> fails for no reason seems harmless. Calculate it:

```py
for tests in (50, 500, 3000):
    print(f"{tests:>5} tests: " + "  ".join(f"{f:.2%} each -> {1 - (1 - f) ** tests:>4.0%} of runs red" for f in (.0001, .001)))
```

Output:

```text
   50 tests: 0.01% each ->   0% of runs red  0.10% each ->   5% of runs red
  500 tests: 0.01% each ->   5% of runs red  0.10% each ->  39% of runs red
 3000 tests: 0.01% each ->  26% of runs red  0.10% each ->  95% of runs red
```

If half of all runs are red for no reason, everyone clicks "run again" without looking, also when it was serious. So: repair at once or remove, but never get used to it.

---

## Why small and often?

```py
import math
def search(changes): return math.ceil(math.log2(changes)) if changes > 1 else 0
for name, n in (("after every change", 1), ("once a week", 40), ("twice a year", 1000)): print(f"{name:<20}{n:>5} changes at once | if it breaks: {search(n):>2} attempts to find the culprit")
bad = .02
print("chance that a release contains at least one mistake:", {n: f"{1 - (1 - bad) ** n:.0%}" for n in (1, 40, 1000)})
```

Output:

```text
after every change      1 changes at once | if it breaks:  0 attempts to find the culprit
once a week            40 changes at once | if it breaks:  6 attempts to find the culprit
twice a year         1000 changes at once | if it breaks: 10 attempts to find the culprit
chance that a release contains at least one mistake: {1: '2%', 40: '55%', 1000: '100%'}
```

(Assumption: 2% of all changes contain a mistake. The search halves the changes each time, as <code>git bisect</code> does.) Not releasing does not remove mistakes. It <b>collects</b> them.

### Is it getting better?

Four numbers are usual (from the DORA studies): how <b>often</b> do you go live, how <b>long</b> does a change take from commit to user, what <b>share</b> of releases goes wrong, how <b>quickly</b> is it repaired? The interesting finding: those who go live more often are not less stable on the whole. The two go together.

---

## Secrets

The pipeline can do <b>everything</b>: read the code, sign packages, go into production. That makes it a popular target.

- Secrets in the secret store of the tool, never in the repository. Do not print them.
- Fix foreign building blocks to a version, for important ones to the exact commit number.
- Pull requests from strangers must not see any secrets.
- Only the rights this one job needs.

---

## Common mistakes

- <b>Pipeline takes 45 minutes.</b> Nobody waits, everybody goes round it. Aim for about 10.
- <b>Red main branch</b>, and work goes on. Repairing comes before everything else.
- <b>No way back.</b> Practise the way back <b>before</b> you need it.
- <b>Database change and code in the same step.</b> The old code must still be able to work with the new table, otherwise you can not go back.
- <b>"CI" without tests.</b> It then only checks whether it can be compiled.
- <b>Changing things on the server by hand.</b> The next run overwrites it: [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code).

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between continuous delivery and continuous deployment?

With delivery every version is ready for release and a person decides. With deployment every version that passes the checks goes live automatically.
</toggle>

<toggle>
What belongs in a pipeline?

Trigger, build, static checks, tests, security scan, artifact, staging, production, monitoring, rollback.
</toggle>

<toggle>
Why build only once?

So that exactly what was tested goes into production. Differences between environments come from the configuration.
</toggle>

<toggle>
How do you make a slow pipeline faster?

Cache libraries, run jobs in parallel, cheap checks first, only build what is affected, fewer browser tests.
</toggle>

<toggle>
How does a pipeline access AWS safely?

With OIDC: short-lived access for a role that only this repository and branch may assume.
</toggle>

<toggle>
What is a flaky test?

One that sometimes passes and sometimes fails with the same code, often because of time, order or shared data.
</toggle>

<toggle>
How do you deal with database changes?

In several steps: first add, then change the code, later remove the old. So every version fits its neighbour.
</toggle>

---

## Interview cheatsheet

- CI = test immediately. Delivery = button. Deployment = no button.
- Build once, configuration from outside.
- Fast checks first.
- Small, often, reversible.
- OIDC instead of keys.

## Where this leads

- [Testing Basics](/wiki/computer-science/testing-basics): what the stations check
- [Docker](/wiki/computer-science/docker): the package
- [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code): the servers from the same line
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): rolling out without a break

Sources: [GitHub Actions, workflow syntax](https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions), [configure-aws-credentials](https://github.com/aws-actions/configure-aws-credentials), [DORA](https://dora.dev/guides/dora-metrics-four-keys/).
