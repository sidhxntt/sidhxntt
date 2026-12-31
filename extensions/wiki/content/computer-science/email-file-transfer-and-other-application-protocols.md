---
title: "Email, File Transfer and Other Application Protocols"
slug: "email-file-transfer-and-other-application-protocols"
section: "Networks & Security"
group: "The Web"
order: 3014
icon: "✉️"
cover: "https://images.unsplash.com/photo-1796580802395-38a624c7156a"
coverPosition: "50%"
---

<callout icon="✉️" color="purple_bg">
<b>An application protocol is an agreed conversation: who speaks first, which words are allowed, and what the answers mean.</b>

- <b>SMTP</b> pushes email from server to server. <b>IMAP</b> lets you read it. Two different jobs
- <b>SPF, DKIM and DMARC</b> prove that a mail really comes from you. Without them you land in spam
- <b>FTP</b> sends passwords openly. Use <b>SFTP</b>, which runs over <b>SSH</b>
</callout>


<table-of-contents />

---

## In plain words

You ring a pizzeria. Both of you know the sequence without ever having agreed on it:

"Pizzeria Roma, hello?" - "Hello, I'd like to order." - "Go ahead." - "One Margherita." - "Anything else?" - "No." - "Address?" - ...

If you began with your address, everybody would be confused. The telephone line works perfectly. What is missing is the <b>sequence</b>. This is exactly what an application protocol is. The telephone (TCP) only transports sounds.

And every business has its own conversation: at the bank it is different from the pizzeria. That is why there is one protocol for mail, one for files, one for web pages.

Where the comparison stops: a person at the pizzeria understands "well, actually, make that two". A protocol understands exactly the words in its list.

---

## Which programs belong here?

Those that <b>communicate</b>. A browser and a mail program: yes. A calculator: no. Strictly speaking it is not the program that belongs to the layer, but the <b>protocol</b> it speaks.

| Protocol | For | Port | Over |
| --- | --- | --- | --- |
| <b>HTTP(S)</b> | Web, APIs | 80, 443 | TCP, or QUIC on UDP |
| <b>DNS</b> | Names → addresses | 53 | UDP, or TCP for large answers |
| <b>SMTP</b> | Sending mail | 25, 587, 465 | TCP |
| <b>IMAP</b>, <b>POP3</b> | Reading mail | 993, 995 (encrypted) | TCP |
| <b>SSH</b>, <b>SFTP</b> | Remote work, files | 22 | TCP |
| <b>FTP</b> | Files (old) | 21, plus a second one | TCP |
| <b>DHCP</b> | "Give me an address" | 67, 68 | UDP |
| <b>NTP</b> | What time is it? | 123 | UDP |
| <b>WebSocket</b> | Both sides may speak at any time | 443 | Starts as HTTP |
| <b>MQTT</b> | Small devices and sensors | 8883 | TCP |

More on their own pages: [HTTP](/wiki/computer-science/http), [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book), [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates).

### Two ways to share out the roles

- <b>Client and server:</b> one waits, the other asks. A computer can be both: your laptop is a client when surfing, and a server when you test your own website.
- <b>Peer to peer:</b> everybody is both. BitTorrent, video calls between two people, blockchains.

---

## Email: a journey in four stages

![From Asha to Ben](cs-email-journey.svg)

1. Asha's program hands the mail to <b>her</b> server. (SMTP, port 587, with a password)
2. Her server asks DNS: "who accepts mail for b.example?" That is the <b>MX record</b>: [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book).
3. Server to server. (SMTP, port 25)
4. Ben's program fetches it from <b>his</b> server. (IMAP)

Nobody's computer needs to be on at the same time. And if Ben's server is down, Asha's tries again for days. Email is one of the oldest <b>queues</b> in the world.

### Listen in

A tiny mail server, and a client that speaks to it by hand:

```py
import socket, threading
def server(sock):
    c, _ = sock.accept(); f = c.makefile("rw", newline="\r\n"); say = lambda t: (f.write(t + "\n"), f.flush())
    say("220 mail.example ready"); body = False
    for line in f:
        line = line.rstrip()
        if body:
            if line == ".": body = False; say("250 accepted")
        elif line == "DATA": body = True; say("354 go on, end with a dot")
        elif line == "QUIT": say("221 bye"); break
        elif line.startswith("RCPT TO:<nobody"): say("550 no such person")
        else: say("250 ok")
s = socket.create_server(("127.0.0.1", 0)); threading.Thread(target=server, args=(s,), daemon=True).start()
c = socket.create_connection(s.getsockname()); f = c.makefile("rw", newline="\r\n")
print("server:", f.readline().strip())
for line in ("EHLO laptop", "MAIL FROM:<asha@a.example>", "RCPT TO:<nobody@b.example>", "RCPT TO:<ben@b.example>", "DATA", "From: The Queen <queen@palace.example>\r\nSubject: Hi\r\n\r\nLunch at 1?\r\n.", "QUIT"):
    f.write(line + "\n"); f.flush(); print("client:", line.replace("\r\n", " / ")); print("server:", f.readline().strip())
```

Output:

```text
server: 220 mail.example ready
client: EHLO laptop
server: 250 ok
client: MAIL FROM:<asha@a.example>
server: 250 ok
client: RCPT TO:<nobody@b.example>
server: 550 no such person
client: RCPT TO:<ben@b.example>
server: 250 ok
client: DATA
server: 354 go on, end with a dot
client: From: The Queen <queen@palace.example> / Subject: Hi /  / Lunch at 1? / .
server: 250 accepted
client: QUIT
server: 221 bye
```

(The server is a toy. Real ones do a great deal more.)

Look carefully: on the <b>envelope</b> it says "MAIL FROM: asha". In the <b>letter</b> it says "From: The Queen". Nobody has objected. That is the birth defect of email: you can write any sender you like.

### Proving that it is you

| | Question | How |
| --- | --- | --- |
| <b>SPF</b> | May this server send for this domain? | A list of permitted servers in DNS |
| <b>DKIM</b> | Was the mail changed on the way? | The server signs it. The public key is in DNS |
| <b>DMARC</b> | Does this fit the visible "From"? And if not? | Instruction in DNS: let through, spam, or reject |

```txt
example.com                    TXT  v=spf1 include:_spf.mailprovider.example -all
key1._domainkey.example.com    TXT  v=DKIM1; k=rsa; p=<public key>
_dmarc.example.com             TXT  v=DMARC1; p=reject; rua=mailto:reports@example.com
```

This is no longer a nice extra. Gmail demands all three from everybody who sends 5,000 or more messages a day to private Gmail addresses, and rejects mail that does not comply. So if you build a service that sends mail: use a provider, set up all three, send from your own subdomain (<code>mail.example.com</code>), and watch how many mails come back (<b>bounces</b>).

### Reading: IMAP or POP3?

| | <b>IMAP</b> | <b>POP3</b> |
| --- | --- | --- |
| Mails stay | On the server | Are fetched, and usually deleted there |
| Phone and laptop | Show the same | Each has something different |
| Folders, "read" | Synchronised | No |
| Good for | Practically everybody | Very little storage, archive on one computer |

Large providers use their own interfaces on top (Gmail API, Microsoft Graph).

---

## Files: FTP and its successors

FTP is from 1971 and uses <b>two</b> connections: one for commands, one for the data.

- <b>Active:</b> the server calls the client back. Today this fails at almost every firewall.
- <b>Passive:</b> the client opens both. Works.

The real problem: name, password and contents travel <b>openly</b>. Browsers no longer support FTP. Instead:

| | Is | |
| --- | --- | --- |
| <b>SFTP</b> | A part of <b>SSH</b> | Port 22. Has nothing to do with FTP in spite of its name |
| <b>FTPS</b> | FTP with TLS | Two connections, awkward |
| <b>rsync</b> over SSH | Only transfers what has changed | Backups |
| <b>Object storage</b> with signed links | HTTP | The modern way for applications: [S3: Object Storage](/wiki/computer-science/s3-object-storage) |

---

## SSH: a safe line to another computer

```bash
ssh asha@server.example.com                       # work there
ssh-keygen -t ed25519                             # create a pair of keys
ssh-copy-id asha@server.example.com               # leave the public one there
scp report.csv asha@server.example.com:/data/     # copy
ssh -L 5433:localhost:5432 asha@server.example.com   # tunnel: local port 5433 leads to the database there
```

(Not run here, there is no second computer.)

- <b>Key instead of password:</b> the private key stays with you, the public one lies on the server. Nobody can guess it.
- <b>The first contact:</b> "The authenticity of host ... can't be established". SSH remembers the server's fingerprint. If it is suddenly <b>different</b> later, take the warning seriously.
- <b>Tunnel:</b> reach something that is not open to the internet. Practical for databases.

Three things for every server: switch off login by password, do not log in as root, open port 22 only for known addresses.

---

## The silent helpers

### DHCP: "I'm new here"

You enter a café, connect to the Wi-Fi, and have an address. Four sentences:

1. <b>Discover:</b> "Is there anybody who gives out addresses?" (to everybody)
2. <b>Offer:</b> "You can have 192.168.1.23."
3. <b>Request:</b> "I'll take it."
4. <b>Ack:</b> "It's yours for 24 hours. The router is .1, DNS is .1."

It is only <b>lent</b> (<b>lease</b>). If your computer has an address beginning with 169.254, nobody answered.

### NTP: what time is it?

Computer clocks are inexact by seconds per day. NTP asks a server and works out how long the question was on its way: [Clocks and Time in Computers](/wiki/computer-science/clocks-and-time-in-computers).

### RPC: call a function on another computer

<code>price = shop.get_price(42)</code> looks like an ordinary call, but goes over the network. gRPC is the best-known version. The danger lies in the comfort: an ordinary call does not fail because a cable is broken. Comparison with REST and GraphQL: [Synchronous Communication](/wiki/system-design/synchronous-communication).

---

## How to read a protocol

Almost all of them are built from the same parts:

| Question | HTTP/1.1 | SMTP | Redis |
| --- | --- | --- | --- |
| Text or binary? | Text | Text | Text |
| Who speaks first? | Client | <b>Server</b> | Client |
| How do you know that a message is finished? | Length in the header, or empty line | A dot on its own line | Length in front |
| Does the server remember you? | No | Yes, within the connection | Yes, within the connection |
| How does it report errors? | 404, 500 | 550 | <code>-ERR</code> |

Number groups are also similar: 2xx good, 4xx and 5xx bad. (Watch out: with SMTP 4xx means "try again later" and 5xx "never". With HTTP it is rather the other way round.)

Text protocols can be read with bare eyes. Binary ones (HTTP/2, gRPC, Kafka) are smaller and faster, but need a tool such as Wireshark.

---

## Common mistakes

- <b>Sending mail from your own small server.</b> Its address has no reputation, almost everything ends up in spam.
- <b>Waiting for the mail server within a web request.</b> Put it into a queue: [Asynchronous Communications Through Messaging](/wiki/system-design/asynchronous-communications-through-messaging).
- <b>Believing the "From" line.</b>
- <b>Confusing SFTP and FTPS.</b>
- <b>Opening port 22 or a database port to the whole world.</b> It takes minutes until the first attempts at breaking in.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between SMTP and IMAP?

SMTP sends and forwards mail. IMAP reads and organises mail that lies on the server.
</toggle>

<toggle>
What do SPF, DKIM and DMARC do?

SPF lists the permitted servers, DKIM signs the content, DMARC says that at least one of them has to match the visible sender and what is to happen otherwise.
</toggle>

<toggle>
Why is DNS usually sent over UDP?

Question and answer fit into one packet each, so setting up a connection would only cost time. For large answers and zone transfers TCP is used.
</toggle>

<toggle>
What is the difference between SFTP and FTPS?

SFTP is a file protocol inside SSH with one connection. FTPS is classic FTP that is encrypted with TLS.
</toggle>

<toggle>
How does a computer get its IP address?

By DHCP: discover, offer, request, acknowledge. Together with the router, the DNS server and a period of validity.
</toggle>

<toggle>
What does it mean that HTTP is stateless?

Each request stands on its own. The server does not remember earlier ones unless something like a cookie is sent along.
</toggle>

---

## Interview cheatsheet

- SMTP pushes, IMAP reads, MX shows the way.
- SPF who, DKIM unchanged, DMARC what then.
- SFTP = SSH. FTP = never.
- DHCP: discover, offer, request, ack.
- Every protocol: who first, when finished, which errors?

## Where this leads

- [HTTP](/wiki/computer-science/http): the most important one, in detail
- [Design a Notification System](/wiki/system-design/design-a-notification-system): sending millions of messages
- [Synchronous Communication](/wiki/system-design/synchronous-communication): styles of APIs compared
- [Encryption and Digital Signatures](/wiki/computer-science/encryption-and-digital-signatures): signatures as with DKIM

Sources: [Gmail, guidelines for senders](https://support.google.com/mail/answer/81126), [Gmail, questions on enforcement](https://support.google.com/a/answer/14229414). The mail conversation was run in Python 3.13.
