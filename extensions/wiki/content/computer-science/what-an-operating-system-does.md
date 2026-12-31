---
title: "What an Operating System Does"
slug: "what-an-operating-system-does"
section: "Computer Systems"
group: "Operating Systems"
order: 1009
icon: "🧭"
cover: "https://images.unsplash.com/photo-1611262588019-db6cc2032da3"
coverPosition: "50%"
---

<callout icon="🧭" color="blue_bg">
<b>The operating system shares one machine fairly between many programs and hides the messy hardware from all of them.</b>

- Programs never touch the disk or the network card themselves. They ask, and the <b>kernel</b> does it
- That request is a <b>system call</b>, and it is the border between your code and the machine
- Its main jobs: run programs, share memory, manage files and devices, keep programs apart
</callout>


<table-of-contents />

---

## In plain words

Think of a large hotel.

Guests (programs) want hot water, meals and a quiet room. They do not go down to the boiler or into the kitchen. They call <b>reception</b>. Reception decides who gets which room, makes sure one guest cannot walk into another's, orders food from the kitchen and stays polite when forty people call at once.

The operating system is the reception, the caretaker and the security guard together.

Where the comparison stops: a hotel can turn guests away when full. An operating system usually pretends there is more room than there is, by quietly moving things around: [Virtual Memory and Page Replacement](/wiki/computer-science/virtual-memory-and-page-replacement).

---

## Where it sits

![Programs ask, the kernel decides, the hardware does](cs-os-layers.svg)

- <b>Applications</b> are the programs you use.
- <b>System programs</b> come with the OS: the command line, file manager, settings, update tool.
- The <b>kernel</b> is the core. It is loaded first and stays in memory until you switch off. Only the kernel may talk to the hardware directly.
- <b>Drivers</b> are translators inside or beside the kernel, one for each kind of device.

People say "Linux" for the whole thing, but strictly Linux is a kernel. Ubuntu, Fedora and Android put different programs around it.

---

## What it does for you

| Job | What it means | Learn more |
| --- | --- | --- |
| Running programs | Load, start, pause and stop them, and clean up afterwards | [Processes](/wiki/computer-science/processes) |
| Sharing the CPU | Decide who runs next, many times a second | [CPU Scheduling](/wiki/computer-science/cpu-scheduling) |
| Sharing memory | Give each program its own space and take it back later | [Memory Management: Allocation, Paging and Segmentation](/wiki/computer-science/memory-management-allocation-paging-and-segmentation) |
| Files | Turn raw disk blocks into named files and folders with permissions | [Files and File Systems](/wiki/computer-science/files-and-file-systems) |
| Devices | Keep track of keyboards, disks and printers, and who is using them | [Input and Output: Polling, Interrupts and DMA](/wiki/computer-science/input-and-output-polling-interrupts-and-dma) |
| Communication | Let programs talk to each other, on one machine or across a network | [Processes](/wiki/computer-science/processes) |
| Networking | Connections, addresses, traffic in and out | [Ports, Sockets and Connection Pools](/wiki/computer-science/ports-sockets-and-connection-pools) |
| Protection | Passwords, permissions, keeping programs out of each other's memory | below |
| Handling errors | A crash in one program must not bring down the rest | below |
| Accounting | Record who used how much | `top`, `ps` |

---

## Two modes: why one bad program does not sink the ship

The CPU itself has two settings.

- <b>User mode:</b> your programs. Some instructions are forbidden, such as talking to devices or changing the memory map.
- <b>Kernel mode:</b> everything is allowed. Only the kernel runs here.

If a program in user mode tries something forbidden, the CPU stops it and calls the kernel. The kernel normally ends that program ("segmentation fault") and everyone else carries on.

### Crossing the border: the system call

![Flow diagram: Your program (user mode, Kernel (kernel mode, Disk](diagram:flow-942b03faf743.svg)

A few you use every day without noticing: `open`, `read`, `write`, `close` for files, `fork` and `execve` to start programs, `socket` and `connect` for networks, `mmap` for memory.

### Worked example: watch a program ask

`strace` is a Linux tool that prints every system call a program makes. Here is one tiny program.

```bash
command -v strace >/dev/null || apt-get install -y strace >/dev/null 2>&1
echo "hello" > note.txt
strace -e trace=openat,read,write cat note.txt 2>&1 >/dev/null | grep -A3 note.txt
```

Output:

```text
openat(AT_FDCWD, "note.txt", O_RDONLY)  = 3
read(3, "hello\n", 131072)              = 6
write(1, "hello\n", 6)                  = 6
read(3, "", 131072)                     = 0
```

Read it slowly: open the file and get the number 3, read from 3, write to 1 (the output), read again and get nothing, so the file is finished. The number is a <b>file descriptor</b>, a ticket the kernel gives you for an open file.

### Crossing costs something

Switching modes takes a fraction of a microsecond. That is nothing once and a lot a million times. It is why programs read in blocks and not one byte at a time.

```py
import os, time
data = os.urandom(200_000); open("d.bin", "wb").write(data)

def read_in(size):
    fd = os.open("d.bin", os.O_RDONLY); t = time.perf_counter(); calls = 0
    while os.read(fd, size): calls += 1
    os.close(fd); return calls, time.perf_counter() - t

for size in (1, 100, 64 * 1024):
    calls, secs = read_in(size)
    print(f"{size:>6} bytes at a time: {calls:>7} calls, {secs * 1000:8.3f} ms")
```

Output:

```text
     1 bytes at a time:  200000 calls,   60.949 ms
   100 bytes at a time:    2000 calls,    0.658 ms
 65536 bytes at a time:       4 calls,    0.025 ms
```

---

## Ways to build a kernel

| Style | Idea | Good | Bad | Examples |
| --- | --- | --- | --- | --- |
| Monolithic | Drivers, files and networking all inside the kernel | Fast, no border to cross | A driver bug can crash everything | Linux |
| Microkernel | Keep only the minimum inside, run the rest as normal programs | A failed driver can restart | More messages, more overhead | QNX, seL4, MINIX |
| Hybrid | A mix | A compromise | A compromise | Windows, macOS |

Linux softens its design with modules, pieces of kernel that can be loaded and removed while running.

### Switching on

Power on, the firmware (UEFI) checks the hardware, a boot loader puts the kernel in memory, the kernel finds the devices and starts the first program (on most Linux systems `systemd`), and that program starts everything else.

---

## Common mistakes

- <b>Calling the desktop the operating system.</b> Servers run without any graphics at all.
- <b>Thinking containers have their own OS kernel.</b> They share the kernel of the machine they run on: [Docker](/wiki/computer-science/docker).
- <b>Running everything as administrator (root).</b> It switches off most of the protection described above.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between the kernel and the operating system?

The kernel is the core that controls the hardware and runs in kernel mode. The operating system is the kernel plus the tools and libraries around it.
</toggle>

<toggle>
What is a system call?

A controlled request from a program to the kernel. The CPU switches to kernel mode, the kernel checks and does the work, then returns to user mode with a result.
</toggle>

<toggle>
Is calling a library function a system call?

Not always. `len()` never leaves your program. `print()` usually collects text in a buffer and makes one `write` call later.
</toggle>

<toggle>
How does the OS stop one program reading another's memory?

Each process has its own map of addresses. The CPU checks each access against that map, and anything outside it raises a fault that the kernel handles.
</toggle>

---

## Interview cheatsheet

- OS = share the machine, hide the hardware, keep programs apart.
- User mode asks, kernel mode does. The question is a system call.
- System calls cost time, so batch your reads and writes.
- Monolithic is fast, microkernel is fault-tolerant.

## Where this leads

- [Latency](/wiki/system-design/latency): system calls and waiting for devices are part of every request's time
- [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas): keeping customers apart on shared machines begins with what the kernel can isolate
- [Processes](/wiki/computer-science/processes): the next page to read

Sources: [fork manual](https://man7.org/linux/man-pages/man2/fork.2.html). The strace and timing examples were run on Linux.
