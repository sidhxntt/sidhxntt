---
title: "Serialisation: JSON, Protobuf and Avro"
slug: "serialisation-json-protobuf-and-avro"
section: "Programming & Algorithms"
group: "Programming Foundations"
order: 2005
icon: "📮"
cover: "https://images.unsplash.com/photo-1585435669168-f4cc3f5d1b8e"
coverPosition: "50%"
---

<callout icon="📮" color="purple_bg">
<b>Serialisation turns an object in memory into a row of bytes that can be stored or sent, and back again.</b>

- <b>JSON</b> is readable by people and repeats every field name. <b>Protobuf</b> and <b>Avro</b> are compact and need a schema
- The hard part is not the size. It is that old and new versions of your program must understand each other
- Three habits keep you safe: only add optional fields, never reuse a number or a name, give new fields a default
</callout>


<table-of-contents />

---

## In plain words

You move house and want to keep your wardrobe. It does not fit through the door as it is, so you take it apart, number the pieces, and put it together in the new place.

Taking apart is <b>serialising</b>. The van is the network or the disk. Putting together is <b>deserialising</b>. The assembly instructions are the <b>schema</b>.

With JSON every board has its name written on it: "left door", "top shelf". Easy to read, a lot of labels. With Protobuf each board has only a number, and both ends have the instructions. With Avro the boards carry no labels at all: they are packed in the order given in the instructions, so without those you have a heap of wood.

Where the comparison stops: furniture instructions do not change while the van is on the road. Your data format will.

---

## Why memory cannot be sent as it is

An object in memory is full of <b>addresses</b>: "the name is at location 0x7f3a". On another machine that address means nothing. Languages also store numbers differently, and the receiver may be written in another language. So both sides agree on a neutral format.

---

## The same record in three formats

```py
import json, io, os, subprocess, sys
order = {"id": 150, "customer": "Asha", "total_paise": 49900, "paid": True}

# JSON
as_json = json.dumps(order, separators=(",", ":")).encode()

# Protobuf: write the schema, generate the code, use it
open("order.proto", "w").write('''syntax = "proto3";
message Order { int32 id = 1; string customer = 2; int64 total_paise = 3; bool paid = 4; }''')
subprocess.run([sys.executable, "-m", "grpc_tools.protoc", "-I.", "--python_out=.", "order.proto"], check=True)
sys.path.insert(0, os.getcwd()); import order_pb2
as_proto = order_pb2.Order(**order).SerializeToString()

# Avro
import fastavro
schema = fastavro.parse_schema({"type": "record", "name": "Order", "fields": [
    {"name": "id", "type": "int"}, {"name": "customer", "type": "string"},
    {"name": "total_paise", "type": "long"}, {"name": "paid", "type": "boolean"}]})
buf = io.BytesIO(); fastavro.schemaless_writer(buf, schema, order); as_avro = buf.getvalue()

for n, b in (("JSON", as_json), ("Protobuf", as_proto), ("Avro", as_avro)):
    print(f"{n:<9}{len(b):>3} bytes  {b if n == 'JSON' else b.hex(' ')}")
```

Output:

```text
JSON      60 bytes  b'{"id":150,"customer":"Asha","total_paise":49900,"paid":true}'
Protobuf  15 bytes  08 96 01 12 04 41 73 68 61 18 ec 85 03 20 01
Avro      11 bytes  ac 02 08 41 73 68 61 d8 8b 06 01
```

![Where the bytes go](cs-serial-bytes.svg)

Look at the first bytes of Protobuf: `08 96 01`. The `08` says "field number 1, a whole number follows". The `96 01` is 150. The name "id" is nowhere. Whoever reads it needs the `.proto` file to know that field 1 is the id.

Avro does not even send the numbers. Its record is only the values, one after the other.

### How small numbers become small

Both formats use <b>varints</b>: seven bits of the number per byte, and the eighth bit says "more to come". The number 5 takes one byte, 150 takes two, and a very big number takes up to ten.

```py
def varint(n):
    out = bytearray()
    while True:
        b, n = n & 0x7F, n >> 7
        out.append(b | (0x80 if n else 0))
        if not n: return bytes(out)
print(varint(5).hex(" "), "|", varint(150).hex(" "), "|", varint(49900).hex(" "))
```

Output:

```text
05 | 96 01 | ec 85 03
```

(Avro first applies a small trick called zigzag, so that small negative numbers stay short as well.)

---

## Which one when

| | JSON | Protobuf | Avro |
| --- | --- | --- | --- |
| Readable by eye | Yes | No | No |
| Size | Largest | Small | Smallest |
| Schema | Optional, separate | Required, compiled into code | Required, travels with the file or sits in a registry |
| Types | Text, number, true/false, list, object. No date, no binary | Rich | Rich |
| Typical home | Public web APIs, settings | Calls between services (gRPC) | Data files and event streams |
| Weak spot | Repeats names, big numbers lose precision in JavaScript | Not readable without the schema | Useless without the exact writer's schema |

Others you will meet: <b>XML</b> (older, wordy, very strict when needed), <b>YAML</b> (settings files), <b>CSV</b> (tables without types), <b>MessagePack</b> (JSON's shape in binary). For large analytical tables see [Data File Formats: Rows, Columns and Compression](/wiki/computer-science/data-file-formats-rows-columns-and-compression).

<callout icon="⚠️" color="red_bg">
<b>Never load Python `pickle`, Java native serialisation or similar formats from someone you do not trust.</b> They can run code while loading. JSON, Protobuf and Avro only carry data.
</callout>


---

## The real problem: change

Your orders service gets a new field. For some days old and new programs run side by side. Old messages wait in queues and old files lie on disk. There are two directions to think about:

- <b>Backward compatible:</b> new code can read old data.
- <b>Forward compatible:</b> old code can read new data.

You usually want both.

### Worked example: Protobuf, old code meets a new field

```py
import subprocess, sys, os
def gen(name, body):
    open(f"{name}.proto", "w").write(f'syntax = "proto3"; package {name}; message Order {{ {body} }}')
    subprocess.run([sys.executable, "-m", "grpc_tools.protoc", "-I.", "--python_out=.", f"{name}.proto"], check=True)
gen("v1", "int32 id = 1; string customer = 2;")
gen("v2", "int32 id = 1; string customer = 2; string coupon = 3;")
sys.path.insert(0, os.getcwd()); import v1_pb2, v2_pb2

new = v2_pb2.Order(id=7, customer="Asha", coupon="DIWALI").SerializeToString()
old = v1_pb2.Order(id=8, customer="Ben").SerializeToString()

print("old code, new data:", v1_pb2.Order.FromString(new).customer)
print("new code, old data:", repr(v2_pb2.Order.FromString(old).coupon), "(empty default)")
```

Output:

```text
old code, new data: Asha
new code, old data: '' (empty default)
```

Old code skips number 3 because it does not know it. New code finds no number 3 and uses the default.

### Worked example: Avro, reader and writer schemas

Avro compares the schema the data was <b>written</b> with and the schema you <b>read</b> with, field by field, by name.

```py
import fastavro, io
v1 = fastavro.parse_schema({"type": "record", "name": "Order", "fields": [
    {"name": "id", "type": "int"}, {"name": "customer", "type": "string"}]})
with_default = fastavro.parse_schema({"type": "record", "name": "Order", "fields": [
    {"name": "id", "type": "int"}, {"name": "customer", "type": "string"},
    {"name": "coupon", "type": "string", "default": "none"}]})
no_default = fastavro.parse_schema({"type": "record", "name": "Order", "fields": [
    {"name": "id", "type": "int"}, {"name": "customer", "type": "string"}, {"name": "coupon", "type": "string"}]})

buf = io.BytesIO(); fastavro.schemaless_writer(buf, v1, {"id": 7, "customer": "Asha"})
for name, reader in (("with default", with_default), ("without default", no_default)):
    buf.seek(0)
    try: print(f"{name}:", fastavro.schemaless_reader(buf, v1, reader))
    except Exception as e: print(f"{name}: fails,", type(e).__name__)
```

Output:

```text
with default: {'id': 7, 'customer': 'Asha', 'coupon': 'none'}
without default: fails, SchemaResolutionError
```

### Rules that keep you out of trouble

| Change | Safe? |
| --- | --- |
| Add an optional field with a default | Yes |
| Remove an optional field | Yes, but never use its number or name again |
| Rename a field | Protobuf: fine on the wire, since only numbers travel. JSON and Avro: breaks, unless you declare an alias |
| Change a number type to text | No |
| Give an old field a new meaning | No. This one is the worst, because nothing fails and the data is simply wrong |

---

## Common mistakes

- Storing money as a JSON number with decimals. Send whole paise, or text.
- Sending ids above 2⁵³ as JSON numbers to a browser. JavaScript rounds them silently. Send text.
- Reusing a deleted Protobuf number. Old messages are then read as something else. Mark it `reserved`.
- Choosing a binary format for a public API because it is smaller. Compressed JSON is often close enough and everybody can read it.

---

## Deep dive (interview Q&A)

<toggle>
Why is Protobuf smaller than JSON?

It sends field numbers in place of names, stores numbers in as few bytes as needed, and leaves out quotes and brackets.
</toggle>

<toggle>
What is schema evolution?

Changing the shape of your data over time while old and new programs keep understanding each other.
</toggle>

<toggle>
How does an Avro reader know the writer's schema?

In a file it is stored once at the top. In a stream the message carries a small schema id, and the reader looks it up in a schema registry.
</toggle>

<toggle>
JSON or Protobuf between two internal services?

Protobuf if there is a lot of traffic or you want a strict contract with generated code. JSON if simplicity and easy debugging matter more.
</toggle>

---

## Interview cheatsheet

- Objects are full of addresses, so they must be turned into neutral bytes.
- JSON: names travel. Protobuf: numbers travel. Avro: only values travel.
- Backward = new reads old. Forward = old reads new.
- Add with a default, never reuse, never change the meaning.

## Where this leads

- [API Design](/wiki/system-design/api-design): choosing a format for the outside world
- [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts): agreeing on schemas between teams
- [Kafka](/wiki/system-design/kafka): why event streams usually come with a schema registry

Sources: [Protobuf encoding](https://protobuf.dev/programming-guides/encoding/), [Avro specification](https://avro.apache.org/docs/1.12.0/specification/). All examples were run in Python 3.
