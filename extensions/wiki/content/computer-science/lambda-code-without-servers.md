---
title: "Lambda: Code Without Servers"
slug: "lambda-code-without-servers"
section: "Cloud & DevOps"
group: "AWS"
order: 6013
icon: "⚡"
cover: "https://images.unsplash.com/photo-1546640646-89b557854b23"
coverPosition: "50%"
---

<callout icon="⚡" color="yellow_bg">
<b>Lambda runs a function when something happens, and then nothing exists any more. You pay for the milliseconds in between.</b>

- <b>Event in, answer out.</b> No server, no port, no start command
- Grows from 0 to 1,000 at a time by itself. In return: <b>at most 15 minutes</b>, and nothing remembered
- The first call after a break is slow (<b>cold start</b>). And the same event can arrive <b>twice</b>
</callout>


<table-of-contents />

---

## In plain words

A <b>motion-sensor light</b>.

- An ordinary server is a lamp that burns all night, in case someone comes by.
- Lambda is dark until something moves. Then it is light, exactly as long as needed. If a hundred people come through a hundred doors, a hundred lamps come on.
- The first time, the lamp needs a moment to warm up. If the next person comes soon after, it is still warm.

Where the comparison stops: a lamp only does one thing. A function can call others, write to databases and send mail. And with very many people, a lamp that burns all the time is cheaper in the end.

"Serverless" does not mean that there are no servers. It means that they are not <b>your</b> problem.

---

## The smallest function

A function takes an <b>event</b> (a dictionary) and a <b>context</b>:

```py
import json
def handler(event, context):
    name = (event.get("queryStringParameters") or {}).get("name", "world")
    return {"statusCode": 200, "headers": {"content-type": "application/json"}, "body": json.dumps({"hello": name})}

print(handler({"queryStringParameters": {"name": "Mia"}}, None)); print(handler({}, None)["body"])
```

Output:

```text
{'statusCode': 200, 'headers': {'content-type': 'application/json'}, 'body': '{"hello": "Mia"}'}
{"hello": "world"}
```

That is all. And because it is an ordinary function, you can test it without AWS, as here.

### What triggers it?

![Something happens, the function runs](cs-lambda-triggers.svg)

| Trigger | Example | On an error |
| --- | --- | --- |
| <b>API Gateway</b>, function URL | Web request | The caller gets the error |
| <b>S3</b> | New picture → make it smaller | Two more attempts |
| <b>SQS</b>, Kinesis | Work through a list | Message comes back |
| <b>EventBridge</b> | Every night at 2 | Two more attempts |
| <b>DynamoDB Streams</b> | A row has changed | Again, in order |

An S3 event really looks like this. Note that the file name is <b>encoded</b>, a mistake that everyone makes once:

```py
from urllib.parse import unquote_plus
event = {"Records": [{"eventName": "ObjectCreated:Put", "s3": {"bucket": {"name": "uploads"}, "object": {"key": "holiday+pictures/m%C3%B6we.jpg", "size": 482113}}}]}
def handler(event, context):
    for r in event["Records"]:
        raw = r["s3"]["object"]["key"]; print("raw:   ", raw); print("really:", unquote_plus(raw), r["s3"]["object"]["size"], "bytes")
handler(event, None)
```

Output:

```text
raw:    holiday+pictures/m%C3%B6we.jpg
really: holiday pictures/möwe.jpg 482113 bytes
```

---

## Cold and warm

![Only the first call pays for the start](cs-lambda-lifecycle.svg)

On the first call AWS fetches your code, starts a tiny virtual machine and runs everything <b>outside</b> the function (imports, connections). Only then comes your function. For the next call this <b>environment</b> is still there, often for some minutes.

So: expensive things go <b>outside</b>.

```py
import time
class Environment:                                                  # a model of what Lambda does
    def __init__(self, inside): self.inside = inside; self.ready = False
    def call(self):
        t = time.perf_counter()
        if not self.ready: time.sleep(.15); self.ready = True       # fetch and start
        if self.inside: time.sleep(.10)                             # connect to the database on every call
        elif not hasattr(self, "db"): time.sleep(.10); self.db = 1  # only once, outside the function
        time.sleep(.01); return round((time.perf_counter() - t) * 1000, -1)
for name, inside in (("connection inside ", True), ("connection outside", False)):
    e = Environment(inside); print(name, [f"{e.call():.0f} ms" for _ in range(4)])
```

Output:

```text
connection inside  ['260 ms', '110 ms', '110 ms', '110 ms']
connection outside ['260 ms', '10 ms', '10 ms', '10 ms']
```

What helps against slow starts:

- Small packages, few imports, no huge framework.
- <b>More memory.</b> The processor grows with it (a full one at 1,769 MB), so starting gets faster too.
- <b>SnapStart:</b> AWS takes a photo of the finished environment and continues from it. For Java, Python and .NET, since July 2026 also for container images.
- <b>Provisioned concurrency:</b> keep some warm. Costs money even without calls.

(Since August 2025 the start time is billed in all variants.) The same question seen from the design side: [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes).

---

## How many at the same time?

In the usual variant one environment handles <b>one</b> request at a time. How many you need follows from two numbers:

```py
def needed(per_second, seconds): return per_second * seconds
for rps, s in ((100, .1), (100, 2), (1000, .5), (3000, .5)): n = needed(rps, s); print(f"{rps:>5} requests/s, each {s} s -> {n:>5.0f} at the same time {'' if n <= 1000 else ' > 1,000: throttled (error 429)'}")
```

Output:

```text
  100 requests/s, each 0.1 s ->    10 at the same time 
  100 requests/s, each 2 s ->   200 at the same time 
 1000 requests/s, each 0.5 s ->   500 at the same time 
 3000 requests/s, each 0.5 s ->  1500 at the same time  > 1,000: throttled (error 429)
```

- By default <b>1,000</b> at the same time per region for your whole account. Can be raised.
- One function can add up to 1,000 environments every 10 seconds.
- <b>Reserved concurrency:</b> "this function may have at most 50." This protects the others, and the small database behind it.

---

## The limits

| Limit | Value |
| --- | --- |
| Running time | <b>15 minutes</b> |
| Memory | 128 MB to 10,240 MB |
| Data in and out | 6 MB (called directly), 1 MB (via an event), 200 MB (streamed answer) |
| Local disk <code>/tmp</code> | 512 MB to 10 GB |
| Package | 250 MB unpacked, as a container image 10 GB |

(State: December 2026.) Larger things go via S3, longer ones to containers: [ECR, ECS, EKS and Fargate](/wiki/computer-science/ecr-ecs-eks-and-fargate). For long sequences ("order → pay → wait three days → remind") there are <b>Step Functions</b> and <b>durable functions</b>, which remember where they stopped.

---

## What does it cost?

You pay per request plus <b>memory × time</b>:

```py
def cost(million, ms, mb): return million * .20 + million * 1e6 * ms / 1000 * mb / 1024 * .0000166667
print(f"1 million a month, 100 ms, 512 MB: ${cost(1, 100, 512):.2f}"); print(f"twice the memory, half the time:  ${cost(1, 50, 1024):.2f}  <- the same price, but faster")
server = 35
for m in (1, 10, 30, 50, 200): print(f"{m:>4} million: Lambda ${cost(m, 100, 512):>6.2f}   small server ${server}")
```

Output:

```text
1 million a month, 100 ms, 512 MB: $1.03
twice the memory, half the time:  $1.03  <- the same price, but faster
   1 million: Lambda $  1.03   small server $35
  10 million: Lambda $ 10.33   small server $35
  30 million: Lambda $ 31.00   small server $35
  50 million: Lambda $ 51.67   small server $35
 200 million: Lambda $206.67   small server $35
```

(List prices US East without the free allowance. The $35 for a server are an assumption.) With irregular load Lambda is unbeatable, with a constant high load a server is cheaper.

---

## Twice is normal

Many triggers promise "<b>at least</b> once". So the same message may come twice. Your function has to put up with that:

```py
done, sent = set(), []
def handler(event, context):
    for m in event["Records"]:
        if m["messageId"] in done: print("already done:", m["messageId"]); continue
        sent.append(m["body"]); done.add(m["messageId"])
msg = {"messageId": "a-1", "body": "invoice 4711"}
handler({"Records": [msg]}, None); handler({"Records": [msg]}, None); print("sent:", sent)
```

Output:

```text
already done: a-1
sent: ['invoice 4711']
```

In reality <code>done</code> has to be in a database, because the memory of the environment disappears. Why and how: [Idempotency](/wiki/system-design/idempotency).

And beware of the <b>loop</b>: a function that is started by files in a bucket and writes its result <b>into the same bucket</b> starts itself. Again and again, until the bill arrives. Always take a second bucket.

---

## Lambda or not?

| Good | Not good |
| --- | --- |
| Reacting to events | Longer than 15 minutes |
| Irregular or little traffic | Constant heavy load |
| Glue between services | Very low, steady response times |
| Night jobs | Holding open connections (games, chat) without help |
| Small APIs | Large programs that need local state |

![Where the lamp makes sense](cs-lambda-fit.svg)

---

## Common mistakes

- <b>Opening the connection in the function</b> on every call.
- <b>Thousands of functions on one small database.</b> RDS Proxy: [RDS and Redshift: Managed Databases](/wiki/computer-science/rds-and-redshift-managed-databases).
- <b>Relying on memory or /tmp.</b> Sometimes it is still there, sometimes not. That is the worst kind.
- <b>Leaving the time limit at 3 seconds</b>, or setting it at 15 minutes "to be safe".
- <b>Reading and writing in the same bucket.</b>
- <b>Never deleting logs.</b> They are kept for ever by default: [CloudWatch](/wiki/computer-science/cloudwatch).
- <b>One role for all functions.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is a cold start?

The time for loading code, starting the environment and initialising before the first call of a new environment.
</toggle>

<toggle>
How do you shorten it?

Smaller package, more memory, SnapStart, provisioned concurrency, initialisation outside the handler.
</toggle>

<toggle>
How does Lambda scale?

One environment per simultaneous request. Number = requests per second × duration, up to the concurrency limit.
</toggle>

<toggle>
Why must a handler be idempotent?

Because events can be delivered several times and failed ones are repeated.
</toggle>

<toggle>
What happens on an error?

With a direct call the caller gets it. Asynchronous events are repeated twice and then go to a failure destination, if configured. With SQS the message becomes visible again.
</toggle>

<toggle>
When is Lambda the wrong choice?

With long-running tasks, constant high load, large local state or very strict latency.
</toggle>

---

## Interview cheatsheet

- Event → function → gone.
- 15 minutes, 10 GB, 1,000 at a time.
- Outside the handler = only once.
- More memory = more processor.
- At least once → idempotent.
- Never into the triggering bucket.

## Where this leads

- [Cloud Models: Public, Private, IaaS, PaaS and SaaS](/wiki/computer-science/cloud-models-public-private-iaas-paas-and-saas): FaaS among the other models
- [S3: Object Storage](/wiki/computer-science/s3-object-storage): the most common trigger
- [IAM: Who Can Do What](/wiki/computer-science/iam-who-can-do-what): the role of the function
- [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes): cold starts in a design
- [Message Queues (AMQP vs Log-based)](/wiki/system-design/message-queues-amqp-vs-log-based): the list in front of it

Sources: [AWS, Lambda limits](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html), [SnapStart](https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html), [prices](https://aws.amazon.com/lambda/pricing/). The functions ran here as ordinary Python, not at AWS.
