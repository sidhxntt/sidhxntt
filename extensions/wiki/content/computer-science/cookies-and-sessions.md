---
title: "Cookies and Sessions"
slug: "cookies-and-sessions"
section: "Networks & Security"
group: "The Web"
order: 3013
icon: "🍪"
cover: "https://images.unsplash.com/photo-1612380318869-7925b91da6ba"
coverPosition: "50%"
---

<callout icon="🍪" color="orange_bg">
<b>HTTP forgets you after every request. A cookie is a small note that the browser keeps and shows again on each visit, so that the server can recognise you.</b>

- The server sets it once, and the browser sends it back by itself
- Usually the note holds only a random number. The real data stays on the server: that is a <b>session</b>
- Three switches keep it safe: <code>HttpOnly</code>, <code>Secure</code> and <code>SameSite</code>
</callout>


<table-of-contents />

---

## In plain words

You hand in your coat at a theatre and get a ticket with the number 417. The ticket says nothing about you or the coat. But whoever shows 417 gets that coat.

- The ticket is the <b>cookie</b>.
- The row of hooks with coats is the <b>session store</b>.
- The number is the <b>session id</b>.

It follows at once what an attacker wants: not your name, not your password, just the ticket.

Where the comparison stops: you hand over a paper ticket consciously. A browser shows its cookies <b>automatically</b> with every request to that site, even when another website caused the request. That detail is the root of a whole class of attacks.

---

## How it works

![Flow diagram: Browser, Server](diagram:flow-066b6fcec444.svg)

### Worked example: a login from start to finish

```py
import http.server, http.client, secrets, threading
sessions = {}                                                       # sid -> what we know
class App(http.server.BaseHTTPRequestHandler):
    def who(self):
        for part in self.headers.get("Cookie", "").split("; "):
            if part.startswith("sid="): return sessions.get(part[4:])
    def reply(self, code, text, cookie=None):
        self.send_response(code); self.send_header("Content-Length", str(len(text)))
        if cookie: self.send_header("Set-Cookie", cookie)
        self.end_headers(); self.wfile.write(text.encode())
    def do_POST(self):
        if self.path == "/login":                                   # the password check is left out here
            sid = secrets.token_urlsafe(24); sessions[sid] = {"user": "Asha", "basket": ["tea"]}
            self.reply(200, "welcome", f"sid={sid}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600")
        else:
            sessions.pop(self.headers.get("Cookie", "")[4:], None); self.reply(200, "bye", "sid=; Max-Age=0; Path=/")
    def do_GET(self):
        me = self.who(); self.reply(200, f"{me['user']} has {me['basket']}") if me else self.reply(401, "please log in")
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), App); threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(method, path, cookie=None):
    c = http.client.HTTPConnection(*srv.server_address); c.request(method, path, headers={"Cookie": cookie} if cookie else {})
    r = c.getresponse(); print(f"{method:<4} {path:<8} -> {r.status} {r.read().decode()}"); return r.getheader("Set-Cookie")
call("GET", "/basket")
note = call("POST", "/login"); ticket = note.split(";")[0]
print("     cookie rules:", note.split("; ", 1)[1])
call("GET", "/basket", ticket); call("GET", "/basket", "sid=<a-guess>")
call("POST", "/logout", ticket); call("GET", "/basket", ticket)
```

Output:

```text
GET  /basket  -> 401 please log in
POST /login   -> 200 welcome
     cookie rules: HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600
GET  /basket  -> 200 Asha has ['tea']
GET  /basket  -> 401 please log in
POST /logout  -> 200 bye
GET  /basket  -> 401 please log in
```

Look at the last line. After logging out the old ticket is worthless, because the <b>server</b> has thrown the entry away. Deleting only the cookie in the browser would not be enough.

---

## The settings of a cookie

| Setting | Effect | Use it |
| --- | --- | --- |
| <code>HttpOnly</code> | JavaScript cannot read it | Always for login cookies. A script smuggled into the page cannot steal it |
| <code>Secure</code> | Sent only over HTTPS | Always |
| <code>SameSite=Strict</code> | Never sent when the request comes from another site | Very sensitive actions. Side effect: following a link from an email, you look logged out |
| <code>SameSite=Lax</code> | Sent when you follow a link to the site, not with forms or pictures from elsewhere | A good default |
| <code>SameSite=None</code> | Always sent, needs <code>Secure</code> | Only for things embedded in other sites |
| <code>Max-Age</code>, <code>Expires</code> | How long it lives. Without them it is gone when the browser session ends | Short for logins |
| <code>Domain</code> | Also share it with subdomains | Leave it out if you can. Then only this exact host gets it |
| <code>Path</code> | Only below this path | Order, not security |

If you leave <code>SameSite</code> out, some browsers treat the cookie as <code>Lax</code>. Do not rely on it, say what you want.

A name that begins with <code>__Host-</code> is a nice extra: the browser accepts such a cookie only if it is <code>Secure</code>, has no <code>Domain</code> and has <code>Path=/</code>.

A cookie can hold about 4 KB, and it travels with <b>every</b> request to that site, pictures included. So keep it small.

---

## Where to keep the session

![Three places for the same information](cs-session-places.svg)

| Place | Good | Bad |
| --- | --- | --- |
| Memory of one server | Simplest, quickest | Lost at every restart. With two servers, the second one does not know you |
| Shared store (Redis, database) | All servers know everyone, logging out works at once | One more lookup, one more thing that can fail |
| In the cookie itself, signed | No lookup at all | Cannot be taken back easily before it expires. Size limit |

Signed means: the content is readable, but a change is noticed. A <b>JWT</b> is the best-known form. Here is the principle:

```py
import base64, hashlib, hmac, json
key = b"<your-secret-key>"
def seal(data):
    body = base64.urlsafe_b64encode(json.dumps(data).encode()).decode()
    return body + "." + hmac.new(key, body.encode(), hashlib.sha256).hexdigest()[:20]
def open_(cookie):
    body, sig = cookie.split(".")
    good = hmac.new(key, body.encode(), hashlib.sha256).hexdigest()[:20]
    return json.loads(base64.urlsafe_b64decode(body)) if hmac.compare_digest(sig, good) else "forged, thrown away"
c = seal({"user": "asha", "admin": False})
print("anyone can read it:", base64.urlsafe_b64decode(c.split(".")[0]).decode())
fake = base64.urlsafe_b64encode(b'{"user": "asha", "admin": true}').decode() + "." + c.split(".")[1]
print("genuine:", open_(c)); print("changed:", open_(fake))
```

Output:

```text
anyone can read it: {"user": "asha", "admin": false}
genuine: {'user': 'asha', 'admin': False}
changed: forged, thrown away
```

---

## Other places in the browser

| | Cookie | localStorage | sessionStorage |
| --- | --- | --- | --- |
| Sent to the server by itself | Yes | No | No |
| Readable by JavaScript | Not with <code>HttpOnly</code> | Yes | Yes |
| Size | About 4 KB | Around 5 MB | Around 5 MB |
| Lives until | Its expiry date | Someone deletes it | The tab is closed |
| Good for | Login | Settings, dark mode | A half-filled form |

Do not put login tokens into localStorage if you can avoid it. Any script on the page can read them, including one that an attacker managed to insert: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them).

---

## First party and third party

A cookie of the site you are visiting is <b>first party</b>. If the page includes an advert or a button from elsewhere, that other company can set a cookie too: <b>third party</b>. When its advert is on a thousand sites, it recognises you on all of them. That is how tracking across the web works.

Safari and Firefox restrict such cookies strongly by default. In the EU, cookies that are not needed for the service itself require your consent, hence the banners. A login cookie needs none.

---

## Common mistakes

- <b>Guessable session ids</b>, such as a counter or the user id. Use at least 128 random bits from a secure source.
- <b>Keeping the same id after login.</b> Someone may have planted it earlier (<b>session fixation</b>). Make a new one at each login.
- <b>Logging out only in the browser.</b>
- <b>Putting private data unencrypted into a cookie.</b> Signed is not secret.
- <b>Sessions in the memory of one server</b> behind a load balancer. Users are logged out at random.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a cookie and a session?

A cookie is a note stored in the browser. A session is the information kept on the server. The cookie usually carries only the session's number.
</toggle>

<toggle>
Session in a store, or signed token?

Store: you can end it at once, but every request needs a lookup. Token: no lookup, works across services, but it is valid until it expires. Many systems combine a short-lived token with a session that can be ended.
</toggle>

<toggle>
What does HttpOnly protect against, and what not?

Scripts cannot read the cookie. They can still send requests from your page, and the cookie goes along. So it limits the damage of an injected script and does not remove it.
</toggle>

<toggle>
How does SameSite help against forged requests?

A foreign page can still make your browser send a request to the bank, but the cookie stays at home, so the bank sees a stranger.
</toggle>

<toggle>
Your site has three servers, and users keep getting logged out. Why?

The sessions are in the memory of single servers. Move them to a shared store, or use signed cookies.
</toggle>

---

## Interview cheatsheet

- Cookie = ticket, session = coat.
- HttpOnly, Secure, SameSite=Lax. Always all three.
- Random id, new one at login, delete on the server at logout.
- Shared store when there is more than one server.
- Signed is not the same as encrypted.

## Where this leads

- [API Authentication & Authorization](/wiki/system-design/api-authentication-authorization): sessions against tokens, OAuth, and who may do what
- [Load balancer](/wiki/system-design/load-balancer): sticky sessions, and why a shared store is usually better
- [Redis](/wiki/system-design/redis): the usual home for shared sessions

Sources: [MDN on cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies). The programs were run on one machine.
