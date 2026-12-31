---
title: "CloudFront"
slug: "cloudfront"
section: "Cloud & DevOps"
group: "AWS"
order: 6015
icon: "🛰️"
cover: "https://images.unsplash.com/photo-1625442772842-329d4f08ea14"
coverPosition: "50%"
---

<callout icon="🛰️" color="purple_bg">
<b>CloudFront keeps copies of your website in over 750 places in the world, so that a visitor in Mumbai does not have to wait for a computer in Frankfurt.</b>

- <b>Hit</b> = the copy is there, answer in a few milliseconds. <b>Miss</b> = fetch from the origin once, then keep
- The most important decision is the <b>cache key</b>: what makes two requests the same?
- Do not delete old files from the cache. Give new files <b>new names</b>
</callout>


<table-of-contents />

---

## In plain words

A <b>newspaper</b> is printed in Frankfurt. If every reader in the world had to order his copy from Frankfurt, he would wait days for it.

So there are <b>kiosks</b> everywhere. The first customer in Mumbai asks for the paper, the kiosk does not have it and orders one. Everyone after that gets it at once. That is a <b>CDN</b>, a content delivery network, and CloudFront is Amazon's.

- The printing works = <b>origin</b>. An S3 bucket, a load balancer, any web server.
- The kiosk = <b>edge location</b>.
- "How long is it valid?" = <b>TTL</b> (time to live).
- "Take the old ones off the shelf!" = <b>invalidation</b>.

Where the comparison stops: a kiosk only sells newspapers. CloudFront also checks tickets, turns away troublemakers and passes on questions that can not be kept in stock, on a faster road.

---

## The way of a request

![Hit, or pass it on](cs-cloudfront-flow.svg)

Between the kiosks and the printing works there is another <b>regional cache</b>, a kind of wholesaler. If 50 kiosks want the same thing, the origin is only asked once.

```py
import random; random.seed(7)
pages = [f"/p{i}" for i in range(400)]; weight = [1 / (i + 1) for i in range(400)]                     # a few pages are very popular
ttl, now, edge, origin, wait = 3600, 0, {}, 0, 0
n = 20_000
for _ in range(n):
    now += random.expovariate(1); p = random.choices(pages, weight)[0]
    if edge.get(p, -1) > now: wait += 12                                                              # hit: 12 ms
    else: origin += 1; wait += 180; edge[p] = now + ttl                                               # miss: 180 ms to Frankfurt and back
print(f"{n:,} requests in {now / 3600:.1f} hours"); print(f"hit rate {1 - origin / n:.0%} | average wait {wait / n:.0f} ms instead of 180 ms | origin sees {origin:,} requests")
```

Output:

```text
20,000 requests in 5.5 hours
hit rate 91% | average wait 27 ms instead of 180 ms | origin sees 1,800 requests
```

(Waiting times are assumptions.) So two things get better at once: the visitor waits less <b>and</b> your server has less to do.

---

## Distribution and behaviours

A <b>distribution</b> is your configuration: which origins, which rules, which domain. (In old texts there is a second kind called RTMP for Flash videos. It has been gone for years.)

<b>Behaviours</b> say what applies to which path. The first match counts:

```py
from fnmatch import fnmatchcase
rules = [("/static/*", "S3", "1 year"), ("/api/*", "load balancer", "not at all"), ("*.jpg", "S3", "1 day"), ("*", "load balancer", "1 minute")]
def behaviour(path): return next((r for r in rules if fnmatchcase(path, r[0])))
for p in ("/static/app.3f9a.js", "/api/cart", "/img/cat.jpg", "/api/photo.jpg", "/"): r = behaviour(p); print(f"{p:<22} rule {r[0]:<11} from {r[1]:<14} keep: {r[2]}")
```

Output:

```text
/static/app.3f9a.js    rule /static/*   from S3             keep: 1 year
/api/cart              rule /api/*      from load balancer  keep: not at all
/img/cat.jpg           rule *.jpg       from S3             keep: 1 day
/api/photo.jpg         rule /api/*      from load balancer  keep: not at all
/                      rule *           from load balancer  keep: 1 minute
```

Even <b>/api/*</b>, which is never kept, benefits: the encrypted connection already ends at the kiosk nearby, and from there on it uses AWS's own lines.

---

## The cache key: what is "the same"?

![The more is in the key, the fewer hits](cs-cloudfront-key.svg)

By default the key consists only of the domain and the path. If you add something, every value gets its own copy:

```py
import random; random.seed(2)
def visitor(): return {"path": f"/p{random.randrange(20)}", "lang": random.choice(["en", "de"]), "utm": random.choice(["mail", "ad", "x", "none"]), "cookie": random.randrange(5000), "browser": random.randrange(300)}
people = [visitor() for _ in range(20_000)]
for name, parts in (("path", ["path"]), ("path + language", ["path", "lang"]), ("path + language + utm", ["path", "lang", "utm"]), ("path + browser", ["path", "browser"]), ("path + cookie", ["path", "cookie"])):
    seen, hits = set(), 0
    for v in people: k = tuple(v[x] for x in parts); hits += k in seen; seen.add(k)
    print(f"{name:<23} {len(seen):>6,} copies, hit rate {hits / len(people):.1%}")
```

Output:

```text
path                        20 copies, hit rate 99.9%
path + language             40 copies, hit rate 99.8%
path + language + utm      160 copies, hit rate 99.2%
path + browser           5,802 copies, hit rate 71.0%
path + cookie           18,093 copies, hit rate 9.5%
```

- <b>Too much</b> in the key (cookies, browser name, advertising parameters): almost everything is a miss.
- <b>Too little:</b> dangerous. If the answer depends on the user but the cookie is not in the key, <b>visitor B sees visitor A's basket</b>.

So: personal pages do not go into the cache at all (<code>Cache-Control: private, no-store</code>).

---

## How long, and how to renew?

Your server says it in the header, CloudFront obeys within the limits of the rule:

- <code>Cache-Control: public, max-age=31536000, immutable</code>: one year, for files with a version in the name
- <code>s-maxage=60</code>: one minute in the CDN, regardless of what applies in the browser
- Nothing stated: <b>24 hours</b>

A new version of the website:

| Way | Effort | Attention |
| --- | --- | --- |
| <b>New name</b> (<code>app.3f9a.js</code>) | The build tool does it | Best way. The old one simply is not asked for any more |
| <b>Short TTL</b> for the HTML | None | A minute later everyone has it |
| <b>Invalidation</b> | A command | 1,000 paths a month are free. Does <b>not</b> clear the visitors' browsers |

How invalidation is thought through in general: [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing).

---

## Security

- <b>HTTPS:</b> free certificate via ACM. It must be created in the region <b>us-east-1</b>, otherwise it does not appear in the list. A classic.
- <b>OAC</b> (Origin Access Control): the S3 bucket stays private, only this one distribution may read. Older texts call the predecessor OAI.
- <b>WAF:</b> filter against attacks: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them). Protection from floods (Shield Standard) is always included.
- <b>Signed URLs</b> (one file) and <b>signed cookies</b> (a whole area): only for paying customers, only until tonight.

How this works, in words: your server writes down the address and the expiry date and signs both with a key that only it has. CloudFront checks the signature with the matching public half. If the visitor adds a year to the expiry date by hand, the signature no longer fits, and he gets error 403. The idea behind it: [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures).

---

## Code at the kiosk

| | CloudFront Functions | Lambda@Edge |
| --- | --- | --- |
| Time | Under 1 ms | 5 to 30 seconds |
| Language | JavaScript | Node.js, Python |
| Network, files | No | Yes |
| For | Redirect, change headers, tidy up the cache key | Fetch something, change pictures |

---

## What does it cost?

Either by consumption (gigabytes and requests, differing by continent) or, since November 2025, at a <b>flat rate</b>: Free $0 with 100 GB and 1 million requests a month, Pro $15, Business $200, Premium $1,000. With the flat rate there is no surprise after an attack or a viral article. Traffic from S3 or a load balancer <b>to</b> CloudFront costs nothing.

---

## Do I need it?

Yes, if visitors are far away, if there are many pictures or videos, or if the site should survive a rush. Less so for an internal application with twenty people in the same town. A CDN does not make slow database queries faster. It only hides them, until the first miss.

What browsers keep by themselves, and what the page itself contributes: [Rendering Modes: CSR, SSR, SSG, DSG and ISR](/wiki/computer-science/rendering-modes-csr-ssr-ssg-dsg-and-isr) and [How a Browser Draws a Page: HTML, CSS and the DOM](/wiki/computer-science/how-a-browser-draws-a-page-html-css-and-the-dom).

---

## Common mistakes

- <b>Personal answers in the cache.</b> The worst mistake of all.
- <b>All cookies and headers in the key.</b> Hit rate zero.
- <b>Bucket still public</b>, so everyone goes past CloudFront.
- <b>Invalidating <code>/*</code> on every release</b> instead of using version names.
- <b>Certificate in the wrong region.</b>
- <b>Caching error pages for a long time.</b> The mistake is repaired, the visitors still see it.

---

## Deep dive (interview Q&A)

<toggle>
How does a CDN work?

Requests go to the nearest location. If the copy is there and valid, it answers itself, otherwise it fetches from the origin and keeps the answer.
</toggle>

<toggle>
What is a cache key?

The parts of a request by which CloudFront recognises whether it already has an answer: by default domain and path, optionally headers, cookies, parameters.
</toggle>

<toggle>
How do you bring a new version to the visitors?

Files with a hash in the name and a long TTL, the HTML with a short TTL. Invalidation as an exception.
</toggle>

<toggle>
How do you protect the origin?

With OAC for S3. For load balancers with VPC origins or a secret header, and security groups that only allow CloudFront.
</toggle>

<toggle>
Signed URL or signed cookie?

URL for single files, cookie for many files or when the addresses should not change.
</toggle>

<toggle>
Does CloudFront help with dynamic content?

Yes: shorter connection set-up, re-used connections, AWS's own network, and protection. Even without caching.
</toggle>

---

## Interview cheatsheet

- Origin, edge, distribution, behaviour.
- Key small, but never too small.
- Hash in the name instead of invalidation.
- OAC: bucket stays private.
- Certificate in us-east-1.
- 24 hours if nobody says anything.

## Where this leads

- [S3: Object Storage](/wiki/computer-science/s3-object-storage): the most common origin
- [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book): how the visitor finds the kiosk
- [Latency](/wiki/system-design/latency): why distance costs time
- [Caching Fundamentals](/wiki/system-design/caching-fundamentals): caching as a principle

Sources: [AWS, CloudFront FAQs](https://aws.amazon.com/cloudfront/faqs/), [Functions or Lambda@Edge](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/edge-functions-choosing.html), [flat-rate plans](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html). The examples are models that ran locally, not at CloudFront.
