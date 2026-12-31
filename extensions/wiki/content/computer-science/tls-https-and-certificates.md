---
title: "TLS, HTTPS and Certificates"
slug: "tls-https-and-certificates"
section: "Networks & Security"
group: "The Web"
order: 3012
icon: "🔐"
cover: "https://images.unsplash.com/photo-1619207575238-5015827ffa49"
coverPosition: "50%"
---

<callout icon="🔒" color="purple_bg">
<b>TLS puts a sealed tunnel between two machines that have never met. HTTPS is simply HTTP spoken inside that tunnel.</b>

- Nobody on the way can <b>read</b> the content, and nobody can <b>change</b> it unnoticed
- A <b>certificate</b> proves that you are talking to the real owner of the name
- It costs one extra round trip at the start. After that you hardly notice it
</callout>


<table-of-contents />

---

## In plain words

You want to send a letter through a village where everyone reads everyone's post.

First you need a <b>secret code</b> that only you and the receiver know. But how do you agree on one, if everybody hears you talking? There is a clever trick for that, and it is explained below.

Second, you must be sure that the person at the other end really is your bank and not the nosy neighbour with a bank's letterhead. So the bank shows an <b>identity card</b>, issued by an office that you trust.

Those are the two halves of TLS: a secret, and an identity card.

Where the comparison stops: an identity card shows a face. A certificate only proves "this machine may speak for <code>mybank.com</code>". It does not say that the owners are honest. A swindler can get a perfectly valid certificate for <code>my-bank-login.com</code>.

---

## Three promises

| Promise | Without it |
| --- | --- |
| <b>Secrecy:</b> only the two ends can read it | Someone in the café reads your password |
| <b>Integrity:</b> changes are noticed | Someone inserts adverts or malware into the page |
| <b>Identity:</b> the server is who it claims to be | Someone pretends to be your bank |

Not hidden: that you are talking to this server, when, and how much. The IP address is visible, and usually the name of the website too, because the client says it in its first message (the field is called <b>SNI</b>).

You will still read "SSL" everywhere. SSL was the predecessor, and all its versions are broken and switched off. Current versions are <b>TLS 1.2 and 1.3</b>. "SSL certificate" is just an old habit of speech.

---

## Agreeing on a secret while everyone listens

This is <b>Diffie-Hellman</b>. The picture that helps most is mixing paint.

![Mixing is easy, un-mixing is not](cs-dh-paint.svg)

Both start with the same public colour. Each adds a private colour and sends the mixture. Each then adds their own private colour to the mixture received. Both end up with the same three-part mixture. The listener saw two mixtures and cannot take them apart.

With numbers, "mixing" is raising to a power and keeping only the remainder:

```py
p, g = 23, 5                              # public, everyone may know them
a, b = 6, 15                              # private, never sent
A, B = pow(g, a, p), pow(g, b, p)         # sent in the open
print("sent in the open:", A, "and", B)
print("both calculate:", pow(B, a, p), "and", pow(A, b, p))

p = 2**521 - 1; import secrets            # a much bigger prime, to show the principle
a, b = secrets.randbelow(p), secrets.randbelow(p)
print("same secret with real sizes:", pow(pow(5, b, p), a, p) == pow(pow(5, a, p), b, p))
```

Output:

```text
sent in the open: 8 and 19
both calculate: 2 and 2
same secret with real sizes: True
```

With 23 you can guess the secret in a moment. With real sizes nobody can. In practice TLS uses a variant on curves, which needs much smaller numbers for the same safety.

The private numbers are thrown away after the conversation. So if someone records your traffic today and steals the server's key next year, they still cannot read the recording. That property is called <b>forward secrecy</b>. Every full handshake in TLS 1.3 has it.

---

## The handshake in TLS 1.3

![Flow diagram: Browser, Server](diagram:flow-ba306bcc0fed.svg)

That is <b>one round trip</b> before the first request. TLS 1.2 needed two. Together with the TCP handshake, a new HTTPS connection costs two round trips before the question can even be asked.

After the handshake TLS switches to <b>symmetric</b> encryption, usually AES or ChaCha20, because it is hundreds of times quicker: [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures).

If you have visited recently, TLS 1.3 can even send the first request along with the hello (<b>0-RTT</b>). There is a catch: an attacker can record that first message and send it again. So it must only be used for requests that are harmless when repeated.

---

## Certificates and the chain of trust

A certificate is a small file that says: "This <b>public key</b> belongs to <code>mybank.com</code>, valid from this day to that day", with a signature underneath from a <b>certificate authority</b> (CA).

Why should you believe that signature? Because someone else has signed for the CA, and at the top there is a <b>root</b> that your computer or browser already knows. It came with a list of well over a hundred trusted roots.

![Each one vouches for the next](cs-cert-chain.svg)

### Worked example: be your own authority

We create a root, let it sign a certificate, and then run a real TLS connection with it. The second visitor asks for a different name, and the third does not know our root.

```bash
cd $(mktemp -d)
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout root.key -out root.crt -subj "/CN=My Own Root" -days 30 -addext "keyUsage=critical,keyCertSign" 2>/dev/null
openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout shop.key -out shop.csr -subj "/CN=shop.test" 2>/dev/null
printf "subjectAltName=DNS:shop.test" > names
openssl x509 -req -in shop.csr -CA root.crt -CAkey root.key -CAcreateserial -days 30 -extfile names -out shop.crt 2>/dev/null
openssl x509 -in shop.crt -noout -subject -issuer -ext subjectAltName
cat > tls.py <<'PY'
import socket, ssl, threading
srv = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); srv.load_cert_chain("shop.crt", "shop.key")
def visit(name, trust):
    a, b = socket.socketpair()
    def serve():
        try:
            with srv.wrap_socket(b, server_side=True) as t: t.sendall(b"welcome")
        except (ssl.SSLError, OSError): pass
    threading.Thread(target=serve, daemon=True).start()
    ctx = ssl.create_default_context(cafile="root.crt" if trust else None)
    try:
        with ctx.wrap_socket(a, server_hostname=name) as t: print(f"{name}: {t.version()}, {t.cipher()[0]}, server says {t.recv(99).decode()!r}")
    except ssl.SSLCertVerificationError as e: print(f"{name}: refused, {e.verify_message}")
visit("shop.test", True); visit("bank.test", True); visit("shop.test", False)
PY
python3 tls.py
```

Output:

```text
subject=CN = shop.test
issuer=CN = My Own Root
X509v3 Subject Alternative Name: 
    DNS:shop.test
shop.test: TLSv1.3, TLS_AES_256_GCM_SHA384, server says 'welcome'
bank.test: refused, Hostname mismatch, certificate is not valid for 'bank.test'.
shop.test: refused, unable to get local issuer certificate
```

The first visitor gets in. The second one finds a certificate for a different name. The third finds a signature by somebody unknown. All of that happens in the blink of an eye each time you open a page.

### Getting one

Organisations such as Let's Encrypt give out certificates free of charge and automatically. You prove control of the domain by placing a file on the website or a record in DNS.

Certificates are deliberately short-lived, because a stolen one is then useless sooner. Since March 2026 public certificates may be valid for at most 200 days. The limit falls to 100 days in March 2027 and to 47 days in March 2029. Renewing by hand is no longer sensible. Let it be done automatically, and set an alarm for the case that it fails.

---

## Two related ideas

- <b>TLS termination.</b> Often the encryption ends at a load balancer or proxy in front of your servers. That saves work, but the last stretch inside is then unprotected unless you encrypt again.
- <b>Mutual TLS (mTLS).</b> Normally only the server shows an identity card. With mTLS the client shows one too. Companies use it between their own services.

And one header worth knowing: <code>Strict-Transport-Security</code> (<b>HSTS</b>) tells the browser "for this site, never use plain HTTP again".

---

## Common mistakes

- <b>"The padlock means the site is safe."</b> It means the connection is private and the name is right. Nothing more.
- <b>Switching off certificate checks</b> (<code>verify=False</code>) to make an error go away. You keep the encryption and lose the identity, so you may be talking privately to a thief.
- <b>Letting a certificate expire.</b> It is one of the most common causes of large, embarrassing outages.
- <b>Forgetting the middle certificate</b> of the chain. It works in your browser, which has it stored, and fails for others.
- <b>Putting private keys into Git.</b>

---

## Deep dive (interview Q&A)

<toggle>
What does HTTPS protect, and what not?

It protects content, paths, headers and cookies from being read or changed on the way. It does not hide which server you talk to, and it does not protect data once it has arrived.
</toggle>

<toggle>
Why use two kinds of encryption?

The public-key part solves the problem of agreeing on a secret and proving identity with a stranger, but it is slow. The symmetric part is quick and does the bulk of the work.
</toggle>

<toggle>
How does the browser know that a certificate is genuine?

It checks the signatures up to a root it already trusts, the validity dates, that the name matches, and that the server really has the private key belonging to it.
</toggle>

<toggle>
What is forward secrecy?

Each connection gets a fresh secret that is thrown away. Stealing the server's key later does not open old recordings.
</toggle>

<toggle>
How many round trips does a new HTTPS connection need before the first request?

Two with TLS 1.3: one for TCP and one for TLS. Three with TLS 1.2. HTTP/3 combines the two steps into one.
</toggle>

---

## Interview cheatsheet

- Secrecy, integrity, identity.
- Diffie-Hellman for the secret, certificate for the identity, AES or ChaCha20 for the data.
- TLS 1.3: one round trip, forward secrecy built in.
- Chain: server, middle CA, root.
- Automate the renewal.

## Where this leads

- [Security: Encryption, Secrets & Personal Data](/wiki/system-design/security-encryption-secrets-personal-data): encryption, keys and personal data across a whole system
- [Load balancer](/wiki/system-design/load-balancer): where the tunnel should end
- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): tokens are only safe inside this tunnel
- [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures): the building blocks one by one

Sources: [RFC 8446 on TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446.html), [CA/Browser Forum requirements](https://cabforum.org/working-groups/server/baseline-requirements/requirements/), [Let's Encrypt FAQ](https://letsencrypt.org/docs/faq/). The certificates in the example were created and checked on one machine.
