---
title: "Security: Encryption, Secrets & Personal Data"
slug: "security-encryption-secrets-personal-data"
section: "Fundamentals"
group: "Non-functional requirements"
order: 2061
icon: "🔐"
cover: "https://images.unsplash.com/photo-1614850523011-8f49ffc73908"
coverPosition: "50%"
---

<callout icon="🏰" color="pink_bg">
**Build like a castle: every layer assumes that the one before it has already failed.**

- Being logged in does not mean being allowed to
- Encrypt on the way and on the disk, and keep the key somewhere else
- What you never collected, nobody can steal
</callout>

<table-of-contents />

---

## In plain words

An old castle did not rely on one strong wall. There was a moat, then a wall, then a gate with a guard, then a locked tower, and in the tower a chest with its own lock. Every builder thought: **the layer before mine will fail one day.** What then?

This is exactly the way to think about security. Not "our firewall is good", but: "suppose somebody is already inside. What can he do?"

Three questions run through the whole page:

- **Who are you?** (identity)
- **May you do that, with exactly this thing?** (permission)
- **And if somebody steals it anyway, can he do anything with it?** (encryption)

![Each layer assumes that the one before it has failed](sd-sec-layers.svg)

---

## Identity is not permission

| | Question | In a hotel |
| --- | --- | --- |
| **Authentication** | Who are you? | Showing your passport at reception |
| **Authorisation** | What may you do? | Your card opens room 312, and not 313 |

Most break-ins do not happen because somebody forged the passport. They happen because the card **opens every room**.

Here is the classic. You look at your invoice at `/invoices/123`. Out of curiosity you change the address to `/invoices/124`, and see the invoice of a stranger. The server checked *that* you are logged in. It did not check whether this invoice **is yours**. This kind of mistake is number 1 on the list of the most common security holes.

The best defence is to put the check **into the query itself**, so that nobody can forget it:

```sql
SELECT * FROM invoices WHERE id = :id AND account_id = :who_is_logged_in;
-- not yours? Then it is as if it did not exist
```

Three ways to define permissions:

- **By role:** accountants may see invoices (RBAC). Simple, and enough for most
- **By circumstances:** accountants, their own department, during working hours (ABAC)
- **By relationship:** you may see the file because you own the folder it lies in (ReBAC). As in Google Drive

How logging in, sessions and tokens work: [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization).

---

## Encryption: four places

| Where | Protects against | Does **not** protect against |
| --- | --- | --- |
| **On the way** (TLS) | Eavesdroppers in the café | Somebody who sits on the server |
| **On the disk** | A stolen disk, a backup left on the train | Somebody with the database password: for him it is decrypted automatically |
| **Single columns** | Curious colleagues with database access | Somebody who has taken over the program |
| **From end to end** | Even the operator of the service | A stolen, unlocked phone |

The third column is the important one. "Our database is encrypted" sounds good, but helps nothing if the password is in a public repository. How encryption itself works is on [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures).

### A key for the key

Where do you put the key to the chest? Next to the chest would be stupid. And if you change it, you do not want to repack a thousand chests.

![The data has its own key, and this key lies in a locked envelope next to it](sd-sec-envelope.svg)

1. Each customer gets his own **data key**. It encrypts his data
2. A **master key** encrypts the data key. This is the envelope
3. The envelope lies next to the data. The master key never leaves its safe (a service such as AWS KMS)

Three nice consequences:

- **Changing the master key:** repack a few small envelopes instead of terabytes
- **Deleting a customer:** throw away his data key. All his data has become unreadable, even in old backups
- **Every opening** goes through the safe and is written down there

Let's build it on a small scale:

```python
from cryptography.fernet import Fernet, InvalidToken

master = Fernet(Fernet.generate_key())                        # in reality in a KMS, never here in the program
envelopes, store = {}, {}


def save(customer, name, text):
    if customer not in envelopes:
        envelopes[customer] = master.encrypt(Fernet.generate_key())       # own key, put into an envelope
    data_key = Fernet(master.decrypt(envelopes[customer]))
    store[customer, name] = data_key.encrypt(text.encode())


def load(customer, name):
    return Fernet(master.decrypt(envelopes[customer])).decrypt(store[customer, name]).decode()


save("asha", "note", "my allergy: peanuts")
save("ravi", "note", "tea at four")
print("on the disk:", len(store["asha", "note"]), "unreadable characters, contains 'peanuts':", b"peanuts" in store["asha", "note"])
print("readable:", load("asha", "note"))

new_master = Fernet(Fernet.generate_key())                    # change the master key
envelopes = {c: new_master.encrypt(master.decrypt(e)) for c, e in envelopes.items()}
master = new_master
print("after the change:", load("asha", "note"), "| data repacked: 0, envelopes:", len(envelopes))

envelopes["asha"] = master.encrypt(Fernet.generate_key())     # her old key is gone for good
try:
    load("asha", "note")
except InvalidToken:
    print("asha deleted, unreadable. ravi:", load("ravi", "note"))
```

```txt
on the disk: 120 unreadable characters, contains 'peanuts': False
readable: my allergy: peanuts
after the change: my allergy: peanuts | data repacked: 0, envelopes: 2
asha deleted, unreadable. ravi: tea at four
```

### Passwords are a special case

Passwords are **not encrypted at all**. Whatever can be encrypted can be decrypted. Instead they are put through a meat grinder that only turns one way, and a deliberately slow one: Argon2id, scrypt or bcrypt. In detail on [Cryptographic Hashing and Storing Passwords](/wiki/computer-science/cryptographic-hashing-and-storing-passwords).

---

## Secrets of the program itself

A program needs passwords too: for the database, for the payment provider. Rules from painful experience:

1. **Never into the code, never into Git.** Not even "just briefly". The history remembers everything
2. Into a **safe for secrets** from which the program fetches them at the start
3. Even better: **no password at all.** The cloud confirms "this is the prices service" and issues a pass that expires after an hour
4. **Change without interruption:** for a while both the old and the new are valid, then the old one is removed
5. **Leaked?** First block it, *then* clean up. Robots find passwords on GitHub within minutes. Deleting the line helps nothing

---

## Data about people

The safest data is that which you do not have. So in this order:

1. **Collect less.** Do we really need the date of birth, or only "over 18"?
2. **Keep it shorter.** Expiry for everything
3. **Let fewer people see it**
4. **Encrypt it**
5. **Write down who has looked**
6. **Be able to delete it**, and everywhere: cache, search index, data warehouse, backups

| Trick | What it does | Is there a way back? |
| --- | --- | --- |
| **Masking** | Only shows the last four digits | Not in this view |
| **Token** | Replaces the value by a random number, the original is in a safe | Yes, through the safe |
| **Pseudonym** | "Customer 8f3a" instead of the name | Yes, so it remains personal data |
| **Anonymous** | Nobody can ever trace it back | No. And that is terribly difficult |

Why difficult? Postcode, date of birth and gender together are often enough to find one single person, even without a name.

**With card data** the best solution is not to touch it at all. The payment provider shows its own input field, and you receive only a token.

---

## The ten most common holes

The OWASP organisation regularly collects what really goes wrong out there. The list of 2025, with one sentence each:

| | Hole | What helps |
| --- | --- | --- |
| 1 | Permissions not checked | Check on the server for each thing, forbidden by default |
| 2 | Wrong settings | Safe basic settings, written down as code |
| 3 | Foreign building blocks tampered with | Fixed versions, check them, few of them |
| 4 | Encryption missing or home-made | TLS everywhere, proven libraries |
| 5 | Commands smuggled in | Never glue input into SQL, use placeholders |
| 6 | Insecure by design | Think about attackers before building |
| 7 | Weak login | Second factor, limit attempts |
| 8 | Changed code or data goes unnoticed | Check signatures |
| 9 | Nobody notices the break-in | Log, and an alarm that somebody reads |
| 10 | Errors handled badly | When in doubt closed, no details to the outside |

The same people also offer: a **checklist** for thorough testing (ASVS), a **scanner** that searches your site for holes (ZAP), and a deliberately broken **shop for practising** (Juice Shop).

---

## Thinking like a burglar, in two minutes

Take your finished drawing. Go along **each arrow** and ask: *who can send something here, and what if he lies?* A memory aid is STRIDE:

- **S**poofing: he pretends to be somebody else
- **T**ampering: he changes something on the way
- **R**epudiation: he claims "that wasn't me"
- **I**nformation disclosure: he sees what he should not
- **D**enial of service: he overloads us
- **E**levation of privilege: he makes himself an administrator

You do not need an answer to everything. But name the two worst ones and say what you do about them. That is more than most do in an interview.

---

## Common mistakes

- **"It is only internal."** Whoever is inside once may do anything
- **Checking only in the browser.** Everybody can bypass that
- **Error messages with details:** "Password wrong for ravi@..." reveals that Ravi has an account
- **Building encryption oneself**
- **One account for all**, so nobody knows who it was

---

## Deep dive (interview Q&A)

<toggle>
How do services know that they can trust each other?

Both show a certificate, not only the server (*mTLS*). So it is certain **which service** is calling. In addition the signed identity of the **user** is passed on, so that the invoice service checks for itself: may Asha see this? Otherwise a hole in one small service is enough to get at everything.
</toggle>

<toggle>
What is SSRF?

The user gives you an address, and **your server** opens it: a preview of a link, a webhook. Now he enters an address that can only be reached from inside your network. Your server obediently fetches secrets for him.

What helps: resolve the name first and check that it is a public address, use exactly this address, do not blindly follow redirects, and let it run in a separate network without access to anything else.
</toggle>

<toggle>
How do you search in an encrypted column?

Place a fingerprint of the value beside it, calculated with a secret key (HMAC). When searching, calculate the fingerprint of the search term and compare. This only works for exact matches. And one can see which rows are equal.
</toggle>

<toggle>
What belongs in a log of accesses?

Who, what, which thing, when, from where, allowed or refused. Only appending, under a different account so that a burglar cannot erase his traces. And **not** the contents themselves.
</toggle>

<toggle>
Somebody asks for his data to be deleted. It is also in 90 backups.

You do not change backups. Two ways: throw away his data key (see above), or say honestly that backups are deleted after 90 days, and keep a list of those to be deleted, which is applied again after each restore. The second is only allowed within limits, let a lawyer check it.
</toggle>

---

## Interview cheatsheet

- "Outside TLS, inside mTLS, on the disk encrypted, permission per thing, a log of accesses"
- Logging in is not permission
- Envelope: data key per customer, master key in a safe
- Do not collect it, then nobody can steal it
- Go along each arrow: what if he lies?
- Caching and security: [Security & Observability](/wiki/system-design/security-observability)

Source: [OWASP Top 10:2025](https://top10.owasp.org/2025/)
