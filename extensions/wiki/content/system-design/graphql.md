---
title: "GraphQL"
slug: "graphql"
section: "Fundamentals"
group: "API"
order: 2074
icon: "🧩"
cover: "https://images.unsplash.com/photo-1589495374906-b7f5ca5de879"
coverPosition: "50%"
---

<callout icon="🧩" color="purple_bg">
**GraphQL lets the client say exactly which data it wants, in one request.** The server publishes a typed menu, and the client orders from it.

- No extra fields, and no second and third call to fill the screen
- One schema that every team and every app can read
- The price: caching, access rules and cost control become your job
</callout>

<table-of-contents />

---

## In plain words

Think of two ways to eat out.

**A set menu** is quick to order, and the kitchen knows exactly what to cook. But you get the soup even if you only wanted the main course, and if you want something extra you must order again. That is a typical REST API: each address returns a fixed plate.

**A build-your-own counter** lets you point: rice, no beans, double salad, and a drink, all in one go. You get exactly that. That is GraphQL.

The counter has a price. No two plates are the same, so the kitchen cannot prepare them in advance (caching gets harder). And one hungry customer can order a hundred things at once (you need limits).

---

## The problem it solves

A phone app shows a profile: a name, a photo and the titles of the last three posts.

**With REST** the app may need three calls, and each brings things it never shows:

```txt
GET /users/7              -> name, photo, birthday, address, settings, ...
GET /users/7/posts        -> 50 posts with full text
GET /posts/91/comments    -> to show one number
```

- Getting too much is called **over-fetching**. It wastes mobile data.
- Needing another call for the rest is **under-fetching**. Every extra round trip adds waiting time, and on a phone network one trip can be 100 ms or more.

**With GraphQL** it is one call, and the answer has the same shape as the question:

```graphql
query {
  user(id: "7") {
    name
    photoUrl
    posts(limit: 3) {
      title
      commentCount
    }
  }
}
```

```json
{
  "data": {
    "user": {
      "name": "Asha",
      "photoUrl": "https://img.example/7.jpg",
      "posts": [
        { "title": "Caching", "commentCount": 12 },
        { "title": "Queues", "commentCount": 3 },
        { "title": "Locks", "commentCount": 8 }
      ]
    }
  }
}
```

---

## The three building blocks

### 1) The schema: the menu

The schema lists everything that can be asked for, and the type of every field. It is the contract between the app and the server.

```graphql
type User {
  id: ID!              # the ! means: never empty
  name: String!
  posts(limit: Int = 3): [Post!]!
}

type Post {
  id: ID!
  title: String!
  author: User!
}

type Query        { user(id: ID!): User }
type Mutation     { addUser(name: String!, email: String!): User! }
type Subscription { userAdded: User! }
```

| Word | Meaning |
| --- | --- |
| **Scalar** | A single value: `Int`, `Float`, `String`, `Boolean`, `ID` |
| **Object type** | A thing with fields, such as `User` |
| **Enum** | One from a fixed list, such as `ACTIVE` or `BLOCKED` |
| **Interface** | A set of fields several types promise to have |
| **Union** | "One of these types", for example a search result that is a user or a post |
| **Input type** | A bundle of values the client sends in |

### 2) The operations: what you can do

- **Query** reads.
- **Mutation** changes something, and can return the new state in the same answer.
- **Subscription** keeps a connection open, and the server sends updates as they happen. The connection part works like any other live channel, see [Push vs Pull](/wiki/system-design/push-vs-pull).

### 3) The resolvers: the cooks

A **resolver** is a function that knows how to get one field. The server walks through the question and calls the resolver of each field. `user` may read from a database, `photoUrl` from a file service, and `commentCount` from a cache. The client never notices.

![Flow diagram: App: one question, GraphQL server, 1. Parse and check against the schema, 2. Run the resolvers, Posts service, 3. Build one answer in the asked shape](diagram:flow-43f7ceb4b828.svg)

---

## The trap everybody meets: N+1

Ask for 3 posts with their authors. The simple code does **1** query for the posts and then **1 more for each author**. With 100 posts it is 101 database queries for one screen.

The fix is to wait a tiny moment, collect all the author ids that are needed, and fetch them in **one** query. The usual tool in JavaScript is called DataLoader. This example runs as it is (`npm install graphql dataloader`):

```js
import { buildSchema, graphql } from "graphql";
import DataLoader from "dataloader";

const schema = buildSchema(`
  type User   { id: ID!  name: String! }
  type Post   { id: ID!  title: String!  author: User! }
  type Query  { posts(limit: Int = 3): [Post!]! }
`);

const users = { 1: { id: 1, name: "Asha" }, 2: { id: 2, name: "Ravi" } };
const posts = [
  { id: 10, title: "Caching", authorId: 1 },
  { id: 11, title: "Queues", authorId: 2 },
  { id: 12, title: "Locks", authorId: 1 },
];

let dbCalls = 0;
const oneUser = async (id) => { dbCalls++; return users[id]; };
const manyUsers = async (ids) => { dbCalls++; return ids.map((id) => users[id]); };

const makeRoot = (loadUser) => ({
  posts: ({ limit }) => {
    dbCalls++;
    return posts.slice(0, limit).map((p) => ({ ...p, author: () => loadUser(p.authorId) }));
  },
});

const source = `{ posts { title author { name } } }`;

const naive = await graphql({ schema, source, rootValue: makeRoot(oneUser) });
console.log(JSON.stringify(naive.data.posts[0]), "| database calls:", dbCalls);

dbCalls = 0;
const loader = new DataLoader(manyUsers);        // a new one for every request
await graphql({ schema, source, rootValue: makeRoot((id) => loader.load(id)) });
console.log("with DataLoader | database calls:", dbCalls);
```

```txt
{"title":"Caching","author":{"name":"Asha"}} | database calls: 4
with DataLoader | database calls: 2
```

![The number of posts no longer changes the number of queries](sd-graphql-n-plus-1.svg)

<callout icon="⚠️" color="yellow_bg">
<b>Create a new loader for every request.</b> It remembers what it loaded. If all users share one, a person can be shown data that was loaded for somebody else.
</callout>

---

## Protecting the server

With REST you decide what each address costs. With GraphQL the client writes the question, so a short text can ask for an enormous amount of work: friends of friends of friends.

| Protection | What it does |
| --- | --- |
| **Page every list** | Nobody can ask for "all" |
| **Depth limit** | Refuse questions nested too deeply |
| **Limit on aliases and batches** | Stops the same field being asked 100 times in one request |
| **Cost points** | Each field has a price. Refuse, or slow down, clients who spend too much |
| **Trusted documents** | Your own apps send the id of a stored question, and nothing else is allowed. The strongest option when the API is not public |
| **Time limit** | Stop a question that runs too long |

A rate limit that only counts requests is weak here, because one request can be a thousand times heavier than another. Count cost instead. The basics are in [Design Rate Limiter](/wiki/system-design/design-rate-limiter).

### Who may see what

There is usually one address, `/graphql`, so you cannot protect data by address. Check access **where the data is loaded**, in the business code behind the resolver, so every path to that data has the same check. `user.email` must be protected whether it is reached from `me`, from `post.author` or from `search`.

---

## Caching

A REST answer has its own address, so browsers and CDNs can store it. A GraphQL question is normally sent with `POST` to one address, and shared caches do not store those. Your options:

1. **In the app:** client libraries keep every object by type and id, so a name changed on one screen changes on all of them.
2. **At the edge:** send the *id* of a stored question with `GET`. Now the address is short and the same every time, so a CDN can keep the answer.
3. **Behind the server:** cache the data the resolvers load, see [Caching Fundamentals](/wiki/system-design/caching-fundamentals).

---

## Errors look different

One question can partly succeed. If the comments service is down, you may still get the user:

```json
{
  "data": { "user": { "name": "Asha", "commentCount": null } },
  "errors": [
    {
      "message": "Comments are unavailable",
      "path": ["user", "commentCount"],
      "extensions": { "code": "UPSTREAM_DOWN" }
    }
  ]
}
```

The HTTP status can be 200 even though something failed. So your monitoring must look at the `errors` list, not only at status codes. In production, hide internal details from the messages.

A field marked `!` that fails cannot be `null`, so its **parent** becomes `null` instead. Mark a field `!` only if you can really promise it.

---

## Changing the API over time

REST APIs often move to `/v2`. In GraphQL you normally **add** new fields and mark old ones:

```graphql
type User {
  name: String! @deprecated(reason: "Use fullName")
  fullName: String!
}
```

Because clients name every field they use, you can measure exactly who still asks for `name` and remove it when nobody does.

---

## Many teams, one graph

In a large company each team owns part of the data. Two common ways to join them:

- **A gateway you write by hand** that calls each service. Simple, and the gateway team becomes a bottleneck.
- **Federation:** each team publishes its own piece of the schema, and a router combines the pieces and plans which service to call. More moving parts, but teams work independently.

---

## REST, GraphQL or gRPC?

| | REST | GraphQL | gRPC |
| --- | --- | --- | --- |
| Best for | Public APIs, simple resources | Screens that combine many things, several client apps | Service to service inside your network |
| Who shapes the answer | Server | Client | Server |
| Data format | Usually JSON | JSON | Protobuf, a compact binary format |
| Shared caching | Easy | Needs work | Not built in |
| Browser support | Native | Native | Needs a proxy layer |
| Main risk | Many round trips | Expensive questions, N+1 | Harder to inspect by hand |

You can mix them: GraphQL at the front for the apps, gRPC between your services. More on REST in [API Design](/wiki/system-design/api-design).

**Skip GraphQL** when you have one client and simple screens, when most traffic is cacheable public content, or when you mostly move files.

---

## Deep dive (interview Q&A)

<toggle>
Does GraphQL make the backend faster?

No. It saves round trips and unused data for the client. The server does the same work or more. Without batching it can be much slower.
</toggle>

<toggle>
Does GraphQL need a graph database?

No. The "graph" is how the types point at each other. The data can live in SQL, in other services, or in files.
</toggle>

<toggle>
How would you page a long list?

With a cursor: return the items, a marker for the last one, and whether there is more. The client sends the marker back to continue. Page numbers get slow and skip items when new ones arrive. [API Design](/wiki/system-design/api-design) shows both.
</toggle>

<toggle>
Can a mutation be repeated safely?

Not by itself. A lost answer makes the client try again, and the user is created twice. Let the client send a unique key and store it with the result, see [Idempotency](/wiki/system-design/idempotency).
</toggle>

<toggle>
Should introspection be off in production?

Introspection lets anyone read your schema. Turning it off hides the menu, but it does not protect the data: guessing still works. Do it if the API is private, and never count on it as your only protection.
</toggle>

---

## Interview cheatsheet

- "The client picks the fields, the schema is the contract, resolvers fetch the data"
- N+1 is the first question. Answer: batch with a loader made per request
- Limit **cost**, not only the number of requests
- Check permissions at the data, not at the address
- 200 can still contain errors
- "I would use it for many clients with different screens, not for a simple public API"

Sources: [GraphQL: Security](https://graphql.org/learn/security/), [GraphQL: Serving over HTTP](https://graphql.org/learn/serving-over-http/)
