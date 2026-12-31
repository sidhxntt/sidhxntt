---
title: "Cloud Models: Public, Private, IaaS, PaaS and SaaS"
slug: "cloud-models-public-private-iaas-paas-and-saas"
section: "Cloud & DevOps"
group: "Cloud Basics"
order: 6003
icon: "🏘️"
cover: "https://images.unsplash.com/photo-1780765475800-a4eb8b992989"
coverPosition: "50%"
---

<callout icon="🍕" color="orange_bg">
<b>Two questions that are often mixed up: how much is done for you (IaaS, PaaS, SaaS)? And who else is in the building (public, private, hybrid)?</b>

- <b>IaaS:</b> you get the computer. <b>PaaS:</b> you only bring the program. <b>SaaS:</b> you only log in
- The further up, the <b>less work</b> and the <b>less control</b>
- Whatever you choose: <b>data and access rights always stay your responsibility</b>
</callout>


<table-of-contents />

---

## In plain words

You want to live somewhere.

- <b>Your own house</b> (own data centre): everything is yours. So is the leaking roof.
- <b>Unfurnished flat</b> (<b>IaaS</b>): walls, water, electricity are there. Furniture, cleaning and lock are your business.
- <b>Furnished flat with service</b> (<b>PaaS</b>): you bring your suitcase. Somebody cleans and repairs. But you may not knock down a wall.
- <b>Hotel</b> (<b>SaaS</b>): you get a key. You cannot even choose the curtains.
- <b>Meeting room by the minute</b> (<b>FaaS</b>, serverless): it only exists while you are using it.

And the second question is a completely different one: is it a <b>block of flats</b> (public), a <b>villa with a fence</b> (private), both with a corridor in between (hybrid), or a <b>housing cooperative</b> of like-minded people (community)?

Where the comparison stops: you live in <b>one</b> home. Companies use all of them at the same time: mail as SaaS, the website as PaaS, the special calculation as IaaS.

---

## Who does what?

![Blue: you. Green: the provider](cs-service-models.svg)

| | You look after | Example | Good for |
| --- | --- | --- | --- |
| <b>IaaS</b> | Operating system, updates, everything above | EC2, Google Compute Engine, Hetzner Cloud, DigitalOcean | Special requirements, moving old systems |
| <b>PaaS</b> | Your program and your data | Elastic Beanstalk, Heroku, Google App Engine, Azure App Service | Small teams, normal web applications |
| <b>CaaS</b> (containers) | Your container | ECS, Cloud Run, Kubernetes services | In between |
| <b>FaaS</b> | Single functions | Lambda, Cloudflare Workers | Irregular load, small tasks |
| <b>SaaS</b> | Users, settings, content | Google Workspace, Salesforce, Slack, Notion | Everything that is not your core business |

IaaS was once also called "hardware as a service", SaaS "software on demand".

---

## What do you gain, what do you give up?

| | IaaS | PaaS | SaaS |
| --- | --- | --- | --- |
| Time until the start | Hours | Minutes | At once |
| Security updates of the system | <b>You</b> | They | They |
| Choose the version of the software | Freely | From a list | No |
| Look inside when something is stuck | Everywhere | Partly | Hardly |
| Changing the provider | Easy | Medium | <b>Only the data, if they give them out</b> |
| Price per unit | Low | Medium | High, but no work |

A calculation that people like to forget:

```py
def month(rent, hours, hourly=60): return rent + hours * hourly
print("one small web application, per month:")
for name, rent, hours in (("IaaS: 2 small servers", 40, 10), ("PaaS", 110, 2), ("own hardware, share", 25, 16)): print(f"  {name:<24} {rent:>4} rent + {hours:>2} h of work = {month(rent, hours):>5}")
print("a hundred of them, well automated:")
for name, rent, hours in (("IaaS", 4000, 60), ("PaaS", 11000, 25)): print(f"  {name:<24} {rent:>5} rent + {hours:>2} h of work = {month(rent, hours):>5}")
```

Output:

```text
one small web application, per month:
  IaaS: 2 small servers      40 rent + 10 h of work =   640
  PaaS                      110 rent +  2 h of work =   230
  own hardware, share        25 rent + 16 h of work =   985
a hundred of them, well automated:
  IaaS                      4000 rent + 60 h of work =  7600
  PaaS                     11000 rent + 25 h of work = 12500
```

(All figures are made up.) For small things working time decides, and PaaS is cheaper although it looks more expensive. For large ones it turns round.

---

## Who else is in the building?

| | <b>Public</b> | <b>Private</b> | <b>Hybrid</b> | <b>Community</b> |
| --- | --- | --- | --- | --- |
| Who | Everybody | One organisation | Both, connected | Several with the same requirements |
| Example | AWS, Azure, Google | OpenStack in your own building | Patient data here, website there | Universities, authorities |
| For it | No purchase, endless, quick | Full control, clear legal situation | Sensitive things stay at home | Shared costs and rules |
| Against it | Shared, dependent | Expensive, needs specialists, <b>limited</b> | <b>Most complicated</b> | Who decides? |

And <b>multi-cloud:</b> several public providers. Sensible if you need the best service of each, or if a law demands it. As insurance against failure it is usually too expensive.

### Is public less secure?

That is what many textbooks say. It is not that simple. The large providers have more security specialists than almost any company. What is true: a <b>mistake</b> in the settings is immediately visible to the whole world. In your own cellar the same mistake is only visible to your colleagues. So it is not that the building is less secure. The front door is on a busier street.

---

## Worked example: a hospital

| Task | Choice | Why |
| --- | --- | --- |
| E-mail, calendar | SaaS | Nobody has to reinvent this |
| Patient records | Private, or a public cloud with a contract and a location in your own country | Law |
| Website with appointments | PaaS, public | Small team, changing load |
| Evaluating X-ray images | IaaS with graphics cards, by the hour | Expensive hardware, rarely needed |
| Connection between them | Encrypted line, clear rules about what goes where | This is the hybrid part, and the difficult one |

Order of thinking: is there something finished (SaaS)? If not: can we get by with PaaS? Only then IaaS. Many teams begin at the wrong end, because it is more fun.

---

## Common mistakes

- <b>Mixing the two questions.</b> "Private or PaaS?" is like "red or round?"
- <b>IaaS without updates.</b> The computer is yours, so are its security holes.
- <b>SaaS without an exit.</b> Ask on the first day: how do I get my data out, in what format?
- <b>"Hybrid" as the result of not being able to decide.</b>
- <b>Forgetting rights in SaaS.</b> The colleague who left a year ago still has access.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between IaaS, PaaS and SaaS?

IaaS provides computers, storage and networks. PaaS provides a finished environment for your own program. SaaS provides finished software.
</toggle>

<toggle>
Which responsibility does the customer always have?

For their data, their users and access rights, and the settings.
</toggle>

<toggle>
What is a hybrid cloud?

A connected combination of private and public cloud, between which data or applications can move.
</toggle>

<toggle>
What is the difference between hybrid and multi-cloud?

Hybrid combines private and public. Multi-cloud uses several public providers.
</toggle>

<toggle>
Where does serverless belong?

FaaS stands above PaaS: you only bring functions, pay per call, and see no servers at all.
</toggle>

<toggle>
When would you choose IaaS over PaaS?

If you need control over the operating system, special software or hardware, or if the size makes your own operation worthwhile.
</toggle>

---

## Interview cheatsheet

- IaaS computer, PaaS platform, SaaS software, FaaS function.
- Up: less work, less control.
- Public, private, hybrid, community = who shares?
- Data and access: always you.

## Where this leads

- [EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers): IaaS in practice
- [Deploy with Elastic Beanstalk and Docker](/wiki/computer-science/deploy-with-elastic-beanstalk-and-docker): PaaS in practice
- [Lambda: Code Without Servers](/wiki/computer-science/lambda-code-without-servers): FaaS in practice
- [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas): building SaaS yourself

Sources: general knowledge, own calculation in Python 3.13. The product examples are not a recommendation.
