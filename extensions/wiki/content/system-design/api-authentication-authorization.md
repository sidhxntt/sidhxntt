---
title: "API Authentication & Authorization"
slug: "api-authentication-authorization"
section: "Fundamentals"
group: "API"
order: 2006
icon: "📋"
cover: "https://images.unsplash.com/photo-1635322966219-b75ed372eb01"
coverPosition: "42.33%"
---

<callout icon="🔐" color="orange_bg">
**Authentication asks who you are. Authorisation asks what you may do.** Every request needs both answers.

- Three kinds of card: API key, session, signed token (JWT)
- Being logged in is not enough: check that this thing belongs to this person
- A gateway does the common checks once for all services
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Cookies and Sessions](/wiki/computer-science/cookies-and-sessions), [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates), [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures)

## In plain words

You arrive at a hotel.

- At the reception you show your passport. **Who are you?** That is *authentication*
- You get a card. It opens room 214 and the gym, not the office. **What may you do?** That is *authorisation*

The passport is checked once. The card is checked at every door. Losing the card is bad, but it stops working on Sunday. Nearly everything on this page is a variation of this card: who issues it, what is written on it, how long it lives, and how to block it.

---

## Part 1: who are you?

There are three common kinds of card.

![A name badge, a cloakroom ticket, and a sealed letter](sd-auth-three-cards.svg)

### 1) API key: a badge for a program

A long random text that says "I am the billing program of company X". It identifies a **program**, not a person.

```txt
GET /v1/charges
Authorization: Bearer <the key of this program>
```

**Good for** server to server, counting use, limits per customer. **Danger:** it often lives for years. So:

- Store only its hash, like a password. Show it once, at creation
- Give each key a name, a purpose and only the rights it needs
- Allow two keys at the same time, so customers can change them without an outage
- Never put it into a mobile app or web page. Anyone can read it there

### 2) Session: a cloakroom ticket

After login the **server** remembers "ticket 8831 is Asha, editor". The browser gets only the number, in a cookie. With each request the server looks the number up.

**Good for** websites. You can end it immediately: delete the entry, done. **The cost:** all servers must see the same list, so it lives in a shared store such as Redis.

```python
import secrets, time


class Sessions:
    def __init__(self, lifetime=1800, now=time.time):
        self.store, self.lifetime, self.now = {}, lifetime, now

    def login(self, user_id, roles):
        sid = secrets.token_urlsafe(32)              # impossible to guess
        self.store[sid] = {"user": user_id, "roles": roles, "seen": self.now()}
        return sid

    def check(self, sid):
        s = self.store.get(sid)
        if not s or self.now() - s["seen"] > self.lifetime:
            self.store.pop(sid, None)
            return None
        s["seen"] = self.now()                       # used again, so it lives on
        return s

    def logout(self, sid):
        self.store.pop(sid, None)


clock = [0]
sessions = Sessions(now=lambda: clock[0])
sid = sessions.login("asha", ["editor"])
print("after login:     ", sessions.check(sid)["user"])
clock[0] = 1700
print("after 28 minutes:", sessions.check(sid)["user"])
clock[0] = 1700 + 1801
print("after a break:   ", sessions.check(sid))
```

```txt
after login:      asha
after 28 minutes: asha
after a break:    None
```

**Cookie settings that belong to it:** `HttpOnly` (scripts on the page cannot read it), `Secure` (only over HTTPS), `SameSite` (not sent from other websites, which stops a trick called CSRF). And create a **new number at login**, so that a number planted before is worthless.

### 3) JWT: a sealed letter

A JSON Web Token carries the facts itself: "This is Asha, editor, valid until 10:15", with a **signature** that shows it was not changed. Any service can check it alone, without asking anybody.

```python
import base64, hashlib, hmac, json

SIGNING_WORD = b"demo"          # in real life: long, random, known only to the servers


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def unb64(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def sign(message):
    return b64(hmac.new(SIGNING_WORD, message.encode(), hashlib.sha256).digest())


def create(claims):
    message = b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode()) + "." + b64(json.dumps(claims).encode())
    return message + "." + sign(message)


def verify(token, now, audience):
    message, _, signature = token.rpartition(".")
    if not hmac.compare_digest(signature, sign(message)):
        return "refused: changed or fake"
    head, body = (json.loads(unb64(p)) for p in message.split("."))
    if head["alg"] != "HS256":
        return "refused: wrong algorithm"
    if body["aud"] != audience:
        return "refused: meant for another service"
    if now > body["exp"] + 30:                          # 30 seconds for clocks that differ
        return "refused: too old"
    return f"welcome {body['sub']}"


token = create({"iss": "login.example", "sub": "asha", "aud": "orders", "role": "editor", "exp": 1000})
print(verify(token, now=900, audience="orders"))
print(verify(token, now=2000, audience="orders"))
print(verify(token, now=900, audience="payments"))

head, body, signature = token.split(".")
forged = json.loads(unb64(body)) | {"role": "admin"}
print(verify(f"{head}.{b64(json.dumps(forged).encode())}.{signature}", now=900, audience="orders"))
```

```txt
welcome asha
refused: too old
refused: meant for another service
refused: changed or fake
```

This is written out so that you can see how it works. In real work, use a tested library.

<callout icon="👀" color="yellow_bg">
<b>Signed does not mean secret.</b> Everybody who holds the letter can read it. Never put a password or private data inside.
</callout>

**The weak spot: you cannot take a letter back.** Asha is fired at 10:01, and her letter is valid until 10:15. The usual answer is two cards:

![Flow diagram: App, Login service, Any service](diagram:flow-7e82c81fd112.svg)

The short one is checked everywhere without asking. The long one goes only to the login service, which can say no. If a refresh token is used **twice**, somebody has stolen it, so block the whole family.

For urgent cases keep a small list of blocked tokens, only until they expire.

### Which one?

| | API key | Session | JWT |
| --- | --- | --- | --- |
| Stands for | A program | A person in a browser | A person or service |
| Check needs a lookup | Usually | Yes | No |
| Block at once | Easy | Easy | Hard, so keep it short |
| Fits | Machine to machine | Classic websites | Many services, mobile apps |

Many products use two: a session for the website, tokens for the API.

---

## Part 2: what may you do?

### Roles (RBAC)

People get roles, and roles have rights. "Editors may write." Easy to understand and to check. It covers most needs.

### Attributes (ABAC)

Rules look at facts about the person, the thing and the situation: "A doctor may read a file **if** it is a patient of her ward **and** she is on duty." Very flexible, and harder to understand when something is refused.

```python
ROLES = {
    "viewer": {"read"},
    "editor": {"read", "write"},
    "admin": {"read", "write", "delete"},
}


def by_role(user, action):
    return any(action in ROLES[r] for r in user["roles"])


def allowed(user, action, doc, hour):
    if not by_role(user, action):
        return False, "role"
    if doc["company"] != user["company"]:                # the check people forget
        return False, "other company"
    if doc["secret"] and not 8 <= hour < 18:
        return False, "secret papers only in office hours"
    return True, "ok"


asha = {"name": "Asha", "roles": ["editor"], "company": "acme"}
plan = {"company": "acme", "secret": True}
print(allowed(asha, "write", plan, hour=10))
print(allowed(asha, "delete", plan, hour=10))
print(allowed(asha, "write", plan, hour=22))
print(allowed(asha, "read", {"company": "rival", "secret": False}, hour=10))
```

```txt
(True, 'ok')
(False, 'role')
(False, 'secret papers only in office hours')
(False, 'other company')
```

Look at the last line. **Number one on the OWASP list of API risks** is exactly this: a logged-in user changes `/invoices/501` to `/invoices/502` and sees somebody else's invoice. Being logged in is not enough. Every request must check that **this thing belongs to this person**.

### Relationships (ReBAC)

"You may see the file because it lies in a folder that was shared with your group." Rights follow connections. Used by shared drives and social networks.

### OAuth: letting another app in, a little

A printing service wants your holiday photos. Do not give it your password. With **OAuth 2.0** you tell the photo service: "This app may *read photos*, nothing else, until I change my mind."

![Flow diagram: You, Printing app, Photo service login, Photo API](diagram:flow-6f79d80c2390.svg)

- The limits are called **scopes**, such as `photos:read`. Ask for as few as possible
- The proof is called **PKCE**. It makes a stolen code useless
- OAuth is about **permission**. For "log in with Google" there is a layer on top, **OpenID Connect**, which also says who you are

| | Effort | Flexible | Use for |
| --- | --- | --- | --- |
| Roles | Small | Medium | Most products |
| Attributes | High | Very | Strict rules: health, banks |
| Relationships | High | Very | Shared folders, groups |
| OAuth scopes | Medium | Medium | Other companies' apps |

---

## Part 3: the API gateway

With thirty services, each would have to check cards, count requests and write logs. The **gateway** is the reception for all of them: one entrance, and the common work is done once.

![Flow diagram: Apps, Gateway check the card, limit, log, translate, User service, Order service, Payment service](diagram:flow-9e8f68c5bdc4.svg)

| Job | Example |
| --- | --- |
| Send to the right service | `/orders/456` goes to the order service |
| Check the token | Bad ones never reach the services |
| Limit | 100 requests a minute per customer |
| Translate | JSON from outside, gRPC inside |
| Rearrange | Join two answers, remove internal fields |
| Watch | One place for logs and timings |

**The gateway checks who you are. The service still checks whether this invoice is yours,** because only it knows. And services should not trust a request only because it comes from inside the network.

Keep business logic out of the gateway, or it becomes a monolith that every team has to wait for. And run more than one copy.

---

## Common mistakes

- Checking only that somebody is logged in
- Tokens in the address (`?token=...`). Addresses end up in logs and browser history
- Tokens that live for a year
- Accepting whatever algorithm the token names
- Storing passwords with a quick hash. Use a slow one made for it: Argon2id, scrypt or bcrypt
- Different error texts for "unknown user" and "wrong password". They tell an attacker which addresses exist

---

## Deep dive (interview Q&A)

<toggle>
Where should a web app keep its tokens?

In an `HttpOnly` cookie, which scripts cannot read. Tokens in the browser's local storage can be stolen by any harmful script that gets onto the page.
</toggle>

<toggle>
How do services prove who they are to each other?

With short-lived certificates on both sides (mutual TLS), or short-lived tokens from the platform. Do not write long-lived keys into configuration files.
</toggle>

<toggle>
Shared secret or key pair for signing JWTs?

With a **shared secret** every service that can check a token could also create one. With a **key pair** (RS256, ES256) only the login service can sign, and all others have the public key, which can only check. Choose the pair when more than one service checks.
</toggle>

<toggle>
How do you change the signing key without logging everyone out?

Publish the new public key next to the old one, each with an id. Sign new tokens with the new one, and accept both until the last old token has expired. Then remove the old key.
</toggle>

---

## Interview cheatsheet

- Authentication: who are you. Authorisation: what may you do
- Session: easy to block, needs a lookup. JWT: no lookup, hard to block
- Short access token, long refresh token that changes with each use
- Check the owner of every single thing, not only the login
- OAuth gives another app a small, limited permission
- Gateway for common checks, service for its own data

Sources: [RFC 8725: JWT best practices](https://www.rfc-editor.org/rfc/rfc8725.html), [OWASP API Security Top 10](https://api-security.owasp.org/editions/2023/en/0x11-t10/)
