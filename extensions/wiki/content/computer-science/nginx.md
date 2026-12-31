---
title: "Nginx"
slug: "nginx"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6025
icon: "🚥"
cover: "https://images.unsplash.com/photo-1786919095165-ccae4671c820"
coverPosition: "50%"
---

<callout icon="🚥" color="green_bg">
<b>Nginx is the receptionist in front of your program. It hands out files itself, passes questions on, distributes the load, and keeps rude visitors away.</b>

- <b>Files</b>: quick, by itself. <b>Everything else</b>: pass it on (<code>proxy_pass</code>)
- Which <code>location</code> counts is <b>not</b> decided by the order, but by how exactly it matches
- Always first <code>nginx -t</code>, then <code>reload</code>. That way nobody notices the change
</callout>


<table-of-contents />

---

## In plain words

A <b>hotel reception</b>.

- "Do you have a town map?" She hands it over the counter. This is a <b>file</b> (picture, CSS, HTML). Nobody else needs to be asked.
- "I would like to change my booking." She passes it on to the right office and brings the answer back. The guest never sees the office. This is a <b>reverse proxy</b>.
- There are three clerks in the office. She gives the matters to them in turn: <b>load balancing</b>.
- If somebody asks the same question for the hundredth time, she knows the answer by heart: <b>cache</b>.
- If somebody rings the bell twenty times a second: "one after the other, please." <b>Rate limiting</b>.

Where the comparison stops: a receptionist deals with one guest at a time. Nginx looks after thousands at once with a few processes, because it never stands around <b>waiting</b>: [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops).

What a reverse proxy is in general: [Proxies, NAT and Firewalls](/wiki/computer-science/proxies-nat-and-firewalls). How load is distributed in large systems: [Load balancer](/wiki/system-design/load-balancer). Here it is about the tool.

---

## The configuration

One file, usually <code>/etc/nginx/nginx.conf</code>, with nested blocks. Instructions end in a <b>semicolon</b>:

![Boxes in boxes](cs-nginx-blocks.svg)

| Block | For |
| --- | --- |
| Outside | How many processes, as which user |
| <code>events</code> | How many connections per process |
| <code>http</code> | Everything about the web |
| <code>server</code> | One website (one name). There can be many |
| <code>location</code> | What applies to one path |
| <code>upstream</code> | A group of programs behind it |

What is set outside applies inside too, unless it is set again there.

All examples on this page <b>really ran here</b>, with Nginx 1.24. A small website with a program behind it:

```bash
mkdir -p site; echo '<h1>Welcome</h1>' > site/index.html; echo 'body{color:navy}' > site/style.css
cat > nginx.conf <<'E'
worker_processes 1;
events { worker_connections 1024; }
http {
  types { text/html html; text/css css; }
  server {
    listen 8100;
    root site;
    location / { try_files $uri $uri/ =404; }
    location /api/ {
      proxy_pass http://127.0.0.1:8101;
      proxy_set_header Host $host;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
  }
}
E
python3 /tmp/back.py app 8101 & B=$!; sleep .5; /home/claude/cs/ngx.sh up
curl -s localhost:8100/; curl -s localhost:8100/style.css; curl -s -o /dev/null -w "/nothing gives %{http_code}\n" localhost:8100/nothing; curl -s -H "Host: shop.example.com" localhost:8100/api/orders
/home/claude/cs/ngx.sh down; kill $B
```

Output:

```text
<h1>Welcome</h1>
body{color:navy}
/nothing gives 404
app: /api/orders | Host shop.example.com | from 127.0.0.1
```

(<code>/home/claude/cs/ngx.sh up</code> is only my start script for this folder. With you it is <code>sudo systemctl start nginx</code>.)

The three <code>proxy_set_header</code> lines are important: without them your program believes that <b>all</b> visitors come from 127.0.0.1 and over plain HTTP.

---

## Which location counts?

The most frequent source of confusion. The order in the file hardly matters. What counts is:

1. <code>= /path</code>: exactly this. Finished.
2. <code>^~ /path</code>: starts with it, and no patterns are tried any more.
3. <code>~</code> or <code>~*</code>: a pattern (regular expression). The <b>first</b> hit in the file. (With <code>*</code>: upper and lower case do not matter.)
4. <code>/path</code>: starts with it. The <b>longest</b> wins.

Tested with a file in which the locations are deliberately in disorder:

```bash
cat > nginx.conf <<'E'
events {}
http { server { listen 8100;
  location /            { return 200 "4 longest beginning: /\n"; }
  location /img/       { return 200 "4 longest beginning: /img/\n"; }
  location ~* \.jpg$   { return 200 "3 pattern: .jpg\n"; }
  location ^~ /static/ { return 200 "2 beginning, no patterns: /static/\n"; }
  location = /         { return 200 "1 exactly /\n"; }
} }
E
/home/claude/cs/ngx.sh up
for p in / /about /img/logo.svg /img/cat.JPG /static/cat.jpg; do printf '%-16s -> ' $p; curl -s localhost:8100$p; done
/home/claude/cs/ngx.sh down
```

Output:

```text
/                -> 1 exactly /
/about           -> 4 longest beginning: /
/img/logo.svg    -> 4 longest beginning: /img/
/img/cat.JPG     -> 3 pattern: .jpg
/static/cat.jpg  -> 2 beginning, no patterns: /static/
```

<code>/img/cat.JPG</code> does <b>not</b> go to <code>/img/</code>. The pattern beats the simple beginning.

### The slash that changes everything

```bash
cat > nginx.conf <<'E'
events {}
http {
  server { listen 8100;
    location /a/ { proxy_pass http://127.0.0.1:8101; }
    location /b/ { proxy_pass http://127.0.0.1:8101/; }
  }
}
E
python3 /tmp/back.py app 8101 & B=$!; sleep .5; /home/claude/cs/ngx.sh up
for p in /a/users /b/users; do echo "$p arrives as $(curl -s localhost:8100$p | cut -d' ' -f2)"; done
/home/claude/cs/ngx.sh down; kill $B
```

Output:

```text
/a/users arrives as /a/users
/b/users arrives as /users
```

<b>Without</b> a slash after the port the path is passed on unchanged. <b>With</b> a slash, the matched part is cut off. A single character, and many an evening has been spent on it.

---

## Distributing the load

```bash
cat > nginx.conf <<'E'
events {}
http {
  upstream shop {
    server 127.0.0.1:8101 weight=2;
    server 127.0.0.1:8102;
    server 127.0.0.1:8103 backup;
  }
  server { listen 8100; location / { proxy_pass http://shop; } }
}
E
python3 /tmp/back.py A 8101 & A=$!; python3 /tmp/back.py B 8102 & B=$!; python3 /tmp/back.py reserve 8103 & C=$!; sleep .6; /home/claude/cs/ngx.sh up
ask() { for i in $(seq 9); do curl -s localhost:8100/ | cut -d: -f1; done | sort | uniq -c | awk '{printf "%s %s times  ", $2, $1}'; echo; }
echo "all well:      $(ask)"; kill $A; sleep .3; echo "A has crashed: $(ask)"; kill $B; sleep .3; echo "B as well:     $(ask)"
/home/claude/cs/ngx.sh down; kill $C
```

Output:

```text
all well:      A 6 times  B 3 times  
A has crashed: B 9 times  
B as well:     reserve 9 times
```

Nobody saw an error, although two of three programs crashed. Nginx tried the next one.

- Default: in turn (<b>round robin</b>), with weights if you like
- <code>least_conn</code>: to the one with the fewest open connections. Good if some requests take long
- <code>ip_hash</code>: the same visitor to the same program. An emergency solution if sessions are stored there

---

## Slowing down

```bash
cat > nginx.conf <<'E'
events {}
http {
  limit_req_zone $binary_remote_addr zone=login:10m rate=2r/s;
  server { listen 8100;
    location /login { limit_req zone=login burst=3 nodelay; limit_req_status 429; return 204; }
    location /slow  { limit_req zone=login burst=3 nodelay; limit_req_status 429; root site; try_files /ok.txt =404; }
  }
}
E
mkdir -p site; echo ok > site/ok.txt; /home/claude/cs/ngx.sh up
printf '/slow,  10 at once:  '; for i in $(seq 10); do curl -s -o /dev/null -w '%{http_code} ' localhost:8100/slow; done; echo
sleep 2; printf '/login, 10 at once:  '; for i in $(seq 10); do curl -s -o /dev/null -w '%{http_code} ' localhost:8100/login; done; echo
/home/claude/cs/ngx.sh down
```

Output:

```text
/slow,  10 at once:  200 200 200 200 429 429 429 429 429 429 
/login, 10 at once:  204 204 204 204 204 204 204 204 204 204
```

<b>2 per second</b> are allowed, <b>3</b> more may come in a burst, the rest gets <b>429</b> ("too many requests"). And a trap that only the test showed: with <code>return</code> the limit has <b>no effect</b>, because <code>return</code> answers before the limit is checked.

By default Nginx would send 503. 429 is more honest. The thinking behind such limits: [Design Rate Limiter](/wiki/system-design/design-rate-limiter).

---

## Remembering answers

```bash
cat > nginx.conf <<'E'
events {}
http {
  proxy_cache_path cache levels=1:2 keys_zone=pages:10m max_size=1g inactive=60m;
  server { listen 8100;
    location / {
      proxy_pass http://127.0.0.1:8101;
      proxy_cache pages;
      proxy_cache_valid 200 1m;
      proxy_cache_use_stale error timeout updating;
      add_header X-Cache $upstream_cache_status;
    }
  }
}
E
python3 /tmp/back.py app 8101 & B=$!; sleep .5; /home/claude/cs/ngx.sh up
look() { curl -s -D - -o /dev/null localhost:8100/news | tr -d '\r' | grep -i x-cache; }
look; look; kill $B; sleep .3; echo "program switched off: $(look)"
/home/claude/cs/ngx.sh down
```

Output:

```text
X-Cache: MISS
X-Cache: HIT
program switched off: X-Cache: HIT
```

The third request got an answer although the program behind was no longer running. With <code>proxy_cache_use_stale</code> visitors even get the old page after the minute has run out, rather than an error.

Never cache personal pages. Nginx by default leaves out answers that set a cookie.

---

## HTTPS

```nginx
server {
    listen 80;
    server_name shop.example.com;
    return 301 https://$host$request_uri;      # everything to HTTPS
}

server {
    listen 443 ssl;
    http2 on;
    server_name shop.example.com;

    ssl_certificate     <path-to-your-certificate>;
    ssl_certificate_key <path-to-your-key>;
    ssl_protocols TLSv1.2 TLSv1.3;

    add_header Strict-Transport-Security "max-age=31536000" always;
    location / { proxy_pass http://127.0.0.1:3000; }
}
```

(Not run here. <code>http2 on;</code> exists from version 1.25.1, before that it was <code>listen 443 ssl http2;</code>.) The free certificate is fetched by <b>Certbot</b>, which also renews it: <code>sudo certbot --nginx</code>. What happens inside: [TLS, HTTPS and Certificates](/wiki/computer-science/tls-https-and-certificates).

### Security headers, and another trap

```bash
cat > nginx.conf <<'E'
events {}
http { server { listen 8100;
  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  location /one { return 200 "x"; }
  location /two { add_header Cache-Control no-store; return 200 "x"; }
} }
E
/home/claude/cs/ngx.sh up
for p in /one /two; do echo "$p: $(curl -s -D - -o /dev/null localhost:8100$p | tr -d '\r' | grep -iE '^(x-|cache)' | cut -d: -f1 | paste -sd' ')"; done
/home/claude/cs/ngx.sh down
```

Output:

```text
/one: X-Content-Type-Options X-Frame-Options
/two: Cache-Control
```

As soon as a <code>location</code> has <b>one</b> <code>add_header</code> of its own, <b>all</b> those from outside are lost. So write them again there. (The old header <code>X-XSS-Protection</code> can be left out. Browsers no longer use it.)

---

## React, Vue and the reload problem

A single-page application only has <b>one</b> real file, <code>index.html</code>. If somebody reloads <code>/orders/17</code>, Nginx looks for a file of that name:

```bash
mkdir -p site/assets; echo 'the app' > site/index.html; echo 'code' > site/assets/app.3f9a.js
cat > nginx.conf <<'E'
events {}
http { root site;
  server { listen 8100; location / { try_files $uri =404; } }
  server { listen 8200;
    location / { try_files $uri /index.html; add_header Cache-Control no-cache; }
    location /assets/ { try_files $uri =404; add_header Cache-Control "public, max-age=31536000, immutable"; }
  }
}
E
/home/claude/cs/ngx.sh up
echo "without: /orders/17 -> $(curl -s -o /dev/null -w '%{http_code}' localhost:8100/orders/17)"; echo "with:    /orders/17 -> $(curl -s localhost:8200/orders/17)"
echo "missing file:       -> $(curl -s -o /dev/null -w '%{http_code}' localhost:8200/assets/old.js)"
/home/claude/cs/ngx.sh down
```

Output:

```text
without: /orders/17 -> 404
with:    /orders/17 -> the app
missing file:       -> 404
```

The rule for <code>/assets/</code> prevents a missing JavaScript file from being answered with the HTML page. Otherwise there is the famous error <code>Unexpected token '&lt;'</code>.

---

## Everyday commands

| Command | For |
| --- | --- |
| <code>sudo nginx -t</code> | Check the configuration. <b>Always first</b> |
| <code>sudo systemctl reload nginx</code> | New configuration without interruption |
| <code>sudo systemctl restart nginx</code> | Stop and start. Cuts connections |
| <code>sudo nginx -T</code> | Show the whole configuration that applies |
| <code>sudo tail -f /var/log/nginx/error.log</code> | What is it complaining about? |

On Debian and Ubuntu each website has a file in <code>sites-available</code>, and a link in <code>sites-enabled</code> switches it on. Elsewhere it is simply <code>conf.d/*.conf</code>.

| Error | Usually |
| --- | --- |
| <b>502</b> Bad Gateway | The program behind is not running, or on another port |
| <b>504</b> Gateway Timeout | It is running, but takes longer than 60 seconds |
| <b>413</b> | Upload larger than 1 MB: raise <code>client_max_body_size</code> |
| <b>403</b> | Nginx may not read the folder |

---

## Alternatives

<b>Caddy</b> (fetches certificates by itself, tiny configuration), <b>Traefik</b> (finds containers by itself), <b>HAProxy</b> (specialist in distributing), <b>Apache</b> (the older one, very flexible). And in the cloud the ready-made load balancer.

---

## Common mistakes

- <b>Semicolon forgotten.</b>
- <b>The slash in <code>proxy_pass</code>.</b>
- <b>Headers lost in a <code>location</code>.</b>
- <b><code>restart</code> instead of <code>reload</code></b>, without <code>nginx -t</code>.
- <b>Program reachable directly as well</b>, past Nginx. Let it listen only on 127.0.0.1.
- <b>WebSockets without the <code>Upgrade</code> header.</b>
- <b>Confusing it with ingress-nginx.</b> That is a component for Kubernetes, and it has been retired: [How a Request Travels Through Kubernetes](/wiki/computer-science/how-a-request-travels-through-kubernetes).

---

## Deep dive (interview Q&A)

<toggle>
What is a reverse proxy?

A server in front of the actual ones, which takes requests, passes them on and returns the answer. The client only knows the proxy.
</toggle>

<toggle>
Why can Nginx serve so many connections?

Few processes, each with an event loop, instead of one process or thread per connection.
</toggle>

<toggle>
In which order are locations checked?

Exact match, longest prefix with ^~, regular expressions in file order, otherwise the longest prefix.
</toggle>

<toggle>
What does try_files do?

It tries files one after the other and takes the last argument as a way out, for instance index.html or a 404.
</toggle>

<toggle>
What is the difference between reload and restart?

reload starts new processes with the new configuration and lets the old ones finish. restart interrupts.
</toggle>

<toggle>
Which algorithms for distributing are there?

Round robin with weights, least_conn, ip_hash, hash over any key, random.
</toggle>

<toggle>
What do 502 and 504 mean?

502: no valid answer from the program behind. 504: no answer in time.
</toggle>

---

## Interview cheatsheet

- server = website, location = path.
- = then ^~ then ~ then longest.
- Slash in proxy_pass cuts off.
- X-Forwarded-For, -Proto, Host.
- nginx -t, reload.
- try_files … /index.html for SPAs.

## Where this leads

- [Proxies, NAT and Firewalls](/wiki/computer-science/proxies-nat-and-firewalls): proxies in general
- [Deploy on Plain EC2](/wiki/computer-science/deploy-on-plain-ec2): Nginx in front of a real application
- [Load balancer](/wiki/system-design/load-balancer): distributing at a large scale
- [CloudFront](/wiki/computer-science/cloudfront): the same idea, spread over the world

Sources: [Nginx, location](https://nginx.org/en/docs/http/ngx_http_core_module.html#location), [proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass), [limit_req](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html), [add_header](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header).
