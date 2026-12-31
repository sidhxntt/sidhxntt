---
title: "Input and Output: Polling, Interrupts and DMA"
slug: "input-and-output-polling-interrupts-and-dma"
section: "Computer Systems"
group: "Operating Systems"
order: 1021
icon: "🔌"
cover: "https://images.unsplash.com/photo-1657731739897-f057001bccfd"
coverPosition: "50%"
---

<callout icon="🔌" color="orange_bg">
<b>Devices are incredibly slow compared to the processor. I/O is the art of not waiting for them.</b>

- <b>Polling:</b> keep asking. <b>Interrupt:</b> be told. <b>DMA:</b> let somebody else carry the data
- <b>Driver</b> = software, <b>controller</b> = chip in the device
- For your programs one rule counts: <b>few large</b> requests instead of many small ones
</callout>


<table-of-contents />

---

## In plain words

You are cooking and waiting for a parcel.

- <b>Polling:</b> every ten seconds you run to the door and look. You will not miss it, but the soup burns.
- <b>Interrupt:</b> there is a doorbell. You cook in peace. It rings, you put down the spoon, note where you were, fetch the parcel, and carry on.
- <b>DMA:</b> it is not one parcel but forty boxes. You tell the porter: "Put everything in the cellar, and ring when you have finished." You are only disturbed <b>once</b>, not forty times.

And if a thousand parcels a minute arrive? Then the constant ringing would drive you mad. So then it is best to stand at the door after all. Very fast network cards do exactly that.

Where the comparison stops: you notice boredom. A processor that asks 100 million times in vain looks 100% busy on the display.

---

## Who is involved?

![From your program to the device and back](cs-io-layers.svg)

| Part | Is | Task |
|---|---|---|
| <b>Your program</b> | Software | "Read this file" |
| <b>Operating system</b> | Software | Checks rights, looks in the page cache, queues up |
| <b>Driver</b> | Software | Knows the language of this one device |
| <b>Controller</b> | Chip in the device | Moves the head, reads the cells, checks errors |
| <b>Device</b> | Hardware | |

Thanks to the driver your program does not need to know whether the disk is from Samsung or Seagate. For it everything is a <b>file</b>: `open`, `read`, `write`, `close`. Even the keyboard and chance (`/dev/urandom`).

### Two kinds of device

```bash
for d in /dev/null /dev/urandom /dev/tty $(ls /dev/vd? /dev/sd? /dev/nvme?n1 2> /dev/null | head -1); do
  case $(stat -c %A $d | cut -c1) in b) k="block device";; c) k="character device";; esac; echo "$(basename $d | sed 's/vda\|sda\|nvme0n1/(the disk)/'): $k"
done
head -c 8 /dev/urandom | wc -c
```

Output:

```text
null: character device
urandom: character device
tty: character device
(the disk): block device
8
```

- <b>Block devices:</b> fixed blocks, in any order. Disks.
- <b>Character devices:</b> a stream, one after the other. Keyboard, serial interface.
- <b>Network cards</b> do not fit into either. They have sockets: [Ports, Sockets and Connection Pools](/wiki/computer-science/ports-sockets-and-connection-pools).

---

## How does the processor talk to the device?

- <b>Special instructions</b> (port-mapped I/O): own commands such as `in` and `out` on Intel. Old.
- <b>Memory-mapped I/O:</b> certain memory addresses are really the switches of the device. Writing to this address = pressing a button. Usual today.

Attention: memory-mapped I/O describes <b>how you press the buttons</b>. It says nothing about who carries the data. For that there is DMA.

---

## Who waits for whom?

![The same job, three ways](cs-io-timelines.svg)

```py
import threading, time
def device(done, ready, seconds=.05): time.sleep(seconds); ready["data"] = 42; done.set()        # a slow device

done, ready = threading.Event(), {}
threading.Thread(target=device, args=(done, ready)).start(); asked = 0; c = time.process_time()
while not done.is_set(): asked += 1                                       # polling
print("polling:   asked", "more than 10,000 times" if asked > 10_000 else asked, f"| processor busy for {'nearly the whole time' if time.process_time() - c > .02 else 'a short time'}")

done, ready = threading.Event(), {}
threading.Thread(target=device, args=(done, ready)).start(); c = time.process_time()
done.wait()                                                               # sleep until woken
print("interrupt: asked 0 times | processor busy for", "almost nothing" if time.process_time() - c < .01 else "long")
```

Output:

```text
polling:   asked more than 10,000 times | processor busy for nearly the whole time
interrupt: asked 0 times | processor busy for almost nothing
```

| | Polling | Interrupt | DMA |
|---|---|---|---|
| Processor | Asks constantly | Works on, is disturbed per piece | Works on, is disturbed <b>once at the end</b> |
| Data carried by | Processor | Processor | <b>A chip of its own</b> |
| Good for | Very quick or very frequent events | Rare events (keyboard) | Large quantities (disk, network) |
| Bad for | Everything slow | A million events per second | Tiny amounts |

### What happens at an interrupt?

1. The device pulls at a line.
2. The processor finishes the current instruction and saves its state.
3. It looks in a table: who is responsible for signal 27?
4. A <b>very short</b> routine: acknowledge, note, done.
5. State back, carry on. The rest of the work happens later, in peace.

Under Linux you can watch it: `/proc/interrupts` counts them for each core. Even without any keyboard press the <b>timer</b> interrupts constantly. The whole of [CPU Scheduling](/wiki/computer-science/cpu-scheduling) is built on that.

### Both together

Fast network cards (10 Gbit/s and more) deliver millions of packets per second. One interrupt for each would be fatal. So Linux does it like this: the <b>first</b> packet rings. Then the bell is switched off and packets are fetched in batches until nothing more comes. Then the bell is on again. This is called NAPI. Programs that want even more go round the operating system completely (DPDK) and only poll.

---

## For your program: few large ones

Every `read` and `write` is a trip across the border into the operating system: [What an Operating System Does](/wiki/computer-science/what-an-operating-system-does). This trip costs about the same whether you take 1 byte or 100,000 with you.

```bash
F=/tmp/io.bin; head -c 8000000 /dev/zero > $F; cat $F > /dev/null
ms() { local a=$(date +%s%N); "$@" 2> /dev/null; echo $(( ($(date +%s%N) - a) / 1000 )); }
A=$(ms dd if=$F of=/dev/null bs=1 count=1000000); B=$(ms dd if=$F of=/dev/null bs=4096); C=$(ms dd if=$F of=/dev/null bs=1M)
awk -v a=$A -v b=$B 'BEGIN { r = (a / 1e6) / (b / 8e6); print "per byte, 1-byte steps are", (r > 200 ? "more than 200" : "about " int(r)), "times as expensive as 4 kB steps" }'
echo "trips to the operating system for a small program with 1,000 lines of output:"
printf 'import sys\nfor i in range(1000): print(i)\n' > /tmp/a.py; printf 'import sys\nfor i in range(1000): print(i, flush=True)\n' > /tmp/b.py
for f in a b; do echo "  $f.py: $(PYTHONUNBUFFERED= strace -f -e trace=write python3 /tmp/$f.py 2>&1 > /dev/null | grep -c 'write(1')"; done
rm -f $F /tmp/a.py /tmp/b.py
```

Output:

```text
per byte, 1-byte steps are more than 200 times as expensive as 4 kB steps
trips to the operating system for a small program with 1,000 lines of output:
  a.py: 1
  b.py: 1000
```

That is <b>buffering</b>: the library collects your small outputs and sends them in one go. (In containers it is often switched off on purpose with `PYTHONUNBUFFERED=1`, so that logs appear at once. Here it is switched on for the comparison.) The drawback: if the program crashes, the last lines are missing. That is why error messages (stderr) are sent almost at once.

And `flush` only gets the data as far as the operating system. Whether they are on the disk is another matter: [Making Writes Survive: fsync and Append-Only Logs](/wiki/computer-science/making-writes-survive-fsync-and-append-only-logs).

### Zero copy

A web server sends a file. The naive way: disk → operating system → <b>program</b> → operating system → network card. The program does not even look at the content. With `sendfile` the detour is left out. Kafka and nginx get a large part of their speed from this: [Kafka](/wiki/system-design/kafka).

---

## Waiting without standing still

| | Meaning |
|---|---|
| <b>Synchronous</b> (blocking) | Your program stands still until the data are there |
| <b>Asynchronous</b> | You give the order, do something else, and are told when it is finished |

Attention, this is about <b>your program</b>. With synchronous I/O the <b>processor</b> does not wait: it takes on another program meanwhile. One program waiting is not a problem. A program with 10,000 connections, each of which is waiting, is: [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops).

How disks sort requests (elevator, SCAN) is described in [Disks, SSDs and RAID](/wiki/computer-science/disks-ssds-and-raid). With SSDs it hardly matters any more.

---

## Common mistakes

- <b>"Memory-mapped I/O transfers data without the processor."</b> That is DMA.
- <b>"Polling is always bad."</b> At a million events per second it is better.
- <b>Reading a file character by character</b> without a buffer.
- <b>`flush` after every line</b> in a program with a lot of output.
- <b>Thinking driver and controller are the same.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between polling and interrupts?

With polling the processor asks the device regularly. With interrupts the device reports by itself. Interrupts save processor time with rare events, polling is better with very frequent ones.
</toggle>

<toggle>
What is DMA?

Direct memory access: a controller transfers data between the device and memory on its own. The processor only sets it up and is informed at the end.
</toggle>

<toggle>
What is the difference between a device driver and a device controller?

The driver is software in the operating system, the controller an electronic part of the device.
</toggle>

<toggle>
What is memory-mapped I/O?

Device registers are addressed as if they were memory addresses, so that ordinary load and store instructions control the device.
</toggle>

<toggle>
What is an interrupt handler?

A short routine that reacts to an interrupt: acknowledge, save what is necessary, leave longer work for later.
</toggle>

<toggle>
Why is buffering useful?

It joins many small operations into a few large ones and so saves system calls and trips to the device.
</toggle>

---

## Interview cheatsheet

- Ask, ring, let it be carried.
- Driver = software, controller = chip.
- Few large instead of many small.
- Buffer → flush → fsync: three different levels.
- Extremely many events → polling again.

## Where this leads

- [Waiting Well: Blocking, Async I/O and Event Loops](/wiki/computer-science/waiting-well-blocking-async-i-o-and-event-loops): thousands of connections at once
- [Disks, SSDs and RAID](/wiki/computer-science/disks-ssds-and-raid): the slowest devices
- [Kafka](/wiki/system-design/kafka): speed through large, consecutive writes
- [Throughput](/wiki/system-design/throughput): how much gets through?

Sources: own runs on Linux. The descriptions of NAPI and DPDK are general knowledge and were not tried out here.
