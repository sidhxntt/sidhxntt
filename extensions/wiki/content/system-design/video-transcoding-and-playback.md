---
title: "Video Transcoding and Playback"
slug: "video-transcoding-and-playback"
section: "Domain Knowledge"
group: "Media Systems"
order: 3023
icon: "📷"
cover: "/wiki/covers/rijksmuseum-jan-lievens-1627.jpg"
coverPosition: "60%"
---

<callout icon="🎬" color="pink_bg">
**Make several versions of each film, cut them into short pieces, and let the player choose anew for each piece.**

- Ten seconds uncompressed: 933 MB. As a stream: 6 MB
- First rule of the player: do not stop
- Delivering costs more than calculating, so better packing pays off
</callout>

<table-of-contents />

---

## In plain words

You write a letter and want everyone to be able to read it: large print for grandma, a short version for people in a hurry, and a translation. So you prepare **several versions**, and everyone takes the one that suits them.

A film on the internet is the same. A television with a fast line wants 4K. A phone on the train wants something small. And because the train goes through a tunnel, the phone has to be able to change to a smaller version **in the middle of the film**, without anyone noticing much.

- Making the versions is called **transcoding**
- Changing between them is called **adaptive bitrate streaming**

---

## Why films must be compressed

One second of Full HD is 30 pictures with 2 million dots each. I had a test film of 10 seconds made:

| 10 seconds, 1080p, 30 pictures per second | Size |
| --- | --- |
| Uncompressed | 933 MB |
| As a normal stream (5 Mbit/s) | 6.3 MB |

**150 times smaller.** How is that possible?

- **Most of it does not change** from one picture to the next. So only the differences are stored: "the ball has moved 5 dots to the right"
- **Now and then a complete picture** (*keyframe*). Only there can you start playing
- **Leave out what the eye hardly sees,** such as fine differences in dark areas

The method is called a **codec**.

---

## Four things decide

| | What | Example |
| --- | --- | --- |
| **Resolution** | How many dots | 1920 x 1080, 3840 x 2160 (4K) |
| **Bit rate** | How much data per second | 5 Mbit/s |
| **Pictures per second** | How smooth | 24 for films, 60 for sports and games |
| **Codec** | How cleverly it is packed | H.264, H.265, AV1 |

**The bit rate decides on quality and cost,** not the resolution. 1080p with too little data looks worse than a good 720p.

### Codecs

| | Plays on | Size | Effort for making |
| --- | --- | --- | --- |
| **H.264** | Practically everything | Large | Little |
| **H.265 (HEVC)** | Many devices, licences are complicated | Smaller | More |
| **AV1** | Newer devices, free of licences | Smallest | A great deal |

My test film in 720p, with roughly the same measured quality (similarity 0.98 and 0.97 out of 1):

| | Size | Time for making |
| --- | --- | --- |
| H.264 | 4.0 MB | 5 s |
| H.265 | 1.3 MB | 17 s |

It was an artificial picture that suits H.265 particularly well. With real films people expect about a third to a half less. But the direction is always the same: **more computing once, less data with each viewer.** For a film with ten viewers it is not worth it, for one with ten million it is.

---

## The ladder

From each uploaded film several versions are made:

```bash
ffmpeg -i upload.mp4 -vf scale=-2:720 -c:v libx264 -b:v 2500k -maxrate 2500k -bufsize 2500k \
       -g 60 -keyint_min 60 -sc_threshold 0  720.mp4
```

| Version | Bit rate | 10 seconds, really made | For |
| --- | --- | --- | --- |
| 1080p | 5 Mbit/s | 6.3 MB | Computer, television |
| 720p | 2.5 | 3.2 MB | Phone in the wifi |
| 480p | 1 | 1.2 MB | On the move |
| 360p | 0.5 | 0.6 MB | Bad line |

`-g 60` means: a complete picture exactly every 60 pictures, in **all** versions at the same place. Only so can the player change over there.

A clever addition: a cartoon needs much less data than a football match. Large companies therefore calculate an **own ladder for each film** or even each scene.

---

## Cutting into pieces

Each version is cut into short pieces, 2 to 6 seconds long. A list says what there is:

```txt
#EXTM3U
#EXT-X-TARGETDURATION:2
#EXTINF:2.000000,
7200.ts
#EXTINF:2.000000,
7201.ts
...
```

(That is the real output of `ffmpeg` for my film. The format is called **HLS**. The other widespread one is **DASH**.)

And a second list above it names the versions. The player fetches both, and then **one piece after the other, as completely normal files over HTTP.** No special server is needed, and every CDN can do it. That is the reason why this method has won.

![The player chooses anew for each piece](sd-video-switch.svg)

### How does the player decide?

- How quickly did the last pieces arrive?
- How many seconds do I have in reserve (*buffer*)?

```python
LADDER = [0.5, 1, 2.5, 5]                                   # Mbit/s
line = [8, 8, 8, 8, 1.5, 1.2, 0.9, 1.5, 6, 8, 8, 8]         # what the network really gives, per piece
PIECE = 4                                                   # seconds

for clever in (False, True):
    buffer, guess, stopped, choice = 0.0, 2.0, 0.0, []
    for real in line:
        # clever: even if the line suddenly drops to a quarter, my reserve must be enough
        fits = [r for r in LADDER if r <= guess and r * PIECE / (guess / 4) <= buffer]
        rate = max(fits, default=LADDER[0]) if clever else LADDER[-1]
        load = rate * PIECE / real                          # seconds to fetch this piece
        if choice:                                          # playing has begun
            stopped += max(0, load - buffer)
        buffer = max(0, buffer - load) + PIECE
        guess = 0.5 * guess + 0.5 * real
        choice.append(rate)
    print("adapts:   " if clever else "always 5: ", choice, f"| picture stood still for {stopped:.1f} s")
```

```txt
always 5:  [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] | picture stood still for 45.1 s
adapts:    [0.5, 1, 2.5, 2.5, 5, 1, 0.5, 0.5, 0.5, 2.5, 5, 5] | picture stood still for 0.3 s
```

**The first aim is always: do not stop.** People forgive a blurred picture for a few seconds, but not the turning circle.

---

## From uploading to watching

![Flow diagram: Upload, Object storage, Cut into pieces, Queue, Worker 1080p, Worker 720p, Worker 360p, Lists + check, CDN](diagram:flow-065fb125f6fa.svg)

- **In parallel:** cut the film into scenes first, and many machines each work on one. An hour of film is finished in minutes instead of hours
- **The small version first:** so it can be watched soon, and the good ones follow
- **If a machine fails,** only its piece is done again
- **Cheap machines** that the provider may take away at any time (*spot*) are ideal for this, because repeating does no harm

More: [YouTube System Design](/wiki/system-design/youtube-system-design).

---

## Getting it to people

A film is large and is watched by many: a perfect case for a **CDN**. And a small part of all films makes up most of the views.

Netflix went a step further and places its **own boxes with the internet providers** (*Open Connect*). At night, when little is going on, they are filled with what will probably be watched tomorrow. In the evening the film then only travels a few kilometres.

For most companies: an ordinary CDN. For large ones: two, in case one fails.

### A calculation

1 million people watch at the same time with 5 Mbit/s: that is **5 Tbit/s**. No single data centre does that. And one hour is 2.25 GB per person. So delivery, not calculating, is the largest item on the bill, and that explains why better codecs are worth so much effort.

---

## Live

The same with a hurry: cut, encode, deliver while it is happening. With pieces of 6 seconds and three in reserve you are 20 to 30 seconds behind. The neighbours cheer earlier.

- **Smaller parts** (*low latency* HLS): 2 to 5 seconds
- **WebRTC:** under one second. For video calls, not for a million viewers

---

## Common mistakes

- Keyframes at different places in the versions. Then changing over does not work
- Making all versions in all codecs for every film, although most are hardly watched
- Choosing by resolution instead of by line
- Letting the film pass through your own web server

---

## Deep dive (interview Q&A)

<toggle>
Do I have to make all versions beforehand?

No. For most platforms 360p and 720p in H.264 for everything, and the rest only when a film is watched more often. AV1 only for the most popular ones. That saves a great deal of computing time.
</toggle>

<toggle>
How do you protect films from being copied?

The pieces are encrypted, and the player gets the key only after a check (*DRM*: Widevine, FairPlay, PlayReady). In addition signed addresses with an expiry. Neither is perfect, somebody can always film the screen. But for most rights owners it is a condition.
</toggle>

<toggle>
How does jumping to minute 47 work?

The player looks in the list for the piece that contains 47:00, fetches this one, and begins there. That is why there must be a complete picture at the start of each piece. Shorter pieces make jumping more exact, but more requests.
</toggle>

---

## Interview cheatsheet

- Several versions, cut into pieces, a list, normal HTTP
- The player decides for each piece: first do not stop, then beautiful
- Codec: compute once, save with each viewer
- Queue with many workers, small version first
- CDN, and say the bandwidth: viewers x bit rate

Measurements: own run with ffmpeg and an artificial test film, 2 processors
