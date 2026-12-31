---
title: "API Design"
slug: "api-design"
section: "Fundamentals"
group: "API"
order: 2005
icon: "🏚️"
cover: "https://images.unsplash.com/photo-1637858868799-7f26a0640eb6"
coverPosition: "49.76%"
---

<callout icon="🧩" color="orange_bg">
**An API is the menu one program offers to another.** A good one is easy to guess, says clearly when something goes wrong, and does not change under your feet.

- Things in the address, actions through HTTP verbs
- Long lists come in pieces, with a bookmark
- Adding is harmless, renaming breaks somebody
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [HTTP](/wiki/computer-science/http), [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book)

## In plain words

You sit in a restaurant. You do not walk into the kitchen. You read the **menu**, tell the **waiter** what you want, and the plate arrives. The kitchen can get a new oven or a new cook, and you notice nothing, as long as the menu stays the same.

An **API** (application programming interface) is the menu and the waiter for programs:

| Restaurant | Software |
| --- | --- |
| Guest | The client: an app, a website, another company's program |
| Menu | The API documentation: what can be asked for |
| Waiter | The API itself |
| Kitchen | The server and its database, hidden from the guest |

**API design is writing a good menu.** Clear names, no surprises, and no changes that confuse regular guests. The comparison stops at one point: a guest can ask back, a program cannot. So everything must be written down exactly.

---

## Kinds of APIs

**By who may use it:** *public* (anyone can sign up, like a weather service), *partner* (selected companies), *internal* (only your own teams).

**By style:** REST is the most common for the web, and this page is about it. The others:

- **GraphQL:** the client writes down exactly which fields it wants. See [GraphQL](/wiki/system-design/graphql)
- **RPC and gRPC:** calling a function on another machine. See [Synchronous Communication](/wiki/system-design/synchronous-communication)
- **SOAP:** older, strict, XML messages with a formal contract. Still found in banks, telecoms and older company software

The word API is also used for things that are not on the web, such as the functions of a library or of the operating system.

---

## REST in one minute

REST treats everything as a **thing with an address** (a *resource*), and uses the few verbs that HTTP already has.

```txt
GET    /users        list the users
POST   /users        create a user
GET    /users/42     show user 42
PUT    /users/42     replace user 42 completely
PATCH  /users/42     change a part of user 42
DELETE /users/42     delete user 42
```

Two rules behind it:

- **Every request is complete.** The server does not remember the last one. So any of ten servers can answer
- **Same pattern everywhere.** Whoever knows `/users` can guess `/orders`

### Which verb may be repeated?

Networks fail, and clients try again. So it matters what a second identical request does.

| Verb | Changes something? | Safe to repeat? |
| --- | --- | --- |
| GET | No | Yes |
| PUT | Replaces the whole thing | Yes, the result is the same |
| DELETE | Removes | Yes, gone stays gone |
| PATCH | Changes a part | Depends: "set name to Asha" yes, "add 5" no |
| POST | Creates | **No.** Two requests, two orders |

For `POST`, let the client send a unique key and refuse the second one, see [Idempotency](/wiki/system-design/idempotency).

---

## Good and bad, side by side

| Bad | Good | Why |
| --- | --- | --- |
| `GET /getAllBooks` | `GET /books` | The verb is already there: GET |
| `POST /books/123/update` | `PATCH /books/123` | The same |
| `/book/123` and `/authors` | `/books/123` and `/authors` | One style: always plural |
| `200 OK` with "error" in the text | The right status code | Programs look at the code first |
| All 2 million books at once | `GET /books?limit=50` | See paging below |

### Status codes that matter

| Code | Meaning | Who has to act |
| --- | --- | --- |
| 200, 201, 204 | Worked, created, worked with nothing to return | Nobody |
| 400, 422 | Your request is wrong | The client, repeating does not help |
| 401 | I do not know who you are | Log in |
| 403 | I know you, and you may not | Nobody, or ask for rights |
| 404 | Not there | |
| 409 | It clashes with the present state | Load again, then decide |
| 429 | Too many requests | Wait, see `Retry-After` |
| 500, 503 | Our fault, or overloaded | Try again later |

### One shape for errors

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Only 2 left.",
    "field": "quantity",
    "requestId": "req_8f2a"
  }
}
```

A code for the program, a sentence for the person, and an id so that support can find the request in the logs.

---

## Paging: returning a long list in pieces

A list of a million posts cannot be sent at once. There are two ways to cut it.

### Page numbers (offset)

`GET /posts?limit=20&offset=40` means: skip 40, give me 20.

```sql
SELECT * FROM posts ORDER BY id DESC LIMIT 20 OFFSET 40;
```

Easy, and the user can jump to page 7. But there are two problems. The database must **walk over** all skipped rows. And if somebody adds a post while you read, everything moves down by one, and you see a post twice.

### A bookmark (cursor)

`GET /posts?limit=20&after=eyJpZCI6...` means: continue after this one.

```sql
SELECT * FROM posts WHERE id < 981 ORDER BY id DESC LIMIT 20;
```

With an index the database jumps straight to the place.

![Page numbers slip when something new arrives. A bookmark stays where it is](sd-api-paging.svg)

I measured both on a PostgreSQL table with 1 million rows, asking for 20 rows deep inside the list: with an offset of 900,000 it took about **43 ms**, with a bookmark **under 1 ms**. On page 1 there is no difference.

### A complete example

If several posts have the same time, the time alone is not a safe bookmark. So use time **and** id together:

```python
import base64, json, sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE posts (id INTEGER PRIMARY KEY, created TEXT, title TEXT)")
db.execute("CREATE INDEX by_time ON posts (created DESC, id DESC)")
db.executemany("INSERT INTO posts VALUES (?, ?, ?)",
               [(i, f"2026-12-{10 + i // 3:02d}", f"post {i}") for i in range(1, 8)])


def encode(row):
    return base64.urlsafe_b64encode(json.dumps([row[1], row[0]]).encode()).decode()


def page(limit, after=None):
    sql, args = "SELECT * FROM posts", []
    if after:
        sql += " WHERE (created, id) < (?, ?)"
        args = json.loads(base64.urlsafe_b64decode(after))
    rows = db.execute(sql + " ORDER BY created DESC, id DESC LIMIT ?", (*args, limit + 1)).fetchall()
    more, rows = len(rows) > limit, rows[:limit]           # one extra row tells us if there is more
    return {"data": [r[2] for r in rows], "next": encode(rows[-1]) if more else None}


first = page(3)
db.execute("INSERT INTO posts VALUES (99, '2026-12-31', 'brand new')")     # somebody posts meanwhile
second = page(3, after=first["next"])
third = page(3, after=second["next"])
print(first["data"], second["data"], third["data"], third["next"])
```

```txt
['post 7', 'post 6', 'post 5'] ['post 4', 'post 3', 'post 2'] ['post 1'] None
```

Although a new post arrived in between, nothing was shown twice and nothing was skipped.

| | Page numbers | Bookmark |
| --- | --- | --- |
| Jump to page 7 | Yes | No |
| Deep pages | Slow | Quick |
| New entries while reading | Doubles and gaps | Stable |
| Use for | Admin tables, small lists | Feeds, chats, endless scrolling |

The bookmark is written in an unreadable form on purpose, so that nobody builds on its content and you can change it later. For chats with time stamps, `?before=2026-12-31T10:00:00Z` is a readable version of the same idea.

---

## A worked example: a timeline

**Task:** the app shows posts of people I follow, reposts, and posts that mention me.

```txt
GET /v1/users/42/timeline?limit=20&after=eyJ...
GET /v1/users/42/mentions?limit=20&after=eyJ...
```

Two addresses, because these are two lists with their own bookmarks.

```json
{
  "data": [
    { "id": "991", "type": "post", "author": { "id": "7", "name": "Ravi" },
      "text": "Queues are just patience.", "createdAt": "2026-12-31T10:02:11Z", "versions": ["991"] }
  ],
  "paging": { "next": "eyJ0IjoiMjAy...", "hasMore": true }
}
```

Small decisions worth copying:

- **Ids are texts, not numbers.** JavaScript cannot hold very large whole numbers exactly
- **Times in UTC** in the ISO format, and the app turns them into local time
- **The author is included in short form,** or the app would need 20 more requests
- **`versions`** lists earlier ids if a post can be edited
- **New posts on top:** ask with `?since=991`, or keep a live connection, see [Push vs Pull](/wiki/system-design/push-vs-pull)

---

## Changing the menu without losing guests

**Harmless:** adding a new field or a new address. **Harmful:** removing, renaming, or changing the meaning. For harmful changes you need a new version:

| Where | Example | |
| --- | --- | --- |
| In the path | `/v1/users` | Visible, simple, most common |
| In a header | `Accept: application/vnd.shop.v2+json` | Clean addresses, harder to try out |
| As a parameter | `/users?version=2` | Easy to forget |

Keep the old version for an announced time, measure who still uses it, write to them, and only then turn it off.

---

## The life of an API

1. **Agree on the contract first.** Write it as an OpenAPI file, before the code. App and server teams can then work at the same time
2. Build, and test against the contract
3. Publish, with examples that can be copied
4. Watch it: errors, slow calls, who uses what
5. Improve, and one day announce the end

**Useful tools:** OpenAPI (Swagger) for the contract, Postman, Insomnia or `curl` for trying, and generators that make client code from the contract.

---

## Common mistakes

- Showing your database tables as they are. The menu should not list the shelves of the kitchen
- No limit on list size
- `200 OK` for errors
- Returning more than needed, such as a password hash or an internal note
- Breaking changes "because nobody uses that"

---

## Deep dive (interview Q&A)

<toggle>
How do you design an action that is not a thing, such as "cancel an order"?

Make it a thing: `POST /orders/55/cancellation`. Or change the state: `PATCH /orders/55` with `{"status": "cancelled"}`. The first has an advantage: the cancellation can carry its own reason and time.
</toggle>

<toggle>
How do you handle something that takes minutes?

Answer `202 Accepted` with the address of a job: `/jobs/88`. The client asks there for the state, or is told by a webhook. See [Design Webhook](/wiki/system-design/design-webhook).
</toggle>

<toggle>
Two people edit the same thing. How does the API help?

Return a version (an `ETag`) when reading. The client sends it back with `If-Match` when writing. If somebody changed the thing meanwhile, the answer is `412 Precondition Failed`, and nothing is overwritten.
</toggle>

<toggle>
How do you protect an API from too much use?

A limit per client, `429` with `Retry-After`, a largest page size, and a time limit for each request. See [Design Rate Limiter](/wiki/system-design/design-rate-limiter). Who may call at all is in [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization).
</toggle>

---

## Interview cheatsheet

- Things in the address, verbs from HTTP, plural names
- Know which verbs may be repeated. POST needs a key
- Bookmark for feeds, page numbers for admin tables
- One shape for all errors, with a request id
- Adding is harmless, renaming needs a new version
- "I would agree on the contract first, then build"
