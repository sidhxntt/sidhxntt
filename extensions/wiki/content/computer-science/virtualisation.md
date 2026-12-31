---
title: "Virtualisation"
slug: "virtualisation"
section: "Cloud & DevOps"
group: "Cloud Basics"
order: 6004
icon: "🪞"
cover: "https://images.unsplash.com/photo-1503039153293-d4d2ba067754"
coverPosition: "50%"
---

<callout icon="🎭" color="purple_bg">
<b>Virtualisation is a convincing illusion: a program believes that it has a whole computer to itself.</b>

- <b>Hypervisor:</b> shares out one real computer among several complete systems. <b>Virtual machine:</b> one of them
- <b>Container:</b> not a computer of its own, but an ordinary process with blinkers on. Quicker, lighter, less separated
- Without virtualisation there would be no cloud
</callout>


<table-of-contents />

---

## In plain words

One large house, several families.

- <b>Virtual machines</b> are <b>terraced houses</b>: each has its own heating, its own kitchen, its own front door. If one burns, a thick wall protects the neighbour. But twelve houses need twelve heating systems.
- <b>Containers</b> are <b>flats</b> in one house: they share heating and pipes (the <b>kernel</b>). Many more fit in, and moving in is quick. But if the heating fails, everybody is cold.
- The <b>hypervisor</b> is the property developer who has built the walls.

Where the comparison stops: you cannot make a house twice the size at the press of a button, or copy it, or move it to another city while the family is having dinner. With a virtual machine you can do all three.

---

## Why was it invented?

Servers used to be used to perhaps 10%. One for mail, one for files, one for the website, because nobody wanted a fault in one to take the others down with it.

```py
servers = [("mail", 8), ("files", 12), ("web", 25), ("accounts", 5), ("test", 3), ("backup", 10), ("intranet", 7), ("print", 2)]
limit, hosts = 50, []                                      # fill one large machine to 50% at most
for name, need in sorted(servers, key=lambda s: -s[1]):
    h = next((h for h in hosts if sum(n for _, n in h) + need <= limit), None)
    if h is None: h = []; hosts.append(h)
    h.append((name, need))
print(f"before: {len(servers)} computers, {sum(n for _, n in servers) / len(servers):.0f}% used on average")
print(f"after:  {len(hosts)} computers"); [print("   ", sum(n for _, n in h), "%:", ", ".join(x for x, _ in h)) for h in hosts]
print("and with one in reserve, in case a machine fails:", len(hosts) + 1)
```

Output:

```text
before: 8 computers, 9% used on average
after:  2 computers
    50 %: web, files, backup, test
    22 %: mail, intranet, accounts, print
and with one in reserve, in case a machine fails: 3
```

This is <b>server consolidation</b>. Eight computers become two plus a spare.

---

## Hypervisors: two kinds

![Type 1, type 2 and containers](cs-hypervisors.svg)

| | <b>Type 1</b> ("bare metal") | <b>Type 2</b> ("hosted") |
| --- | --- | --- |
| Sits | Directly on the hardware | As a program on a normal operating system |
| Examples | VMware ESXi, Hyper-V, Xen, KVM | VirtualBox, VMware Workstation, Parallels |
| Where | Data centres, clouds | Your laptop |
| Speed | Almost like without | A little slower |

KVM is a borderline case: it turns the Linux kernel itself into a hypervisor. That is why it is usually counted as type 1. AWS uses a system called <b>Nitro</b>, which is based on KVM and moves most of the work to separate chips.

Processors have special instructions for it (Intel VT-x, AMD-V). That is why a virtual machine is only a few per cent slower today.

### What a virtual machine can do that a real one cannot

- <b>Snapshot:</b> keep the state, try something dangerous, go back
- <b>Clone:</b> the finished computer ten times over
- <b>Live migration:</b> move to another host while running
- <b>Resize</b>

---

## Containers: what is really behind them

A container is <b>not</b> a small computer. It is a normal process that Linux shows a limited view:

- <b>Namespaces:</b> what may it <b>see</b>? Its own process list, its own network, its own host name
- <b>Cgroups:</b> how much may it <b>use</b>? Processor and memory
- <b>Its own file system:</b> looks like a complete Linux, but is a folder

You can do it by hand, without Docker:

```bash
echo "outside: $(ls /proc | grep -c '^[0-9]') processes, kernel $(uname -r | cut -d. -f1-2)"
unshare --fork --pid --mount-proc --uts bash -c '
  hostname little-box
  echo "inside:  $(ls /proc | grep -c "^[0-9]") processes, my own number: $$, name: $(hostname), kernel $(uname -r | cut -d. -f1-2)"' 
[ "$(hostname)" != little-box ] && echo "outside the name has not changed"
```

Output:

```text
outside: 93 processes, kernel 6.18
inside:  4 processes, my own number: 1, name: little-box, kernel 6.18
outside the name has not changed
```

Inside, the process believes it is number 1 and almost alone. But the <b>kernel</b> is the same. That is the whole difference.

| | Virtual machine | Container |
| --- | --- | --- |
| Contains | Complete operating system with its own kernel | Only the program and its libraries |
| Size | Gigabytes | A few to some hundred megabytes |
| Start | Tens of seconds | Fractions of a second |
| Per computer | Tens | Hundreds |
| Separation | <b>Strong</b> (hardware) | Weaker (shared kernel) |
| Other operating system | Yes | No. Linux containers need a Linux kernel |
| Good for | Foreign, untrusted, old things | Your own services |

On a Mac or under Windows, Docker therefore quietly starts a small virtual machine with Linux.

And a third way: <b>micro virtual machines</b> (Firecracker). Reduced so far that they start in about an eighth of a second. AWS Lambda uses them, because there foreign code of thousands of customers runs side by side.

---

## What else can be virtualised?

The principle is always the same: put a layer in between that turns the real thing into a <b>pretended</b> one.

| Kind | Illusion | Example |
| --- | --- | --- |
| <b>Server, hardware</b> | Several computers | ESXi, KVM |
| <b>Operating system</b> | Several systems on one kernel | Docker, Podman |
| <b>Desktop</b> | Your desktop runs in the data centre | Citrix, Amazon WorkSpaces |
| <b>Application</b> | Program without installation | Microsoft App-V (older) |
| <b>Network</b> | Your own network, although all share the same cables | [VPC: Your Private Network](/wiki/computer-science/vpc-your-private-network), VMware NSX |
| <b>Storage</b> | Many disks look like one | SAN, LVM, [EBS and AMI: Disks and Machine Images](/wiki/computer-science/ebs-and-ami-disks-and-machine-images) |
| <b>Memory</b> | More memory than there is | [Virtual Memory and Page Replacement](/wiki/computer-science/virtual-memory-and-page-replacement) |
| <b>Data</b> | Several databases look like one | Denodo, Trino |

---

## What is not so nice

- <b>Noisy neighbour:</b> somebody next door is using everything, and you become slow.
- <b>Overbooking:</b> more is promised than exists, as with airlines.
- <b>One host, many victims:</b> if the hardware fails, all of them are gone. So spread them.
- <b>Breaking out:</b> rare, but there have been holes in hypervisors and container software. With containers more often, because the kernel is large.
- <b>VM sprawl:</b> nobody knows any more what the forty machines are for.

---

## Worked example: what would you take?

- <b>Try out an unknown program from the internet:</b> virtual machine, with a snapshot beforehand.
- <b>Twenty small services of your own:</b> containers.
- <b>Software that needs Windows Server 2012:</b> virtual machine.
- <b>Run code uploaded by strangers:</b> micro virtual machine.
- <b>Both:</b> the usual case in the cloud. Containers <b>inside</b> virtual machines. The machine separates customers, the container separates services.

---

## Common mistakes

- <b>"A container is a lightweight virtual machine."</b> A nice picture, but wrong when it comes to security.
- <b>Two copies for safety on the same host.</b>
- <b>Snapshot as a backup.</b> It usually lies on the same storage.
- <b>Giving every machine 16 processors.</b> Then they wait for each other. Less is often faster.

---

## Deep dive (interview Q&A)

<toggle>
What is a hypervisor?

The layer that divides a physical computer into virtual ones, assigns resources to them and separates them from each other.
</toggle>

<toggle>
What is the difference between type 1 and type 2?

Type 1 runs directly on the hardware, type 2 as a program on an existing operating system.
</toggle>

<toggle>
What is the difference between a container and a virtual machine?

A virtual machine has its own kernel and simulates hardware. A container shares the kernel with the host and is an isolated process.
</toggle>

<toggle>
How does Linux isolate containers?

With namespaces for what a process can see, and cgroups for what it may use. In addition there are restrictions on system calls.
</toggle>

<toggle>
Why does the cloud often run containers in virtual machines?

Because the shared kernel is not a sufficient boundary between different customers.
</toggle>

<toggle>
What is live migration?

Moving a running virtual machine to another host. Memory is copied while it is running, with a very short pause at the end.
</toggle>

---

## Interview cheatsheet

- VM = own kernel. Container = shared kernel.
- Type 1 = hardware. Type 2 = program.
- Namespace: see. Cgroup: use.
- Foreign code: VM or micro-VM.

## Where this leads

- [Docker](/wiki/computer-science/docker): containers in everyday life
- [EC2: Rented Computers](/wiki/computer-science/ec2-rented-computers): renting virtual machines
- [Processes](/wiki/computer-science/processes): what a container really is
- [Multi-Tenant SaaS](/wiki/system-design/multi-tenant-saas): separating customers

Sources: own runs on Linux (<code>unshare</code>) and in Python 3.13. The size and time figures in the comparison are usual orders of magnitude.
