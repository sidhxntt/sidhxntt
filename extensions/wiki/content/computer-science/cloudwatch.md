---
title: "CloudWatch"
slug: "cloudwatch"
section: "Cloud & DevOps"
group: "AWS"
order: 6017
icon: "🩺"
cover: "https://images.unsplash.com/photo-1563955764659-fb0b2725fc1e"
coverPosition: "50%"
---

<callout icon="🩺" color="red_bg">
<b>CloudWatch is the instrument panel of AWS: it shows how things are going, writes down what was said, and rings if something is wrong.</b>

- <b>Metrics</b> = numbers over time. <b>Logs</b> = sentences. <b>Alarms</b> = "wake me if"
- It does <b>not</b> see the memory and disk of a server by itself. That needs the agent
- Logs are kept <b>for ever</b> by default, and you pay for it
</callout>


<table-of-contents />

---

## In plain words

A patient in <b>hospital</b>.

- The <b>monitor</b> shows pulse and temperature as curves. These are <b>metrics</b>.
- The <b>nurse's notes</b> say: "3 p.m., patient complains of headache." These are <b>logs</b>.
- The <b>bell</b> rings when the pulse goes above 120 for two minutes. That is an <b>alarm</b>.
- The <b>screen in the nurses' room</b> with all patients is a <b>dashboard</b>.
- "When a patient is discharged, tell the kitchen" is a rule in <b>EventBridge</b>.

The bell says <b>that</b> something is wrong. The notes say <b>what</b>. You need both.

Where the comparison stops: a nurse also notices what no device measures. CloudWatch only sees what you send it.

What should be measured at all, and how one thinks about it: [Observability](/wiki/system-design/observability). This page is about the tool.

---

## The overview

![From the numbers to the alarm](cs-cloudwatch-map.svg)

---

## Metrics

A metric has a <b>name</b>, a <b>namespace</b> (which area) and <b>dimensions</b> (which one exactly):

```py
import boto3, datetime
from moto import mock_aws
with mock_aws():
    cw = boto3.client("cloudwatch"); t0 = datetime.datetime.now(datetime.timezone.utc).replace(second=0, microsecond=0) - datetime.timedelta(minutes=5)
    for i, ms in enumerate((80, 90, 85, 95, 2600)):
        cw.put_metric_data(Namespace="Shop", MetricData=[{"MetricName": "OrderTime", "Dimensions": [{"Name": "country", "Value": "DE"}], "Timestamp": t0, "Value": ms, "Unit": "Milliseconds"}])
    r = cw.get_metric_statistics(Namespace="Shop", MetricName="OrderTime", Dimensions=[{"Name": "country", "Value": "DE"}], StartTime=t0 - datetime.timedelta(minutes=1), EndTime=t0 + datetime.timedelta(minutes=5), Period=60, Statistics=["Average", "Maximum", "SampleCount"])
    p = r["Datapoints"][0]; print(f"{p['SampleCount']:.0f} orders, average {p['Average']:.0f} ms, longest {p['Maximum']:.0f} ms")
```

Output:

```text
5 orders, average 590 ms, longest 2600 ms
```

Four of five orders took under 100 ms, one took 2.6 seconds. The average fits <b>none</b> of them. That is why one looks at <b>percentiles</b>: "p99 = 99 of 100 were faster than this". More on this: [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread).

### What you get by itself, and what not

| | By itself | Only with the agent or your own code |
| --- | --- | --- |
| EC2 | Processor, network, disk accesses, "is it alive?" | <b>Memory used, disk full</b> |
| Load balancer | Requests, errors, response times | |
| RDS | Connections, processor, free space | Slow queries: Database Insights |
| Lambda | Calls, errors, duration, throttled | Memory used: Lambda Insights |
| Your shop | | <b>Orders per minute</b> |

The post office of disasters: "The server was full, and CloudWatch showed nothing." It could not know. (Many texts, including older ones about EC2, claim that memory is shown.)

The best metric is often the last line. If orders per minute fall to zero, something is broken, no matter what all the processors say.

- EC2 reports every <b>5 minutes</b>, with "detailed monitoring" every minute.
- Old data get coarser: minute values are kept for 15 days, 5-minute values for 63 days, hourly values for 15 months.

### Beware of dimensions

Every combination counts as a <b>separate</b> metric, at about $0.30 a month:

```py
def cost(n): return min(n, 10_000) * .30 + max(0, min(n - 10_000, 240_000)) * .10
for name, n in (("path (20) x status (5)", 100), ("... x country (30)", 3_000), ("... x customer number (50,000)", 5_000_000)): print(f"{name:<32}{n:>10,} metrics  " + (f"${cost(n):,.0f} a month" if n <= 250_000 else "never do this. It belongs in the logs"))
```

Output:

```text
path (20) x status (5)                 100 metrics  $30 a month
... x country (30)                   3,000 metrics  $900 a month
... x customer number (50,000)   5,000,000 metrics  never do this. It belongs in the logs
```

---

## Alarms

An alarm has three states: <b>OK</b>, <b>ALARM</b> and <b>INSUFFICIENT_DATA</b>. The most important setting is "how many of how many": <b>3 of 5</b> minutes too high. Otherwise the telephone rings at every little peak:

```py
values = [40, 45, 92, 50, 48, 91, 95, 60, 94, 96, 97, 90, 55, 50, 45, 40]
def alarm(limit, m, n): return ["!" if sum(v > limit for v in values[max(0, i - n + 1):i + 1]) >= m else "." for i in range(len(values))]
def calls(states): return sum(a == "." and b == "!" for a, b in zip(["."] + states, states))
print("processor:", " ".join(f"{v:>2}" for v in values))
for m, n in ((1, 1), (3, 5)): s = alarm(80, m, n); print(f"{m} of {n}:    ", "  ".join([""] + s)[1:], f"  woken {calls(s)} times")
```

Output:

```text
processor: 40 45 92 50 48 91 95 60 94 96 97 90 55 50 45 40
1 of 1:      .  .  !  .  .  !  !  .  !  !  !  !  .  .  .  .   woken 3 times
3 of 5:      .  .  .  .  .  .  !  .  !  !  !  !  !  !  .  .   woken 2 times
```

What may happen then: send a message (SNS → mail, telephone, chat), start or stop servers (Auto Scaling), restart a computer.

```py
import boto3
from moto import mock_aws
with mock_aws():
    cw = boto3.client("cloudwatch"); topic = boto3.client("sns").create_topic(Name="on-call")["TopicArn"]
    cw.put_metric_alarm(AlarmName="too-many-errors", Namespace="AWS/ApplicationELB", MetricName="HTTPCode_Target_5XX_Count", Statistic="Sum", Period=60, EvaluationPeriods=5, DatapointsToAlarm=3,
                        Threshold=10, ComparisonOperator="GreaterThanThreshold", TreatMissingData="notBreaching", AlarmActions=[topic])
    a = cw.describe_alarms()["MetricAlarms"][0]; print(a["AlarmName"], "|", a["DatapointsToAlarm"], "of", a["EvaluationPeriods"], "minutes over", a["Threshold"], "| tells", a["AlarmActions"][0].split(":")[-1])
```

Output:

```text
too-many-errors | 3 of 5 minutes over 10.0 | tells on-call
```

<code>TreatMissingData</code> is easily overlooked: with no errors there is no number at all. Is that good or bad? With "errors" good, with "orders" very bad.

A good alarm means: <b>somebody has to do something now.</b> Everything else belongs on a dashboard. Alarms that are always ignored will also be ignored when it is serious.

---

## Logs

- <b>Log group</b> = one application. In it <b>log streams</b> = one server or one container each.
- Lambda and ECS write there almost by themselves, EC2 with the agent.

Write logs as <b>JSON</b>, then you can ask questions of them. In <b>Logs Insights</b> that looks like this (not run here):

```sql
fields @timestamp, path, ms
| filter status >= 500
| stats count(*) as errors, pct(ms, 99) as p99 by path
| sort errors desc
| limit 20
```

What this does, imitated in Python:

```py
import json
from collections import defaultdict
lines = ['{"path":"/cart","status":500,"ms":2100}', '{"path":"/cart","status":200,"ms":80}', '{"path":"/pay","status":502,"ms":5000}', '{"path":"/cart","status":503,"ms":1900}', 'started on port 8080']
found = defaultdict(list)
for l in lines:
    try: e = json.loads(l)
    except ValueError: continue                                      # not JSON: can only be searched as text
    if e["status"] >= 500: found[e["path"]].append(e["ms"])
for path, ms in sorted(found.items(), key=lambda x: -len(x[1])): print(path, "| errors:", len(ms), "| slowest:", max(ms))
```

Output:

```text
/cart | errors: 2 | slowest: 2100
/pay | errors: 1 | slowest: 5000
```

A <b>metric filter</b> makes a number out of log lines: "count every line with <code>ERROR</code>". Then you can set an alarm on it.

### The bill

```py
gb_day = 40; month = gb_day * 30
print(f"taking in {month:,} GB: ${month * .50:,.0f} a month"); 
for name, months in (("kept 30 days", 1), ("kept for ever, after 1 year", 12), ("after 3 years", 36)): print(f"  storage, {name:<28}${month * months * .03:>7,.0f} a month")
```

Output:

```text
taking in 1,200 GB: $600 a month
  storage, kept 30 days                $     36 a month
  storage, kept for ever, after 1 year $    432 a month
  storage, after 3 years               $  1,296 a month
```

(List prices US East.) So: set <b>retention</b> for every group, write no debug lines in production, and never log passwords or tokens.

---

## EventBridge: when this, then that

What used to be called <b>CloudWatch Events</b> has been <b>EventBridge</b> since 2019. It reacts to events rather than numbers:

```py
rule = {"source": ["aws.ec2"], "detail-type": ["EC2 Instance State-change Notification"], "detail": {"state": ["stopped", "terminated"]}}
def fits(rule, event): return all(fits(v, event.get(k, {})) if isinstance(v, dict) else event.get(k) in v for k, v in rule.items())
for state in ("running", "terminated"): print(state, "->", "start the function" if fits(rule, {"source": "aws.ec2", "detail-type": "EC2 Instance State-change Notification", "detail": {"state": state, "instance-id": "i-1"}}) else "ignore")
```

Output:

```text
running -> ignore
terminated -> start the function
```

It also has a <b>timetable</b>: "every working day at 7". So it replaces cron on a server: [Linux Commands You Will Actually Use](/wiki/computer-science/linux-commands-you-will-actually-use).

---

## What is what?

| Question | Service |
| --- | --- |
| How is it going? | <b>CloudWatch</b> |
| Who did it? | <b>CloudTrail</b>: a record of every call to AWS |
| Is it configured according to the rules? | <b>AWS Config</b> |
| Where in the chain of services is the time lost? | <b>X-Ray</b>, OpenTelemetry |

This is also asked in every exam. CloudWatch = performance, CloudTrail = culprits.

---

## Common mistakes

- <b>Assuming memory is being monitored.</b>
- <b>Never setting a retention time.</b>
- <b>Customer number as a dimension.</b>
- <b>Alarm on every value.</b> After a week nobody reads them.
- <b>No alarm on costs.</b> Set up one with AWS Budgets on the first day.
- <b>Only averages.</b>
- <b>Alarm never tested.</b> Does the message really arrive?

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between CloudWatch and CloudTrail?

CloudWatch measures the state and performance. CloudTrail records who called which AWS function and when.
</toggle>

<toggle>
Which EC2 values are missing by default?

Used memory and fill level of the disks. They require the CloudWatch agent.
</toggle>

<toggle>
What does "3 of 5" mean for an alarm?

At least three of the last five measuring points must be over the limit.
</toggle>

<toggle>
What is a dimension?

A name-value pair that makes a metric more exact, for example the server. Every combination is a separate metric.
</toggle>

<toggle>
How do you make a metric from logs?

With a metric filter, or by writing the numbers in the Embedded Metric Format.
</toggle>

<toggle>
What is EventBridge?

An event bus with rules: if an event fits a pattern, a target is started. Formerly CloudWatch Events.
</toggle>

<toggle>
How do you keep log costs low?

Retention time, fewer lines, sampling, older ones to S3.
</toggle>

---

## Interview cheatsheet

- Metric, log, alarm, dashboard, event.
- Memory only with the agent.
- m of n against false alarms.
- Few dimensions.
- Retention!
- CloudTrail = who.

## Where this leads

- [EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers): growing according to these numbers
- [Lambda: Code Without Servers](/wiki/computer-science/lambda-code-without-servers): whose logs land here
- [Statistics: Averages, Percentiles and Spread](/wiki/computer-science/statistics-averages-percentiles-and-spread): average, percentile
- [Observability](/wiki/system-design/observability): what a good system watches

Sources: [AWS, basic and detailed monitoring](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch-metrics-basic-detailed.html), [prices](https://aws.amazon.com/cloudwatch/pricing/). Metric and alarm examples ran against the simulator moto, not against AWS.
