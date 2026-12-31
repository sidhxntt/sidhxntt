---
title: "Push vs Pull"
slug: "push-vs-pull"
section: "Fundamentals"
group: "Dataflow"
order: 2032
icon: "📍"
cover: "https://images.unsplash.com/photo-1601645191163-3fc0d5d64e35"
coverPosition: "50%"
---

<callout icon="🔔" color="gray_bg">
**Pull means the receiver keeps asking. Push means the sender rings the bell.**

- Asking is simple and always a little late
- Ringing is immediate and needs an open line to everybody
- A quick push with a slow pull behind it is the robust mix
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [Ports, Sockets and Connection Pools](/wiki/computer-science/ports-sockets-and-connection-pools), [HTTP](/wiki/computer-science/http)

## In plain words

You wait for a parcel.

- You walk to the door every five minutes and look. **Pull.** Simple, but nearly always for nothing, and in the worst case the parcel lies outside for five minutes
- The postman rings the bell. **Push.** You know at once, and you walk only once. But there must be a bell, and a line to it

Every system that shows news has to choose: does the receiver **ask**, or does the sender **speak**?

---

## The ways, from simple to live

![The same three pieces of news, delivered in four ways](sd-pushpull-timeline.svg)

### 1) Polling: ask again and again

```js
setInterval(() => fetch("/api/orders/55").then(show), 5000);
```

News is on average **half the interval** old. With 5 seconds that is 2.5. The price: 100,000 open apps asking every 5 seconds are **20,000 requests a second**, and nearly every answer is "nothing new".

Good when a delay is fine and changes are regular. Weather, a report that is being made. It works everywhere, and any server can answer.

### 2) Long polling: ask, and be patient

The app asks. If there is nothing new, the server **does not answer yet**. It holds the question until something happens or about 30 seconds have passed. Then the app asks again.

Nearly immediate, without empty answers. But each waiting app holds a connection.

### 3) Server-Sent Events: the server keeps talking

The app opens one connection, and the server writes into it whenever it has something. Only in this direction.

```js
const news = new EventSource("/api/news");
news.onmessage = (e) => show(JSON.parse(e.data));
```

It is ordinary HTTP. Use HTTP/2, because over the older version a browser allows only six such connections per site. The browser reconnects by itself and tells the server the last id it saw, so that missed messages can be sent. **The best choice for most live displays:** scores, progress, AI answers that appear word by word.

### 4) WebSocket: a telephone line

Both sides may speak at any time, over one open line.

```js
const chat = new WebSocket("wss://example.com/chat");
chat.onmessage = (e) => show(e.data);
chat.send("hello");
```

For chats, games, drawing together. You must build more yourself:

- Reconnecting, and catching up on what was missed
- The order of messages
- Signs of life, because a dead line looks like a quiet one
- **Checking who connects.** A browser lets any website open a WebSocket to your server, with the user's cookies. If you do not check the `Origin`, a harmful page can listen as the user (*cross-site WebSocket hijacking*)

### 5) Webhook: from server to server

"Call me at this address when something happens." You give your payment provider an address, and it sends a request when the money has arrived. A normal API, only the other way round. Details in [Design Webhook](/wiki/system-design/design-webhook).

### 6) Push message to the phone

If the app is closed, no line is open. Only Apple and Google can reach the phone. Such a message is small and may be late. So it should say "something is new", and the app **fetches** the content itself.

---

## Comparison

| | Who starts | Connection | Direction | Delay | Effort |
| --- | --- | --- | --- | --- | --- |
| Polling | Receiver | Short | Answer only | Half the interval | Very small |
| Long polling | Receiver | Held open | Answer only | Small | Small |
| Server-Sent Events | Receiver opens, then server | Open | Server to app | Very small | Small |
| WebSocket | Both | Open | Both | Very small | Larger |
| Webhook | Sender | Short | Server to server | Small | Medium |

| | Push | Pull |
| --- | --- | --- |
| News arrives | At once | At the next question |
| Server must | Know all receivers and hold lines | Only answer |
| Useless traffic | None | Much, if little happens |
| Pace | The sender decides. The receiver can be overrun | The receiver decides |
| Difficult part | Millions of open lines | Millions of questions |

---

## Which one?

![Flow diagram: May it be some seconds late?, Polling, Does the app also send all the time?, WebSocket, Server-Sent Events](diagram:flow-9c3fd530f2ff.svg)

**Mixing is normal.** A mail app: a push message says that something has arrived, the app fetches the mail, and once an hour it asks anyway, in case a message was lost. **A slow pull behind a quick push** is a very robust design.

---

## Not only for users: inside the system

The same question exists between services.

- **Kafka lets readers pull.** Each takes as much as it can handle. A slow reader falls behind and does no harm to anybody
- **RabbitMQ pushes** to its workers, but only up to a limit of unconfirmed messages, so that they are not overrun
- **Feeds:** put a new post into the feeds of all followers (push), or collect the posts when somebody looks (pull)? This is a famous question, see [Fan-Out/Fan-In Pattern](/wiki/system-design/fan-out-fan-in-pattern)
- **Monitoring:** Prometheus fetches the numbers from each server. If one does not answer, that is itself news

---

## What many open lines cost

A quiet connection needs little processor time, but some memory: often 10 to 50 KB. 100,000 lines are then 1 to 5 GB. This is why such servers count in **connections** and not in requests.

Three things to plan for:

1. **The restart.** When a server goes down, 100,000 apps reconnect in the same second. Let them wait a random moment
2. **The way to the right line.** A message for Asha arrives at server 3, but her line ends at server 8. You need a shared channel or a directory
3. **Load balancers** often close quiet lines after a minute. Send a sign of life every 20 to 30 seconds

---

## Common mistakes

- WebSocket for everything, where one question every 30 seconds would do
- All apps polling at the full minute. Add a random shift
- Trusting that a push has arrived
- Live lines without a way to catch up after a break

---

## Deep dive (interview Q&A)

<toggle>
How do you make polling cheaper?

Send a version (`ETag`), and the server answers `304 Not Modified` without content. Let a CDN answer for one second, so 10,000 equal questions become one. And ask less often when the window is in the background.
</toggle>

<toggle>
SSE or WebSocket for the answers of an AI chat?

SSE. The question goes as a normal request, and the answer flows in one direction. You keep all the comfort of HTTP: login, compression, load balancers. See [Design ChatGPT](/wiki/system-design/design-chatgpt).
</toggle>

<toggle>
How many connections can one server hold?

Hundreds of thousands are possible with asynchronous software if they are quiet. The well-known limit of 65,535 concerns connections from **one** client address to one port, not the total. Plan by memory, by messages per second, and by how many people you want to lose when one server fails.
</toggle>

---

## Interview cheatsheet

- Pull: the receiver asks. Push: the sender speaks
- Polling is late by half the interval on average
- Only server to app: SSE. Both directions: WebSocket. Server to server: webhook
- Quick push plus slow pull is robust
- Open lines cost memory, and all return together after a restart

Source: [MDN: Using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
