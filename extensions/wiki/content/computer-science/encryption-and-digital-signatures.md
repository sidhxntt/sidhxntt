---
title: "Encryption and Digital Signatures"
slug: "encryption-and-digital-signatures"
section: "Networks & Security"
group: "Security Basics"
order: 3017
icon: "🗝️"
cover: "https://images.unsplash.com/photo-1594558140781-6c77f1cb1f3a"
coverPosition: "50%"
---

<callout icon="🗝️" color="purple_bg">
<b>Encryption makes data unreadable for everyone who does not have the key. A signature proves who wrote something and that nobody changed it.</b>

- <b>Symmetric:</b> one key locks and unlocks. Quick. The problem is getting the key to the other person
- <b>Public key:</b> a pair of keys. One you give to everybody, one you keep. Slow, but it solves that problem
- In practice the two always work together
</callout>


<table-of-contents />

---

## In plain words

<b>Symmetric:</b> a chest with a lock and two copies of the key, one for you and one for your friend. Very practical. But how did your friend get her copy? If you send it by post, someone may copy it on the way.

<b>Public key:</b> your friend sends you an <b>open padlock</b>, and keeps the key at home. You put the letter in a box and snap the padlock shut. Now not even you can open it. Only she can. She can hand out thousands of open padlocks, and it does no harm if strangers have them.

<b>Signature:</b> the other way round. She has a seal that only she owns. Everybody knows what the seal looks like, so everybody can check, but nobody can copy it.

Where the comparison stops: padlocks can be picked with patience. For modern encryption with a good key, trying all possibilities would take longer than the age of the universe. That is why attackers go for the people, the programs and the places where keys are stored, and leave the mathematics alone.

---

## A first cipher, and how to break it

Caesar moved every letter three places forward. There are only 25 possible keys, so just try them all:

```py
def shift(text, k): return "".join(chr((ord(c) - 97 + k) % 26 + 97) if c.isalpha() else c for c in text)
secret = shift("meet me at the harbour at nine", 3); print("secret:", secret)
common = {"the", "at", "me", "and", "is"}
best = max(range(26), key=lambda k: sum(w in common for w in shift(secret, -k).split()))
print("cracked with key", best, "->", shift(secret, -best))
print(f"possible keys: Caesar 25, AES-256 about {2**256:.0e}")
```

Output:

```text
secret: phhw ph dw wkh kduerxu dw qlqh
cracked with key 3 -> meet me at the harbour at nine
possible keys: Caesar 25, AES-256 about 1e+77
```

Two lessons remain valid today:

- The number of possible keys must be enormous.
- The method may be known to everybody. <b>Only the key is secret.</b> This is <b>Kerckhoffs's principle</b>. Methods that thousands of experts have tried to break in public are the ones you can trust.

---

## Symmetric encryption

One key for both directions. The standard is <b>AES</b>, with keys of 128 or 256 bits. <b>ChaCha20</b> is the usual alternative, good on phones without special hardware.

AES works on blocks of 16 bytes. How the blocks are chained together, the <b>mode</b>, matters as much as AES itself.

### The mode that gives the picture away

In the simplest mode, <b>ECB</b>, equal blocks give equal results. The content is hidden, and the <b>pattern</b> is not:

```py
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
import os
key = os.urandom(16)
picture = ["................", "....########....", "....########....", "................"]
data = "".join(picture).encode()
ecb = Cipher(algorithms.AES(key), modes.ECB()).encryptor().update(data)
ctr = Cipher(algorithms.AES(key), modes.CTR(os.urandom(16))).encryptor().update(data)
for name, out in (("ECB", ecb), ("CTR", ctr)):
    rows = [out[i:i + 16] for i in range(0, len(out), 16)]; names = {}
    print(name, "rows look like:", [names.setdefault(r, "ABCD"[len(names)]) for r in rows])
```

Output:

```text
ECB rows look like: ['A', 'B', 'B', 'A']
CTR rows look like: ['A', 'B', 'C', 'D']
```

With ECB an attacker sees that the first row equals the last, and the two in the middle are equal. With a proper mode everything looks different.

### What to use: authenticated encryption

<b>AES-GCM</b> or <b>ChaCha20-Poly1305</b>. They encrypt <b>and</b> attach a check value, so any change is noticed. Each message needs a fresh number, the <b>nonce</b>. It is not secret, but it must <b>never be used twice</b> with the same key.

```py
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag
import os
key = AESGCM.generate_key(bit_length=256); box = AESGCM(key)
nonce = os.urandom(12); locked = box.encrypt(nonce, b"pay Ben 100", b"order 17")
print("locked:", len(locked), "bytes for 11 bytes of text (16 are the check value)")
print("opened:", box.decrypt(nonce, locked, b"order 17").decode())
broken = bytes([locked[0] ^ 1]) + locked[1:]                     # flip a single bit
try: box.decrypt(nonce, broken, b"order 17")
except InvalidTag: print("one bit changed: refused")
```

Output:

```text
locked: 27 bytes for 11 bytes of text (16 are the check value)
opened: pay Ben 100
one bit changed: refused
```

The third value, <code>order 17</code>, is not encrypted, but it is protected against change too. It ties the message to its place.

---

## Public-key encryption

A pair of keys that belong together:

- The <b>public</b> key you give to everybody.
- The <b>private</b> key never leaves your machine.

What one locks, only the other opens. How can that work? It rests on calculations that are easy one way and hopeless the other way. Multiplying two large primes is quick. Finding them again from the product is not. Here is <b>RSA</b> with toy numbers:

```py
p, q = 61, 53; n = p * q; phi = (p - 1) * (q - 1)
e = 17; d = pow(e, -1, phi)
print(f"public: ({n}, {e})   private: {d}")
m = 65; c = pow(m, e, n)
print("message", m, "-> locked", c, "-> opened", pow(c, d, n))
f = next(x for x in range(2, n) if n % x == 0); print("an attacker splits", n, "into", f, "x", n // f, "and has the private key. Real n has 617 digits")
```

Output:

```text
public: (3233, 17)   private: 2753
message 65 -> locked 2790 -> opened 65
an attacker splits 3233 into 53 x 61 and has the private key. Real n has 617 digits
```

<b>Elliptic curves</b> (X25519, P-256) do the same job with far smaller keys: 256 bits are about as strong as 3,072 bits with RSA. New systems prefer them.

### Together: hybrid encryption

Public-key methods are slow and handle only small amounts. So:

![The slow lock protects the key, the quick lock protects the data](cs-hybrid-encryption.svg)

1. Make up a random symmetric key.
2. Encrypt the data with it, quickly.
3. Encrypt only this small key with the receiver's public key.
4. Send both.

TLS, encrypted messengers and encrypted email all follow this pattern: [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates).

```py
import os, time
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
priv = rsa.generate_private_key(65537, 2048); pub = priv.public_key()
oaep = padding.OAEP(padding.MGF1(hashes.SHA256()), hashes.SHA256(), None)
data = os.urandom(190 * 2000)
t = time.perf_counter(); parts = [pub.encrypt(data[i:i + 190], oaep) for i in range(0, len(data), 190)]; [priv.decrypt(x, oaep) for x in parts]; slow = time.perf_counter() - t
t = time.perf_counter(); k = AESGCM.generate_key(256); n = os.urandom(12); wrapped = pub.encrypt(k, oaep)
locked = AESGCM(k).encrypt(n, data, None); assert AESGCM(priv.decrypt(wrapped, oaep)).decrypt(n, locked, None) == data; quick = time.perf_counter() - t
print(f"{len(data) // 1000} KB only with RSA: {slow * 1000:.0f} ms | hybrid: {quick * 1000:.1f} ms")
```

Output:

```text
380 KB only with RSA: 1860 ms | hybrid: 1.3 ms
```

---

## Digital signatures

Here the roles are swapped. You sign with your <b>private</b> key, and everybody can check with your <b>public</b> one.

![Sign the fingerprint, check the fingerprint](cs-signature-flow.svg)

What is signed is not the document but its hash: [Cryptographic Hashing and Storing Passwords](/wiki/computer-science/cryptographic-hashing-and-storing-passwords).

```py
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.exceptions import InvalidSignature
asha = Ed25519PrivateKey.generate(); public = asha.public_key()
contract = b"Asha sells the bicycle for 3000"; sig = asha.sign(contract)
def check(text):
    try: public.verify(sig, text); return "valid"
    except InvalidSignature: return "NOT valid"
print("original:", check(contract), "| price changed:", check(b"Asha sells the bicycle for 30"), "| signature is", len(sig), "bytes")
```

Output:

```text
original: valid | price changed: NOT valid | signature is 64 bytes
```

A signature gives you three things: it comes from the owner of the key, it was not changed, and the owner cannot easily deny it later. It gives <b>no</b> secrecy. The text stays readable.

| You want | Use | Who has which key |
| --- | --- | --- |
| Nobody else can read it | Encryption | Lock with the receiver's public key, open with their private key |
| Proof of the sender for everybody | Signature | Sign with your private key, check with your public key |
| Proof between two partners only | HMAC | Both share one key |

You meet signatures in certificates, app stores, software updates, Git commits, JWT tokens and every blockchain transaction: [Keys, Addresses and Wallets](/wiki/computer-science/keys-addresses-and-wallets).

---

## Where data is encrypted

- <b>In transit:</b> on the way. TLS.
- <b>At rest:</b> on the disk. Helps if the disk is stolen, but not if someone breaks into the running system, which has to be able to read the data.
- <b>End to end:</b> only sender and receiver have keys. Even the company running the service cannot read it. Good messengers work like this.

---

## What about quantum computers?

A large quantum computer could solve exactly the calculations on which RSA and elliptic curves rest. None of that size exists yet. But traffic recorded today could be opened later. So the change has begun: in 2024 the American standards institute NIST published the first methods that should resist this (ML-KEM for keys, ML-DSA and SLH-DSA for signatures), and large browsers already use a mixture of old and new for TLS. AES with 256 bits is considered safe enough.

---

## Common mistakes

- <b>Inventing your own encryption.</b> Everyone can build a lock that they themselves cannot open. Use a well-known library.
- <b>ECB mode.</b>
- <b>Using a nonce twice</b> with AES-GCM. It can reveal the content and allow forgeries.
- <b>Keys in the source code</b> or next to the data they protect.
- <b>Taking Base64 for encryption.</b> It is only a way of writing. Anyone can read it.
- <b>Encrypting without checking for changes.</b> Choose an authenticated mode.

---

## Deep dive (interview Q&A)

<toggle>
Symmetric or public key: when do you use which?

Symmetric for the data itself, because it is quick. Public key for agreeing on a key with a stranger, and for signatures. Most systems combine them.
</toggle>

<toggle>
What is the difference between encryption and a signature?

Encryption hides content: lock with the receiver's public key. A signature proves origin: sign with your own private key.
</toggle>

<toggle>
Why may the method be known to everybody?

Because secrecy that depends on hiding the method is lost for ever once it leaks. A key can be replaced. And public methods have been tested by many people.
</toggle>

<toggle>
What does "authenticated encryption" add?

A check value that reveals any change. Without it an attacker can sometimes alter encrypted data in a useful way without being able to read it.
</toggle>

<toggle>
What happens if you lose the private key?

Everything encrypted for it is lost, and you can no longer sign. If it is stolen, you must declare the public key invalid and make a new pair.
</toggle>

---

## Interview cheatsheet

- AES-GCM or ChaCha20-Poly1305 for data. X25519 for agreeing on keys. Ed25519 for signatures.
- Public locks, private opens. Private signs, public checks.
- Hybrid: slow method for the key, quick method for the data.
- Never reuse a nonce, never use ECB, never invent your own.
- Hash ≠ encrypt ≠ encode ≠ sign.

## Where this leads

- [Security: Encryption, Secrets & Personal Data](/wiki/system-design/security-encryption-secrets-personal-data): where the keys live, how they are changed, and what must be encrypted
- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): signed tokens
- [Blockchain](/wiki/computer-science/blockchain): ownership proved by nothing but signatures

Sources: [Python cryptography library](https://cryptography.io/en/latest/), [NIST post-quantum standards](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards). All programs were run. The toy RSA is for understanding only.
