---
title: "Cryptographic Hashing and Storing Passwords"
slug: "cryptographic-hashing-and-storing-passwords"
section: "Networks & Security"
group: "Security Basics"
order: 3016
icon: "🧂"
cover: "https://images.unsplash.com/photo-1784751657147-d5a24d71e4c0"
coverPosition: "50%"
---

<callout icon="🧂" color="orange_bg">
<b>A cryptographic hash is a fingerprint of data. It is easy to make and impossible to turn back.</b>

- Change one letter, and the whole fingerprint changes
- Passwords are stored as fingerprints, never as text. For that you need a <b>slow</b> hash with a <b>salt</b>: Argon2id, scrypt or bcrypt
- Plain SHA-256 is excellent for files and <b>wrong</b> for passwords, because it is too quick
</callout>


<table-of-contents />

---

## In plain words

A mincer turns a steak into mince. The same steak always gives the same mince. Nobody turns mince back into a steak. And if two bowls of mince are identical, they came from the same steak.

So a shop could check "is this the same steak as yesterday?" without keeping the steak. It keeps only a spoonful of mince.

A website does this with your password. It does not need to know it. It only needs to know whether what you type today gives the same mince as on the day you signed up.

Where the comparison stops: a thief cannot un-mince either. But he can buy every kind of steak in the world, mince them all, and compare. That is exactly how stolen passwords are cracked, and the rest of this page is mostly about making it hopeless.

---

## Three things that have the word "hash" in common

| | Goal | Speed | Examples |
| --- | --- | --- | --- |
| Hash for a table | Spread keys evenly: [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions) | As quick as possible | MurmurHash, SipHash |
| Cryptographic hash | Nobody can cheat | Quick | SHA-256, SHA-3, BLAKE3 |
| Password hash | Nobody can guess in bulk | <b>Slow on purpose</b> | Argon2id, scrypt, bcrypt |

Using the wrong one is the classic mistake.

---

## What a cryptographic hash promises

- <b>Same input, same output</b>, always 256 bits for SHA-256, whether the input is a word or a film.
- <b>No way back:</b> from the hash you cannot find the input.
- <b>No twin:</b> given one input, you cannot find a second with the same hash.
- <b>No pair at all:</b> nobody can find any two inputs with the same hash (a <b>collision</b>).
- <b>Avalanche:</b> a tiny change turns over about half of the bits.

```py
import hashlib
def h(text): return hashlib.sha256(text.encode()).hexdigest()
a, b = h("Transfer 100 to Ben"), h("Transfer 900 to Ben")
print(a); print(b)
print("bits that differ:", bin(int(a, 16) ^ int(b, 16)).count("1"), "of 256")
print("a whole book, same length:", len(h("word " * 100_000)), "characters")
```

Output:

```text
d534d901bb47773dbf46cefc123f58792c05848436d350a4072914402f3a6cb9
d858ace18001b884035e16eea98822baa99f9cb14345ed5b3e0ecb6611630f79
bits that differ: 137 of 256
a whole book, same length: 64 characters
```

![One digit changed, everything changed](cs-hash-avalanche.svg)

Collisions must exist, because there are more possible files than fingerprints. The point is that nobody can find one. For <b>MD5</b> and <b>SHA-1</b> people can. Both are fine for noticing accidental damage and useless against an attacker.

### What it is used for

- <b>Downloads:</b> the website shows the hash, and you check that the file arrived unchanged.
- <b>Git:</b> every commit is named after the hash of its content: [Git and GitHub](/wiki/computer-science/git-and-github).
- <b>Finding duplicates:</b> compare fingerprints, not gigabytes.
- <b>Blockchains:</b> each block contains the hash of the one before: [Blockchain](/wiki/computer-science/blockchain).
- <b>Signatures:</b> you sign the fingerprint, not the whole document: [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures).

---

## Hash with a key: HMAC

A hash alone proves only that nothing changed <b>by accident</b>. An attacker who changes the message simply calculates a new hash.

Mix in a secret key and that no longer works. This is an <b>HMAC</b>. Only someone who has the key can make or check it.

```py
import hashlib, hmac
key = b"<shared-key>"
def seal(msg): return hmac.new(key, msg, hashlib.sha256).hexdigest()
msg = b"order=17&amount=120"; tag = seal(msg)
print("genuine:", hmac.compare_digest(seal(msg), tag))
print("changed:", hmac.compare_digest(seal(b"order=17&amount=1"), tag))
```

Output:

```text
genuine: True
changed: False
```

Compare with <code>compare_digest</code>, not with <code>==</code>. The ordinary comparison stops at the first different letter, and from the tiny time differences an attacker can learn how much was already right.

---

## Storing passwords: five attempts

### Attempt 1: as text

One stolen backup, and every account is open. And since people reuse passwords, their email accounts too.

### Attempt 2: SHA-256

Better, but let us play the attacker. We have stolen the hashes and own a list of popular passwords:

```py
import hashlib, time
users = {"asha": "<popular-1>", "ben": "<long-and-rare>", "chen": "<popular-1>", "dev": "<popular-2>"}      # placeholders
stolen = {u: hashlib.sha256(p.encode()).hexdigest() for u, p in users.items()}
print("asha and chen have the same password:", stolen["asha"] == stolen["chen"])
popular = [f"<popular-{i}>" for i in range(5)] + [f"word{i}" for i in range(500_000)]
t = time.perf_counter(); table = {hashlib.sha256(p.encode()).hexdigest(): p for p in popular}; sec = time.perf_counter() - t
print("cracked:", {u: table[x] for u, x in stolen.items() if x in table})
print(f"about {len(popular) / sec / 1e6:.1f} million guesses per second on one ordinary core")
```

Output:

```text
asha and chen have the same password: True
cracked: {'asha': '<popular-1>', 'chen': '<popular-1>', 'dev': '<popular-2>'}
about 1.4 million guesses per second on one ordinary core
```

That was slow Python on one core. A single graphics card manages <b>billions</b> per second. And one table cracks all users at once.

### Attempt 3: add salt

A <b>salt</b> is a random value, different for every user, stored openly next to the hash. The password is hashed together with it.

- Two users with the same password now have different hashes.
- A table made in advance is worthless. The attacker has to start again for each user.

![The salt is not secret. It only makes every user a separate job](cs-salted-hash.svg)

It does not help a weak password of <b>one</b> particular user: the attacker still makes billions of guesses per second.

### Attempt 4: make it slow

So take a function that needs a tenth of a second and a lot of memory. A login is not noticeably slower. For the attacker, billions per second become a handful.

```py
import hashlib, os, time
def slow(password, salt, n): return hashlib.scrypt(password.encode(), salt=salt, n=n, r=8, p=1, maxmem=2**28)
salt = os.urandom(16)
for power in (14, 15, 16, 17):
    t = time.perf_counter(); slow("<your-password>", salt, 2**power); ms = (time.perf_counter() - t) * 1000
    print(f"n=2^{power}: {ms:5.0f} ms and {128 * 8 * 2**power // 2**20:>3} MB per guess")
```

Output:

```text
n=2^14:    32 ms and  16 MB per guess
n=2^15:    65 ms and  32 MB per guess
n=2^16:   132 ms and  64 MB per guess
n=2^17:   268 ms and 128 MB per guess
```

Memory matters because graphics cards have thousands of cores and little memory for each. A guess that needs 128 MB cannot be run ten thousand times side by side.

| Function | Settings recommended by OWASP | Note |
| --- | --- | --- |
| <b>Argon2id</b> | At least 19 MB, 2 passes, 1 lane | First choice for new systems |
| scrypt | n = 2^17, r = 8, p = 1 | If Argon2id is not available |
| bcrypt | Cost 10 or more | Old and solid. Reads at most 72 bytes of the password |
| PBKDF2 with SHA-256 | 600,000 rounds | Where official standards demand it |

### Attempt 5: use a library

In real life you do not build any of this. A good library makes the salt, picks the settings, and puts everything into one string that you store. This is what a sign-up and a login look like, here with the function built into Python:

```py
import base64, hashlib, hmac, os
N = 2**15
def make(password):
    salt = os.urandom(16); h = hashlib.scrypt(password.encode(), salt=salt, n=N, r=8, p=1, maxmem=2**27)
    return f"scrypt${N}$8$1${base64.b64encode(salt).decode()}${base64.b64encode(h).decode()}"
def check(password, stored):
    _, n, r, p, salt, h = stored.split("$")
    again = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), maxmem=2**27)
    return hmac.compare_digest(again, base64.b64decode(h))
row = make("<your-password>")
print("same password twice, same row?", row == make("<your-password>"))
print("starts with:", row[:14]); print("right:", check("<your-password>", row), "| wrong:", check("<wrong-password>", row))
```

Output:

```text
same password twice, same row? False
starts with: scrypt$32768$8
right: True | wrong: False
```

The settings are part of the stored string. So you can raise them in a few years: when a user logs in, you have the password in your hands for a moment and can store it again with the new settings.

### And pepper?

A <b>pepper</b> is one secret for all users, kept <b>outside</b> the database, for example in a key vault. If only the database is stolen, the hashes cannot be attacked at all. It is an extra, not a replacement for the salt.

---

## Beyond the storage

- <b>Length beats strange characters.</b> Four random words are better than one short word with a symbol at the end.
- Check new passwords against lists of leaked ones.
- Limit the attempts per account and address.
- Say "name or password is wrong", not which of the two.
- Never send a password by email. A site that can send you your old password has stored it readably.
- Offer a second factor or passkeys. A passkey has no password that could be stolen.

---

## Common mistakes

- <b>"We encrypt the passwords."</b> Encryption can be undone by anyone who gets the key. Passwords must not be recoverable at all.
- <b>One salt for everybody.</b> Then it is not a salt.
- <b>Inventing your own mixture</b> of MD5, SHA and a secret.
- <b>Using MD5 or SHA-1</b> where someone might want to cheat.
- <b>Writing passwords to the log</b> on a failed login.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between hashing and encryption?

Encryption can be undone with the key. Hashing cannot be undone at all. Use encryption for things you need to read again, and hashing for things you only need to compare.
</toggle>

<toggle>
Why is SHA-256 unsuitable for passwords?

It is very quick, so stolen hashes can be tried against billions of guesses per second. Password hashes are slow and need much memory.
</toggle>

<toggle>
What does a salt do, and must it be secret?

It makes every user's hash different, so that tables made in advance and shared work do not help the attacker. It is stored openly.
</toggle>

<toggle>
What is an HMAC for?

It proves that a message comes from someone who knows the key and was not changed. Webhooks and signed cookies use it.
</toggle>

<toggle>
How do you move old MD5 hashes to a modern function?

Put the old hash through the new function at once, so nothing weak remains. At the next login, when you have the real password, store a clean new hash.
</toggle>

---

## Interview cheatsheet

- One way, fixed length, avalanche, no collisions.
- Files: SHA-256. Messages: HMAC. Passwords: Argon2id, scrypt, bcrypt.
- Salt: random, one per user, not secret. Pepper: one, secret, elsewhere.
- Slow is a feature.
- MD5 and SHA-1 are broken against attackers.

## Where this leads

- [Security: Encryption, Secrets & Personal Data](/wiki/system-design/security-encryption-secrets-personal-data): protecting personal data in a complete system
- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): what happens after the password was right
- [Consistent Hashing](/wiki/system-design/consistent-hashing): a quite different use of hashing, for spreading data over machines

Sources: [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Python hashlib](https://docs.python.org/3/library/hashlib.html). The timings are from one machine and will differ on yours.
