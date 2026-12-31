---
title: "Implementation and Failure Handling"
slug: "implementation-and-failure-handling"
section: "Fundamentals"
group: "Micro-service Synchronous Communication"
order: 2014
icon: "🥉"
cover: "https://images.unsplash.com/photo-1628260412297-a3377e45006f"
coverPosition: "50%"
---

<callout icon="🛠️" color="red_bg">
**Two services can talk in readable letters (REST) or on short numbered forms (gRPC).** And every call needs a plan for when nobody answers.

- REST for browsers, partners and the outside world
- gRPC between your own services, when there are many small calls
- Time limit, retry, circuit breaker, fallback, in this order
</callout>

<table-of-contents />

---

**Read first, if these words are new:** [HTTP](/wiki/computer-science/http), [Serialisation: JSON, Protobuf and Avro](/wiki/computer-science/serialisation-json-protobuf-and-avro)

## In plain words

Two ways to send an order to a supplier:

- A **letter in plain words:** "Dear Sir, please send 12 blue mugs, article number 123." Anyone can read it. It is long
- A **form with numbered boxes:** box 1: `123`, box 2: `12`. Very short, but both sides must have the same form, or nobody understands box 2

The letter is **REST with JSON**. The form is **gRPC with Protobuf**. Neither is better. You write letters to strangers, and use forms with partners you work with every day.

This page shows both, and then what to do when the supplier does not answer.

---

## REST: the letter

```txt
GET /items/123 HTTP/1.1
Host: shop.example

HTTP/1.1 200 OK
Content-Type: application/json

{ "id": 123, "name": "blue mug", "left": 12 }
```

- Works everywhere: browser, phone, a small sensor, any language
- You can read it, and try it with `curl` or the browser
- Many tools and good documentation formats (OpenAPI)

**Best for** everything that people outside your team use. How to design it well is in [API Design](/wiki/system-design/api-design).

---

## gRPC: the form

First you write the form. This file belongs to both sides:

```protobuf
syntax = "proto3";

service Stock {
  rpc Get (StockRequest) returns (StockReply);
  rpc Watch (StockRequest) returns (stream StockReply);
}

message StockRequest { int32 item_id = 1; }
message StockReply   { int32 item_id = 1; string name = 2; int32 left = 3; }
```

A tool makes code for your language from it. In Python:

```bash
pip install grpcio grpcio-tools
python -m grpc_tools.protoc -I. --python_out=. --grpc_python_out=. shop.proto
```

Then a complete server and client:

```py
import json
from concurrent import futures
import grpc, shop_pb2 as pb, shop_pb2_grpc as rpc


class Stock(rpc.StockServicer):
    def Get(self, request, context):
        return pb.StockReply(item_id=request.item_id, name="blue mug", left=12)

    def Watch(self, request, context):
        for left in (12, 11, 9):
            yield pb.StockReply(item_id=request.item_id, name="blue mug", left=left)


server = grpc.server(futures.ThreadPoolExecutor(4))
rpc.add_StockServicer_to_server(Stock(), server)
port = server.add_insecure_port("127.0.0.1:0")
server.start()

with grpc.insecure_channel(f"127.0.0.1:{port}") as channel:
    stock = rpc.StockStub(channel)
    reply = stock.Get(pb.StockRequest(item_id=123), timeout=2)       # looks like a local call
    print(reply.name, reply.left)
    print("live:", [r.left for r in stock.Watch(pb.StockRequest(item_id=123), timeout=2)])
    as_json = json.dumps({"item_id": 123, "name": "blue mug", "left": 12})
    print("bytes: Protobuf", len(reply.SerializeToString()), "| JSON", len(as_json))
server.stop(0)
```

```txt
blue mug 12
live: [12, 11, 9]
bytes: Protobuf 14 | JSON 48
```

**14 bytes against 48.** The names of the fields are not sent, only their numbers. For one message it does not matter. For a million a second it does.

### What else it offers

**Four kinds of call:**

| Kind | Example |
| --- | --- |
| One question, one answer | Get the stock |
| One question, many answers | Tell me whenever it changes |
| Many messages, one answer | Upload in pieces |
| Many in both directions | A live conversation |

- **HTTP/2 underneath:** many calls share one connection at the same time
- **Typed:** if you send text where a number belongs, you notice while writing the code, not at three in the morning

### What it costs

- You cannot read it on the line without a tool
- A web page cannot speak it directly. It needs gRPC-Web and usually a translator in between
- Everyone needs the same `.proto` files
- A simple load balancer sees one long connection and sends everything to one server. You need one that understands HTTP/2, see [Load balancer](/wiki/system-design/load-balancer)

**A rule for changes:** never use a field number again for something else. Only add new numbers. Then old and new programs understand each other.

---

## Which one?

![A common mix: letters outside, forms inside](sd-restgrpc-edge.svg)

| | REST and JSON | gRPC |
| --- | --- | --- |
| Outside partners, browsers | Yes | Hardly |
| Between your own services | Works | Very good |
| Size and speed | Good enough for most | Better |
| Live streams | With extra means | Built in |
| Looking for errors | Easy | Needs tools |

**Older relatives you may meet:** JSON-RPC and XML-RPC, which are simple "call this function" messages in text form, and SOAP, a strict XML format in banks and older company software.

If a team of five has ten services with 50 requests a second, REST everywhere is a good choice. One technology less.

---

## When the other side does not answer

Every call can fail. What happens if nobody thought about it:

1. The stock service becomes slow
2. In the order service, all workers wait for it
3. The order service does not answer any more
4. The website waits for the order service, and stops as well
5. Clients try again, and the load doubles

This is a **cascade**: one falling domino. Four protections, always in this order:

![Flow diagram: Time limit I wait 1 second, Try again once or twice, with a pause, Circuit breaker it is broken, stop asking, Fallback show something else](diagram:flow-8ba2b0561f3d.svg)

Each has its details, with code, on the page [Timeout, Retries, Circuit Breaker, Fallbacks & Service Discovery](/wiki/system-design/timeout-retries-circuit-breaker-fallbacks-service-discovery).

---

## Common mistakes

- gRPC for a public API, and partners who give up
- No time limit. Many libraries wait **forever** unless you say otherwise
- Changing the meaning of a field number
- Sending 200 MB as one message. Send pieces, or a link to the file

---

## Deep dive (interview Q&A)

<toggle>
Is gRPC always faster?

The message is smaller and quicker to read. But if the call spends 40 ms in the database, saving 0.2 ms does not help anyone. It matters with very many small calls between services.
</toggle>

<toggle>
Can both be offered from one definition?

Yes. A gateway can translate from JSON to gRPC using notes in the `.proto` file. Outside you see REST, inside it is gRPC, and you write it only once.
</toggle>

<toggle>
What is a deadline, compared with a timeout?

A **timeout** says "I wait two seconds". A **deadline** says "I need it by 10:00:02", and in several languages gRPC passes it on to the next service by itself. If service C sees that the deadline is over, it does not even begin. It saves work that nobody would use.
</toggle>

---

## Interview cheatsheet

- REST for strangers, gRPC for close partners
- Protobuf sends numbers, not names: small, but unreadable
- Only add field numbers, never reuse them
- Time limit, retry, breaker, fallback, in this order
- "I would use REST outside and gRPC inside, if the volume is worth it"

Source: [gRPC: core concepts](https://grpc.io/docs/what-is-grpc/core-concepts/)
