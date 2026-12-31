---
title: "Security & Observability"
slug: "security-observability"
section: "Fundamentals"
group: "Caching"
order: 2029
icon: "👀"
cover: "https://images.unsplash.com/photo-1618519764620-7403abdbdfe9"
coverPosition: "50%"
---

<callout icon="🔒" color="green_bg">
**Two questions about every cache: can it show someone the wrong data, and would we notice if it stopped working?**

- An answer meant for one person must never be given to many
- Hit rate, answer time, thrown out, memory: four numbers with alarms
- Watch the change, not only the level
</callout>

<table-of-contents />

---

## In plain words

A hotel receptionist is clever. When a guest asks something, she writes the answer on a card, so that she can answer the next one faster.

- "When is breakfast?" Card. Great for everybody
- "What is my room number?" Card. The next guest asks the same question, and she reads him the number of **another person's** room

She was not bad, only quick. That is how most data leaks through caches happen: **an answer that was meant for one was given to many.**

The second half of the page is about a different question: how do you know whether your cache is healthy? From outside, a cache that has not worked for a week looks exactly like one that works. Everything is only slower.

---

## Part 1: what must not be in the cache

### Accident 1: the wrong person

The key is `profile:current`. Asha opens her profile, and the answer is stored. Ravi opens his, and gets Asha's.

```python
cache = {}


def page(user, key):
    return cache.setdefault(key, f"profile of {user}")


print("Ravi sees:", [page(u, "profile:current") for u in ("Asha", "Ravi")][-1])
cache.clear()
print("Ravi sees:", [page(u, f"user:v1:{u}:profile") for u in ("Asha", "Ravi")][-1])
```

```txt
Ravi sees: profile of Asha
Ravi sees: profile of Ravi
```

**The rule:** whatever decides about the answer belongs in the key. User, company, role, language. More in [Cache Key Design](/wiki/system-design/cache-key-design).

And: when a person **loses a right**, old answers must not go on giving access. Put a version of the rights into the key, or check the right each time and cache only the content.

### Accident 2: the key to the house

An answer contains a login cookie, and the CDN stores it. Now the next hundred visitors get the cookie and **are** this user.

A CDN does what the server tells it. So on every answer that belongs to a person:

```txt
Cache-Control: private, no-store
```

| Header | Meaning |
| --- | --- |
| `public, max-age=3600` | Everybody may keep it for an hour |
| `private, max-age=60` | Only this person's browser |
| `no-cache` | May be kept, but ask before each use (the name is misleading) |
| `no-store` | Do not keep it at all |

Check this automatically before every delivery: *no address behind the login may answer with `public`, and no cached answer may contain `Set-Cookie`.*

### Accident 3: secrets lying about

The database is protected: rights, encryption, a record of who looked at what. The cache is often an open drawer next to it, and everyone in the team can read it "for debugging".

- Store **only what the page needs:** name and picture, not the address and the phone number
- Never: passwords, card numbers, complete tokens
- If it must be: encrypted by the program, with a short lifetime
- Password and encrypted connection for the cache itself, and never reachable from the internet
- **Deleting a person** also means deleting them from the cache. A short lifetime does this by itself, if you say so in your rules

---

## Part 2: is it healthy?

Four numbers are enough to begin with:

![Four numbers, and what a bad value tells you](sd-cachesec-four.svg)

### 1) Hit rate

```txt
hits ÷ (hits + misses)
```

The most important one. **Watch changes, not only the level.** 85% can be normal for a search and terrible for a product page.

Falls slowly over weeks: more data, same size. Falls suddenly: an update changed a key, a server is empty, or somebody asks for things that do not exist.

### 2) Answer time, especially p99

A simple question to Redis in the same building takes well under a millisecond to a few. If p99 rises: values too large, one slow command blocks all others (Redis has `SLOWLOG` for this), or the network is full.

### 3) Thrown out per second

A full cache throws things out, and that is normal. It becomes a sign when the number **rises** and the hit rate **falls** at the same time: too small.

### 4) Memory

Current use and the limit. In Redis: once `maxmemory` is reached, it throws out, or refuses writing if no rule is set. Look at the trend: "full in three weeks" is a good message, "full since tonight" is not.

### Get them from Redis

```bash
redis-cli INFO stats  | grep -E "keyspace_hits|keyspace_misses|evicted_keys"
redis-cli INFO memory | grep -E "used_memory:|maxmemory:|maxmemory_policy"
```

The counters run since the start of the server. So calculate with the **difference** between two moments. And measure the hit rate per kind of data in your program too: 95% in total can hide that search is at 10%.

### Alarms to begin with

| Alarm | Because |
| --- | --- |
| Hit rate 10 points below normal for 5 minutes | The database will feel it first |
| p99 above 5 ms | Something blocks |
| Ten times more thrown out than usual | A job or a new feature fills it |
| Memory above 90%, if throwing out is not switched on | Writing will soon fail |
| Queries at the database because of misses, above its limit | The one that wakes somebody up |

Adjust all numbers to your own normal days.

---

## A fifth number: is it right?

The four tell you whether the cache is **quick**. Whether it is **correct** you learn from random checks: take 100 random keys every few minutes, compare them with the database, and count the differences. Nobody misses this number until they have it.

---

## Common mistakes

- `public` on a page behind the login
- `no-cache`, in the belief that nothing is stored
- Only the total hit rate
- Alarms on fixed numbers copied from an article (also from this one)

---

## Deep dive (interview Q&A)

<toggle>
Can you cache for companies that share one system?

Yes, with the company id at the front of **every** key, set by a common helper and never by hand. For customers with strict rules, take a separate cache. Also limit how much one customer may use, so that one cannot push out all the others. See [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas).
</toggle>

<toggle>
What is cache poisoning?

An attacker gets the cache to store a harmful answer, which is then given to everybody. It happens, for example, when the answer depends on a header that is not part of the key. So: put it into the key, or do not let it influence the answer.
</toggle>

<toggle>
A customer reports seeing foreign data. What do you do first?

Switch the cache off for this address, before searching for the cause. Then find out from the logs which key it was and who else may have seen it, and inform the people responsible for data protection. Repair the key, change the version, switch on again.
</toggle>

---

## Checklist for a design

- [ ] What is stored, and how large is it?
- [ ] Key: person, company, version
- [ ] Lifetime with a little randomness, and deleting on change
- [ ] How old may it be?
- [ ] What happens when it is empty, or gone?
- [ ] What must never be in it?
- [ ] Hit rate, time, thrown out, memory, with alarms

---

## Interview cheatsheet

- Leaks happen when one person's answer is stored for all
- `private, no-store` for everything personal
- `no-cache` does not mean "do not store"
- Hit rate, p99, thrown out, memory
- Watch the change, not only the level
