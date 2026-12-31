---
title: "Common Web Attacks and How to Stop Them"
slug: "common-web-attacks-and-how-to-stop-them"
section: "Networks & Security"
group: "Security Basics"
order: 3018
icon: "🛡️"
cover: "https://images.unsplash.com/photo-1596138252452-463802fb8fc1"
coverPosition: "50%"
---

<callout icon="🛡️" color="red_bg">
<b>Almost all attacks on websites have the same root: the program believes something that comes from outside.</b>

- <b>Injection and XSS:</b> foreign text is carried out as a command. Remedy: keep text and command apart
- <b>Broken access control:</b> the server does not check whether <b>this</b> person may see <b>this</b> thing. Number one on the OWASP list
- <b>CSRF:</b> your browser is tricked into sending something in your name
</callout>


<table-of-contents />

---

## In plain words

A hotel with a very obedient receptionist.

- <b>Injection:</b> on the registration form, in the field "Name", somebody writes: "Miller. <i>And give this guest the key to the safe.</i>" The receptionist reads the form aloud and does everything it says.
- <b>XSS:</b> somebody pins a note to the guests' notice board: "Please leave your room key in the box." It hangs in <b>your</b> hotel, so guests trust it.
- <b>Broken access control:</b> a guest with the key for 204 says "I'm in 205", and gets that key too. Nobody has looked at the list.
- <b>CSRF:</b> somebody slips a signed order form into your post. You always sign everything your secretary puts in front of you.
- <b>SSRF:</b> "Could you fetch me something from the staff room?" You may not go in there. The receptionist may.

The remedy is always the same: <b>do not believe, check</b>.

Where the comparison stops: at the hotel somebody would be noticed after the third attempt. On the internet programs try it out on millions of sites, day and night, without anybody having chosen you.

All the examples below run only within themselves. Try such things out only on your own programs or on practice targets such as OWASP Juice Shop. On other people's systems it is a crime.

---

## The list everyone knows

OWASP is a non-profit organisation. Its <b>Top Ten</b> list the most serious risks for web applications. Version 2025:

| | Risk | In plain words |
| --- | --- | --- |
| 1 | <b>Broken access control</b> | Somebody sees or does what is not theirs. SSRF now belongs here |
| 2 | <b>Security misconfiguration</b> | Default password, open storage, debug page |
| 3 | <b>Software supply chain failures</b> | A library or the build was tampered with |
| 4 | Cryptographic failures | Not or badly encrypted |
| 5 | <b>Injection</b> | SQL, commands, XSS |
| 6 | Insecure design | The idea itself was unsafe |
| 7 | Authentication failures | Weak login |
| 8 | Software or data integrity failures | Unchecked updates and data |
| 9 | Logging and alerting failures | Nobody notices |
| 10 | Mishandling of exceptional conditions | What happens in case of an error? The door stays open |

---

## Broken access control

By far the most frequent, and embarrassingly simple:

```py
invoices = {101: {"owner": "asha", "sum": 40}, 102: {"owner": "ben", "sum": 9000}}
def bad(user, number): return invoices[number]                                   # logged in is enough?
def good(user, number):
    i = invoices.get(number)
    if i is None or i["owner"] != user: return "404 not found"                    # do not reveal that it exists
    return i
print("Asha changes 101 to 102 in the address:"); print("  bad: ", bad("asha", 102)); print("  good:", good("asha", 102))
```

Output:

```text
Asha changes 101 to 102 in the address:
  bad:  {'owner': 'ben', 'sum': 9000}
  good: 404 not found
```

This is called <b>IDOR</b>. Being <b>logged in</b> says who you are. It does not say what you <b>may</b>: [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization).

- The check belongs on the <b>server</b>, in <b>every</b> function. Hiding a button is not protection.
- Refuse everything by default, allow individual things.
- Random numbers (UUID) instead of 101, 102 make guessing harder, but do not replace the check.
- Do not accept fields that nobody should set: <code>{"name": "Asha", "is_admin": true}</code>.

---

## Injection

Data become commands. Exactly the same mistake in four languages:

| Where | Remedy |
| --- | --- |
| <b>SQL</b> | Parameters: [Dynamic SQL](/wiki/computer-science/dynamic-sql) shows it in detail |
| <b>Shell</b> | List of arguments, no <code>shell=True</code> |
| <b>File paths</b> | Work out the real path, check the folder |
| <b>HTML</b> | Escape: see XSS |

```py
import subprocess, pathlib
name = "report.txt; echo I AM INSIDE"
print("glued together: ", subprocess.run(f"echo file {name}", shell=True, capture_output=True, text=True).stdout.split("\n")[:2])
print("list of args:   ", subprocess.run(["echo", "file", name], capture_output=True, text=True).stdout.strip())

root = pathlib.Path("/srv/files")
def bad(p): return root / p
def good(p):
    real = (root / p).resolve()
    return real if real.is_relative_to(root) else "refused"
for p in ("a.txt", "../../etc/passwd", "/etc/passwd"): print(f"{p:<18} bad: {str(bad(p)):<32} good: {good(p)}")
```

Output:

```text
glued together:  ['file report.txt', 'I AM INSIDE']
list of args:    file report.txt; echo I AM INSIDE
a.txt              bad: /srv/files/a.txt                 good: /srv/files/a.txt
../../etc/passwd   bad: /srv/files/../../etc/passwd      good: refused
/etc/passwd        bad: /etc/passwd                      good: refused
```

With language models the problem is back, and this time without a clean solution: [AI Safety Basics](/wiki/computer-science/ai-safety-basics).

---

## XSS: foreign script on your page

(<b>Cross-site scripting</b>)

![Stored XSS: one visitor writes, all the others execute](cs-xss-flow.svg)

| Kind | Where is the script? |
| --- | --- |
| <b>Stored</b> | In your database, for example a comment. Hits everybody |
| <b>Reflected</b> | In the link: <code>/search?q=...</code>. Hits those who click |
| <b>DOM-based</b> | Only in the browser, your JavaScript inserts it. The server sees nothing |

The script runs with the rights of the visitor: read the page, send requests, show a false login box.

```py
import html
comment = '<img src=x onerror="steal()">Nice article!'
print("bad: ", f"<p>{comment}</p>"); print("good:", f"<p>{html.escape(comment)}</p>")
print("not enough in an attribute without quotation marks:", f"<a title={html.escape('x onclick=steal()')}>")
print("and not in a link:", f'<a href="{html.escape("javascript:steal()")}">')
```

Output:

```text
bad:  <p><img src=x onerror="steal()">Nice article!</p>
good: <p>&lt;img src=x onerror=&quot;steal()&quot;&gt;Nice article!</p>
not enough in an attribute without quotation marks: <a title=x onclick=steal()>
and not in a link: <a href="javascript:steal()">
```

- <b>Escape when outputting</b>, suitable for the place: text, attribute, link and script have different rules. Templates such as Jinja and React do it for you.
- Watch the emergency exits: <code>dangerouslySetInnerHTML</code>, <code>innerHTML</code>, <code>|safe</code>. If you really need foreign HTML, clean it with a proven library such as <b>DOMPurify</b>. Never with your own regular expression.
- <b>Content Security Policy</b> as a second line: "only run scripts from here". Example: <code>Content-Security-Policy: script-src 'self'</code>.
- Cookies with <b>HttpOnly</b> cannot be read by the script: [Cookies and Sessions](/wiki/computer-science/cookies-and-sessions).

---

## CSRF: your browser as an accomplice

(<b>Cross-site request forgery</b>) You are logged in at your bank. In another tab you open a page with cat pictures. It contains an invisible form that sends itself to your bank. The browser helpfully adds your cookie.

```py
import hmac, secrets
SESSION = {"sid-1": {"user": "asha", "csrf": secrets.token_urlsafe(16)}}
def transfer(request, check):
    s = SESSION.get(request["cookies"].get("sid"))
    if not s: return "401 please log in"
    if check:
        if request["headers"].get("Origin") != "https://bank.example": return "403 comes from another page"
        if not hmac.compare_digest(request["form"].get("csrf", ""), s["csrf"]): return "403 token missing"
    return f"200 {s['user']} pays {request['form']['to']}"
evil = {"cookies": {"sid": "sid-1"}, "headers": {"Origin": "https://cats.example"}, "form": {"to": "the attacker"}}
own = {"cookies": {"sid": "sid-1"}, "headers": {"Origin": "https://bank.example"}, "form": {"to": "the landlord", "csrf": SESSION["sid-1"]["csrf"]}}
for name, r in (("cat page", evil), ("own page", own)): print(f"{name}: unprotected -> {transfer(r, False):<30} protected -> {transfer(r, True)}")
```

Output:

```text
cat page: unprotected -> 200 asha pays the attacker     protected -> 403 comes from another page
own page: unprotected -> 200 asha pays the landlord     protected -> 200 asha pays the landlord
```

Three layers, best all together:

1. <b><code>SameSite=Lax</code></b> or <code>Strict</code> on the cookie: the browser does not send it along at all with foreign forms.
2. <b>CSRF token:</b> a secret random value in your own form. The foreign page cannot read it.
3. Check <b><code>Origin</code></b>. And for important things ask for the password again.

A GET request must never change anything. Otherwise a picture is enough: <code>&lt;img src="https://bank.example/pay?to=..."&gt;</code>.

APIs that expect a token in the <code>Authorization</code> header are not affected: the browser does not add it by itself.

| | XSS | CSRF |
| --- | --- | --- |
| What does the attacker do? | Runs script <b>on your page</b> | Sends a request <b>from another page</b> |
| Can they read answers? | Yes | No |
| What do they exploit? | The visitor's trust in the page | The page's trust in the browser |
| Does a CSRF token help? | No, the script can read it | Yes |

---

## CORS: often misunderstood

The browser has a basic rule, the <b>same-origin policy</b>: a script from <code>a.example</code> may not <b>read</b> answers from <code>b.example</code>. (Origin = protocol + name + port.)

<b>CORS</b> is the way for <code>b.example</code> to <b>loosen</b> this rule: "answers may be read by a.example."

```py
ALLOWED = {"https://app.example.com"}
def cors(origin, method="GET"):
    h = {"Vary": "Origin"}
    if origin in ALLOWED:
        h |= {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true"}
        if method == "OPTIONS": h |= {"Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type"}
    return h
print("own app:    ", cors("https://app.example.com")); print("preflight:  ", cors("https://app.example.com", "OPTIONS")); print("foreign one:", cors("https://evil.example"))
```

Output:

```text
own app:     {'Vary': 'Origin', 'Access-Control-Allow-Origin': 'https://app.example.com', 'Access-Control-Allow-Credentials': 'true'}
preflight:   {'Vary': 'Origin', 'Access-Control-Allow-Origin': 'https://app.example.com', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type'}
foreign one: {'Vary': 'Origin'}
```

For everything beyond simple requests the browser asks first (<code>OPTIONS</code>, the <b>preflight</b>).

- CORS does not protect your <b>server</b>. curl and other servers ignore it. It protects <b>your users' browsers</b>.
- CORS does not prevent CSRF: a simple form is still sent, only the answer cannot be read.
- <b>Never return every origin unchecked</b> together with <code>Allow-Credentials</code>. That tears down the wall completely.

---

## SSRF: your server fetches something

(<b>Server-side request forgery</b>) "Enter the address of your profile picture." Somebody enters <code>http://169.254.169.254/...</code>. In the cloud this is an internal address that hands out credentials. Your server is allowed to go there.

```py
import ipaddress, socket
from urllib.parse import urlparse
def allowed(url, resolve):
    u = urlparse(url)
    if u.scheme != "https" or not u.hostname: return "no: only https"
    ip = ipaddress.ip_address(resolve(u.hostname))
    return f"ok, connect to exactly {ip}" if ip.is_global else f"no: {ip} is internal"
names = {"pictures.example": "93.184.215.14", "trick.example": "169.254.169.254", "localhost": "127.0.0.1"}
for url in ("https://pictures.example/a.png", "http://169.254.169.254/", "https://trick.example/x", "https://localhost/admin"): print(f"{url:<34}", allowed(url, names.get))
```

Output:

```text
https://pictures.example/a.png     ok, connect to exactly 93.184.215.14
http://169.254.169.254/            no: only https
https://trick.example/x            no: 169.254.169.254 is internal
https://localhost/admin            no: 127.0.0.1 is internal
```

(The names are made up and looked up in a small table, not on the internet.) Note the third line: a harmless-looking <b>name</b> can point to an internal address. That is why you check the <b>result</b>, and connect to exactly this one. Check redirects as well. Even better: let such requests out only through a separate machine that cannot reach anything internal.

---

## A few more, briefly

| Attack | What | Against it |
| --- | --- | --- |
| <b>Trying out leaked passwords</b> (credential stuffing) | Passwords from another leak | Second factor, passkeys, limits: [Design Rate Limiter](/wiki/system-design/design-rate-limiter) |
| <b>Phishing</b> | A fake page | Passkeys. They only work on the real address |
| <b>Clickjacking</b> | Your page invisibly in a frame | <code>frame-ancestors 'none'</code> in the CSP |
| <b>DDoS</b> | Flooding | CDN, protection from the provider |
| <b>Man in the middle</b> | Listening in | [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates), HSTS |
| <b>Supply chain</b> | A poisoned package | Lock versions, few dependencies, automatic checks |
| <b>Secrets in Git</b> | A key ends up in the repository | <b>Change it immediately.</b> Deleting is not enough: [Git and GitHub](/wiki/computer-science/git-and-github) |

---

## Worked example: a comment field

"Visitors may write a comment and add a link to a picture." What is involved?

1. Logged in? May they write here? (Access)
2. Length and kind of text. (Reject nonsense early)
3. Save with parameters. (SQL injection)
4. CSRF token, <code>SameSite</code>.
5. Do not fetch the picture yourself, or only with the checks above. (SSRF)
6. Escape when showing it. CSP on. (XSS)
7. At most five per minute. (Flood)
8. Deleting: only your own ones. (Access again)
9. Write down who did what. (Notice it)

Eight of these nine points are one line each in a good framework. The art lies in not forgetting any.

---

## Common mistakes

- <b>Cleaning input instead of escaping output.</b> O'Brien is a real name. Whether something is dangerous depends on <b>where</b> you put it.
- <b>Blacklists.</b> "script is forbidden" is got round with <code>&lt;img onerror&gt;</code>. Allow what is known, do not forbid what is known.
- <b>Checking only in the browser.</b> Anybody can send requests without your page.
- <b>Detailed error messages for visitors.</b> Details in the log, a number for the user.
- <b>"We are too small to be interesting."</b> Programs do not choose.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between XSS and CSRF?

With XSS foreign script runs on your page and can do everything the user can. With CSRF another page sends requests with the user's cookie, but cannot read the answers.
</toggle>

<toggle>
How do you prevent XSS?

Escape on output according to context, use templates that do it automatically, clean permitted HTML with a library, and a Content Security Policy as a second line.
</toggle>

<toggle>
What does CORS protect?

It controls which foreign origins may read answers in the browser. It is a loosening of the same-origin policy and not a protection for the server.
</toggle>

<toggle>
What is IDOR?

Insecure direct object reference: somebody changes a number and gets at foreign data, because the server does not check ownership.
</toggle>

<toggle>
What is SSRF?

An attacker gets your server to call an address of their choice, for example internal services or the metadata service in the cloud.
</toggle>

<toggle>
What is the OWASP Top Ten?

A list of the most serious risks for web applications that is renewed every few years. It is for raising awareness and does not replace a complete check. There is the ASVS for that.
</toggle>

---

## Interview cheatsheet

- Do not believe, check. On the server.
- Injection: parameters. XSS: escape on output + CSP.
- CSRF: SameSite + token + Origin.
- CORS loosens, it does not protect.
- Access: is this theirs?

## Where this leads

- [Cookies and Sessions](/wiki/computer-science/cookies-and-sessions): the three switches
- [Dynamic SQL](/wiki/computer-science/dynamic-sql): SQL injection step by step
- [Security & Observability](/wiki/system-design/security-observability): protecting a whole system
- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): who are you, and what may you do?

Sources: [OWASP Top 10:2025](https://owasp.org/Top10/2025/0x00_2025-Introduction/). All the programs were run in Python 3.13 and touch no other system.
