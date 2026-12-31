---
title: "The Physical Layer: Bits on a Wire"
slug: "the-physical-layer-bits-on-a-wire"
section: "Networks & Security"
group: "Network Basics"
order: 3003
icon: "🔦"
cover: "https://images.unsplash.com/photo-1618143416214-16501f28d943"
coverPosition: "50%"
---

<callout icon="🔦" color="blue_bg">
<b>At the very bottom, a network is only this: something at one end changes, and somebody at the other end notices. Voltage, light, or radio waves.</b>

- <b>Coding:</b> how do 0 and 1 become a signal? <b>Modulation:</b> how do you put them onto a wave?
- <b>Capacity</b> has a hard limit. It depends on the bandwidth and on the noise, not on your talent
- Signals get weaker, blur and pick up noise on the way. All the technology is a struggle against that
</callout>


<table-of-contents />

---

## In plain words

Two children on two hills, at night, each with a torch.

- <b>On = 1, off = 0.</b> That is the <b>code</b>. They must agree on it beforehand.
- <b>How quickly?</b> One flash per second. If one of them is faster than the other can look, everything becomes mush.
- <b>Fog:</b> the light arrives weaker (<b>attenuation</b>). A passing car flashes in between (<b>noise</b>).
- <b>More at once:</b> use brightness as well: off, dim, medium, bright. That is two bits per flash. But in fog "dim" and "medium" look the same.
- <b>Several pairs of children:</b> one with red light, one with green light. They do not disturb each other (<b>multiplexing</b>).

Everything on this page is already contained in that: Wi-Fi, fibre and mobile phones are very fast torches.

Where the comparison stops: children see single flashes. A fibre carries billions of them per second, and in the sea cable one flash is already on its way while thousands of others are still travelling.

---

## Two kinds of signal, four ways to combine

- <b>Analogue:</b> any value in between, like your voice or a thermometer.
- <b>Digital:</b> only certain steps, like a light switch.

The <b>data</b> can be one or the other, and so can the <b>signal</b> on the line:

| Data → signal | Method | Where |
| --- | --- | --- |
| Digital → digital | <b>Line coding</b> | Network cable, USB |
| Analogue → digital | <b>Sampling</b> (PCM) | Microphone, telephone, music |
| Digital → analogue | <b>Keying</b> (ASK, FSK, PSK, QAM) | Wi-Fi, mobile phone, cable modem |
| Analogue → analogue | <b>Modulation</b> (AM, FM) | Old radio |

---

## Digital → digital: line coding

The simplest idea: voltage on = 1, off = 0 (<b>unipolar</b>). It has two weaknesses. With "00000000" nothing at all happens on the line, and the receiver no longer knows how many zeros there were. And on average there is always a voltage on the wire, which wastes energy and does not get through certain components.

![The same eight bits, three codes](cs-line-codes.svg)

```py
bits = "01001101"
def unipolar(b): return [1 if x == "1" else 0 for x in b]
def bipolar(b):                                              # every 1 the other way round from the last
    out, sign = [], 1
    for x in b:
        out.append(sign if x == "1" else 0); sign = -sign if x == "1" else sign
    return out
def manchester(b): return [v for x in b for v in ((-1, 1) if x == "1" else (1, -1))]      # always a change in the middle
for f in (unipolar, bipolar, manchester):
    s = f(bits); longest = max(len(r) for r in "".join("=" if i and s[i] == s[i - 1] else "|=" for i in range(len(s))).split("|"))
    print(f"{f.__name__:<11}{s}  average {sum(s) / len(s):+.2f}, longest without a change: {longest}")
print("eight zeros, bipolar:   ", bipolar("00000000")); print("eight zeros, manchester:", manchester("00000000")[:8], "...")
```

Output:

```text
unipolar   [0, 1, 0, 0, 1, 1, 0, 1]  average +0.50, longest without a change: 2
bipolar    [0, 1, 0, 0, -1, 1, 0, -1]  average +0.00, longest without a change: 2
manchester [1, -1, -1, 1, 1, -1, 1, -1, -1, 1, -1, 1, 1, -1, -1, 1]  average +0.00, longest without a change: 2
eight zeros, bipolar:    [0, 0, 0, 0, 0, 0, 0, 0]
eight zeros, manchester: [1, -1, 1, -1, 1, -1, 1, -1] ...
```

- <b>Bipolar:</b> the average is about zero, and two pulses in a row in the same direction can only be an error. But many zeros are still silence.
- <b>Manchester:</b> at least one change per bit, so the receiver can set its clock by it. The price: twice as many changes. That was the old 10 Mbit Ethernet.
- <b>Block coding</b> solves the same problem more cheaply: 4 bits are replaced by 5 chosen ones, in which there are never many equal ones in a row.

---

## Analogue → digital: sampling

1. <b>Sampling:</b> measure at fixed intervals.
2. <b>Quantising:</b> round to the nearest step.
3. <b>Encoding:</b> write down the number of the step in binary.

```py
import math
steps = 8
wave = [math.sin(2 * math.pi * t / 12) for t in range(12)]                   # 12 measurements of one wave
codes = [round((x + 1) / 2 * (steps - 1)) for x in wave]
back = [c / (steps - 1) * 2 - 1 for c in codes]
print("measured:", " ".join(f"{x:5.2f}" for x in wave)); print("step:    ", " ".join(f"{c:5d}" for c in codes)); print("binary:  ", " ".join(f"  {c:03b}" for c in codes))
print(f"largest rounding error: {max(abs(a - b) for a, b in zip(wave, back)):.2f}")
for name, rate, bits, ch in (("telephone", 8000, 8, 1), ("audio CD", 44100, 16, 2)): print(f"{name}: {rate} x {bits} bits x {ch} = {rate * bits * ch / 1000:,.1f} kbit/s")

f = lambda hz, t: round(math.sin(2 * math.pi * hz * t), 6)
print("measured 8 times per second, 1 Hz and 9 Hz look the same:", all(f(1, i / 8) == f(9, i / 8) for i in range(20)))
```

Output:

```text
measured:  0.00  0.50  0.87  1.00  0.87  0.50  0.00 -0.50 -0.87 -1.00 -0.87 -0.50
step:         4     5     7     7     7     5     4     2     0     0     0     2
binary:     100   101   111   111   111   101   100   010   000   000   000   010
largest rounding error: 0.14
telephone: 8000 x 8 bits x 1 = 64.0 kbit/s
audio CD: 44100 x 16 bits x 2 = 1,411.2 kbit/s
measured 8 times per second, 1 Hz and 9 Hz look the same: True
```

The last line is the important one: if you measure too rarely, a fast wave looks like a slow one. (Wheels that turn backwards in films are the same thing.) The rule: measure <b>more than twice as often</b> as the highest frequency. We hear up to about 20,000 Hz, that is why a CD has 44,100 measurements.

![From a wave to numbers](cs-pcm.svg)

---

## Onto a wave: modulation

A radio wave does not know 0 and 1. It just oscillates. You can change three things: its <b>height</b>, its <b>speed</b>, and its <b>starting point</b>.

![Three ways to put 1 0 1 1 0 onto a wave](cs-modulation.svg)

| | Changes | Remark |
| --- | --- | --- |
| <b>ASK</b> (amplitude) | Height | Simple, sensitive to noise. Also in fibre: light on or off |
| <b>FSK</b> (frequency) | Speed | Robust, but needs room. Bluetooth in its basic form |
| <b>PSK</b> (phase) | Starting point | Robust |
| <b>QAM</b> | Height <b>and</b> phase together | Wi-Fi, 4G, 5G, cable: many bits per step |

With radio it is the same with <b>continuous</b> data: <b>AM</b> changes the height in time with the music, <b>FM</b> the frequency. FM sounds better, because noise mainly changes the height.

With QAM a wave has for example 256 recognisable states. That is 8 bits at once. Near the router your Wi-Fi uses many states, further away fewer. That is why it gets slower with distance, instead of stopping at once.

---

## How much gets through?

Two old and still valid laws:

- <b>Nyquist</b> (without noise): 2 × bandwidth × log₂(steps)
- <b>Shannon</b> (with noise): bandwidth × log₂(1 + signal/noise). <b>Nobody</b> gets past this

```py
from math import log2
def shannon(hz, db): return hz * log2(1 + 10 ** (db / 10))
print(f"old telephone line, 3,100 Hz, 35 dB: {shannon(3100, 35) / 1e3:5.1f} kbit/s")
for db in (10, 20, 30, 40): print(f"Wi-Fi channel, 80 MHz, {db} dB above the noise: {shannon(80e6, db) / 1e6:5.0f} Mbit/s")
print(f"twice as many hertz: {shannon(160e6, 20) / shannon(80e6, 20):.1f} x as fast | twice the transmitting power (+3 dB): {shannon(80e6, 23) / shannon(80e6, 20):.2f} x")
```

Output:

```text
old telephone line, 3,100 Hz, 35 dB:  36.0 kbit/s
Wi-Fi channel, 80 MHz, 10 dB above the noise:   277 Mbit/s
Wi-Fi channel, 80 MHz, 20 dB above the noise:   533 Mbit/s
Wi-Fi channel, 80 MHz, 30 dB above the noise:   797 Mbit/s
Wi-Fi channel, 80 MHz, 40 dB above the noise:  1063 Mbit/s
twice as many hertz: 2.0 x as fast | twice the transmitting power (+3 dB): 1.15 x
```

So more power hardly helps. More <b>bandwidth</b> helps a lot. This explains why everybody is fighting over free frequencies, and why modems over a purely analogue telephone line ended at 33.6 kbit/s.

Careful: here bandwidth means <b>hertz</b>. In everyday speech the word means bits per second: [Latency, Bandwidth and Timeouts](/wiki/computer-science/latency-bandwidth-and-timeouts).

### What damages the signal

| | What happens | Against it |
| --- | --- | --- |
| <b>Attenuation</b> | Becomes weaker with distance | Amplifiers, repeaters |
| <b>Dispersion</b> | Pulses spread and run into each other | Thinner fibres, slower speed |
| <b>Delay distortion</b> | Different frequencies arrive at different times | Equalisers |
| <b>Noise</b> | Something foreign is added | Twisting, shielding, error checks |

---

## Several on one line: multiplexing

![Three ways of sharing one line](cs-multiplexing.svg)

- <b>By frequency</b> (FDM): each has their own band. Radio stations.
- <b>By time</b> (TDM): each takes a turn. Old telephone exchanges.
- <b>By colour of the light</b> (WDM): dozens of colours in one glass fibre. The sea cables.
- <b>By code</b> (CDM): all talk at once, each in "their own language". GPS, 3G.

A <b>multiplexer</b> joins, a <b>demultiplexer</b> separates again.

---

## How do you get through? Three kinds of switching

| | Circuit switching | Message switching | Packet switching |
| --- | --- | --- | --- |
| Idea | A line is reserved for you | The whole message goes from station to station and is stored there | Cut into small pieces, each finds its own way |
| Example | Old telephone | Telegram | <b>Internet</b> |
| If you are silent | The line is wasted | | Others use it |
| Delay | Constant | Large | Varies |
| When full | "Engaged" | Queue | Slower, packets get lost |

```py
size, speed, hops, packet = 8_000_000, 100e6, 4, 12_000               # bits, bit/s, lines, bits per packet
whole = hops * size / speed
pieces = size / speed + (hops - 1) * packet / speed
print(f"8 Mbit over 4 lines of 100 Mbit/s: as one message {whole * 1000:.0f} ms, as packets {pieces * 1000:.1f} ms")
```

Output:

```text
8 Mbit over 4 lines of 100 Mbit/s: as one message 320 ms, as packets 80.4 ms
```

With packets the second station already forwards the beginning while the end is still on its way. That is one reason why the internet won.

---

## Cables and air

| Medium | How far, how fast | Typical |
| --- | --- | --- |
| <b>Twisted pair</b> (UTP) | 100 m, up to 10 Gbit/s | Office, home. Twisting cancels interference |
| <b>Coaxial</b> | Hundreds of metres | Cable TV |
| <b>Fibre, multi-mode</b> | Hundreds of metres | Within a data centre |
| <b>Fibre, single-mode</b> | Tens of kilometres without an amplifier | Between cities, under the sea |
| <b>Power line</b> | Within the house | When there is nothing else |
| <b>Magnetic media</b> | Unlimited, by lorry | Backup tapes, really |

The last one is no joke. A lorry full of disks has an enormous bandwidth and a terrible latency. Cloud providers have lent out suitcases full of disks for exactly this purpose.

| Radio | Wavelength | Behaviour |
| --- | --- | --- |
| <b>Radio waves</b> | Metres and longer | Go through walls, far |
| <b>Microwaves</b> | Centimetres | Straight on, need a clear view. Wi-Fi, satellites, mobile phones |
| <b>Infrared</b> | Thousandths of a millimetre | Not through walls. Remote control |
| <b>Visible light</b> | Shorter still | Fibre uses infrared, by the way, not visible light |

The higher the frequency, the more data and the worse the range. That is why your 2.4 GHz Wi-Fi reaches the garden and the 6 GHz one does not.

### Serial or parallel?

Eight wires side by side (<b>parallel</b>) sound faster than one (<b>serial</b>). At high speed it is the other way round: the eight bits no longer arrive at exactly the same time. That is why USB, SATA and PCI Express are serial, and simply use several independent lanes.

- <b>Asynchronous:</b> each byte with a start and stop bit. Simple, 20% extra.
- <b>Synchronous:</b> long blocks, with a common clock.

---

## Worked example: which cable?

A company with three buildings:

- <b>Within an office, 60 m:</b> twisted pair Cat 6A. Cheap, and it can power telephones and cameras as well.
- <b>Between the buildings, 400 m:</b> fibre. Twisted pair ends at 100 m. In addition, fibre does not conduct lightning.
- <b>Warehouse with moving forklifts:</b> Wi-Fi on 5 GHz with several access points.
- <b>Second location, 30 km away:</b> rent a line from a provider.

---

## Common mistakes

- <b>Confusing megabit and megabyte.</b> 100 Mbit/s are 12.5 megabytes per second.
- <b>"Fibre is faster because light is faster."</b> Signals in copper are about as quick. Fibre has more <b>bandwidth</b> and less loss.
- <b>Fighting weak Wi-Fi with more power.</b> A second access point brings more.
- <b>Bandwidth = latency.</b> A thick pipe does not make the way shorter.

---

## Deep dive (interview Q&A)

<toggle>
What does the physical layer do?

It transmits bits as signals over a medium: it defines voltages, frequencies, plugs, cables and speeds. It knows neither addresses nor errors.
</toggle>

<toggle>
What is the difference between Nyquist and Shannon?

Nyquist gives the maximum rate of a channel without noise for a given number of steps. Shannon gives the absolute limit with noise, no matter how many steps.
</toggle>

<toggle>
Why more than twice the highest frequency when sampling?

Otherwise higher frequencies appear as wrong, lower ones (aliasing), and that can no longer be repaired afterwards.
</toggle>

<toggle>
What is the difference between circuit switching and packet switching?

Circuit: a reserved path with constant quality, wasteful with pauses. Packet: pieces share the lines, better use, varying delay.
</toggle>

<toggle>
What is Manchester coding for?

Each bit contains a change of level, so that the receiver can recover the clock from the signal.
</toggle>

<toggle>
Why do people use serial connections at high speeds?

With parallel lines the bits arrive with small differences in time (skew). Serial lanes avoid that and can be clocked much higher.
</toggle>

---

## Interview cheatsheet

- Code, modulate, multiplex.
- Shannon: B × log₂(1 + S/N).
- Sampling: more than twice.
- Fibre: far. Copper: 100 m.
- Internet = packet switching.

## Where this leads

- [The Data Link Layer: Frames, MAC Addresses and Error Checks](/wiki/computer-science/the-data-link-layer-frames-mac-addresses-and-error-checks): who deals with the errors?
- [Latency, Bandwidth and Timeouts](/wiki/computer-science/latency-bandwidth-and-timeouts): bandwidth and delay in practice
- [Throughput](/wiki/system-design/throughput): the same question for whole systems
- [Multi-Region & Disaster Recovery](/wiki/system-design/multi-region-disaster-recovery): what distance means

Sources: own calculations in Python 3.13. The figures on cables are usual guide values.
