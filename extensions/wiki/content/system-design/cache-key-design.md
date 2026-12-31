---
title: "Cache Key Design"
slug: "cache-key-design"
section: "Fundamentals"
group: "Caching"
order: 2023
icon: "🔑"
cover: "https://images.unsplash.com/photo-1640367169401-534dec442631"
coverPosition: "25.62%"
---

<callout icon="🔑" color="green_bg">
**A cache gives whatever lies under a key to anyone who asks with that key.** So the key must say everything that makes the answer different.

- Plan: service, version, what, which one
- Forget the user in the key, and people see each other's data
- A new version in the key replaces emptying the cache
</callout>

<table-of-contents />

---

## In plain words

In a cloakroom you get a number for your coat. If two people had number 42, one of them would go home in the wrong coat.

A cache key is that number. It is a text such as `user:v2:profile:42`, and whatever is stored under it is given to **anyone who asks with that text**. The cache does not check whether it is the right coat. So nearly all bad caching accidents, from strange errors to showing somebody else's data, begin with a badly chosen key.

---

## The building plan

```txt
service : version : what : which one

user:v2:profile:42
```

![Four parts, and what goes wrong if one is missing](sd-cachekey-anatomy.svg)

- **Service** (*namespace*): several teams use the same Redis. Without it, user 42 and invoice 42 meet under `42`
- **Version:** the form of the stored data. More on this below
- **What:** profile, settings, basket. One user has several entries
- **Which one:** usually the id

Use `:` everywhere. Many tools show such keys as folders.

---

## The rule that prevents the worst accident

<callout icon="🔑" color="red_bg">
<b>Everything that changes the answer belongs in the key.</b>
</callout>

Ask yourself: "Would another person, in another language, with other rights, get a different answer?" Then these things must be in the key:

| The answer depends on | Key |
| --- | --- |
| The user | `feed:v1:user:42` |
| The company, in software for many customers | `acme:report:v1:sales` |
| Language and currency | `product:v3:page:77:de:EUR` |
| The rights | `doc:v1:list:role:editor` |
| Page and size | `posts:v1:list:after:981:limit:20` |

Forget the user, and the second visitor sees the first one's basket. It does happen, also to well-known companies.

---

## The version: changing without an accident

Today a profile has name and email. Tomorrow's program also expects a picture. In the cache there are still thousands of old entries without it.

**Without a version:** the new program reads an old entry and fails, or you have to empty the whole cache, and the database gets all the traffic at once.

**With a version:** the new program reads and writes `user:v2:...`. The old entries under `v1` are never read again and disappear by their lifetime. During the update, old and new servers run side by side without disturbing each other.

The price: for a short time some data is stored twice.

---

## Long and endless keys

**Long keys cost memory.** A million entries with keys of 200 bytes are 200 MB, only for names. Keep them short but readable: `user:v2:profile:42` is good, `u2p42` saves little and costs you an hour when searching for an error.

**Large input:** do not write a whole search query into the key. Make a fingerprint of it:

```python
import hashlib, json


def search_key(query, filters, version=1):
    clean = {
        "q": " ".join(query.lower().split()),                      # "Red  Shoes" = "red shoes"
        "f": {k: sorted(v) if isinstance(v, list) else v for k, v in filters.items()},
    }
    text = json.dumps(clean, sort_keys=True, separators=(",", ":"))  # same content, same text
    return f"search:v{version}:results:{hashlib.sha256(text.encode()).hexdigest()[:16]}"


a = search_key("Red  Shoes", {"size": [39, 38], "brand": "acme"})
b = search_key("red shoes", {"brand": "acme", "size": [38, 39]})
c = search_key("red shoes", {"brand": "acme", "size": [38]})
print(a)
print("same search, same key:", a == b)
print("other search, other key:", a != c)
```

```txt
search:v1:results:a1cee5dd0c690c0d
same search, same key: True
other search, other key: True
```

Notice the step before the fingerprint: **tidy up first.** Capital letters, double spaces and the order of filters should not create new entries. Each unnecessary difference lowers the hit rate.

**Endless keys.** Every free search text makes a new entry, and most are never asked again. Give them a short lifetime, and make sure the cache throws out old entries when it is full.

---

## Patterns to copy

| For | Pattern | Example |
| --- | --- | --- |
| One thing | `service:version:what:id` | `user:v2:profile:42` |
| A calculated result | `service:version:what:fingerprint` | `search:v1:results:a1cee5dd` |
| Something per user | `service:version:user:id:what` | `cart:v1:user:42:items` |
| A list | `service:version:what:id` | `feed:v1:timeline:42` |
| Settings | `config:version:name` | `config:v3:flags` |
| In Redis Cluster, to stay together | `{...}` around the common part | `cart:v1:{42}:items`, `cart:v1:{42}:total` |

---

## Write it once

Do not build keys all over the code. Put them into one place:

```py
class Keys:
    PROFILE_VERSION = 2

    @staticmethod
    def profile(user_id):
        return f"user:v{Keys.PROFILE_VERSION}:profile:{int(user_id)}"
```

Then reading, writing and deleting cannot disagree. And `int()` keeps strange input from becoming part of a key.

---

## Common mistakes

| Mistake | What you see | Cure |
| --- | --- | --- |
| `cache:42` | Things overwrite each other | Service and kind in the key |
| User forgotten | Someone sees foreign data | Everything that changes the answer |
| No version | Errors after an update | `v2` |
| Current time in the key | Never a hit | Round it, or leave it out |
| Order of filters | Low hit rate | Tidy up first |
| Personal data in the key | Email addresses in logs and tools | Use the id, or a fingerprint |

---

## Deep dive (interview Q&A)

<toggle>
How do I delete everything that belongs to user 42?

Searching all keys by pattern is slow in a large cache. Better: keep a list of the user's keys, or put a **user version** into them: `user:42:gen:7:...`. Add 1 to the number, and all old entries are out of reach at once.
</toggle>

<toggle>
Can two different texts get the same fingerprint?

With 16 hexadecimal digits (64 bits) and some millions of entries the chance is tiny. If a mix-up would be serious, store the original question together with the result and compare after reading.
</toggle>

<toggle>
Where does the version come from?

A constant in the code, changed together with the form of the data. Do not use the version of the whole program, or every delivery empties your cache.
</toggle>

---

## Interview cheatsheet

- `service:version:what:id`
- Everything that changes the answer belongs in the key
- New form, new version, no emptying
- Tidy up the input, then make a fingerprint
- Build keys in one place
