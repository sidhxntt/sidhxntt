---
title: "Generative Image Models: GANs and Diffusion"
slug: "generative-image-models-gans-and-diffusion"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7046
icon: "🖌️"
cover: "https://images.unsplash.com/photo-1511512578047-dfb367046420"
coverPosition: "50%"
---

<callout icon="🎨" color="purple_bg">
<b>An image generator learns what pictures look like and then draws new ones out of pure noise.</b>

- <b>GAN:</b> a forger and a detective train each other
- <b>Diffusion:</b> a restorer learns to remove noise, step by step. Start with nothing but noise, and a picture appears
- Your text only steers the direction in which the noise is removed
</callout>


<table-of-contents />

---

## In plain words

<b>GAN.</b> A forger paints banknotes, a detective judges them. At first the forgeries are ridiculous. The detective says what gave them away, the forger improves, so the detective has to look more closely. After thousands of rounds the notes are so good that he can only guess.

<b>Diffusion.</b> A restorer practises like this: somebody sprinkles a little sand on a photograph, and she learns to say where the sand lies. Then more sand. Then still more. In the end she can do something strange: you give her a box of nothing but sand and say "there is a cat under there somewhere". She removes a little sand where it does not fit a cat, and again, and again. After fifty rounds there is a cat that never existed.

Where the comparison stops: the restorer uncovers something that was there. Here nothing was there. The picture arises only from what she knows about pictures.

---

## Why is this difficult?

A small picture of 512 × 512 pixels in colour has 786,432 numbers. Nearly all combinations look like television snow. Pictures that look like something are a tiny island in a gigantic ocean. A generator must find that island, and find a <b>different</b> place on it each time.

---

## GANs: two networks against each other

![Forger and detective](cs-gan-loop.svg)

- The <b>generator</b> turns random numbers into a picture.
- The <b>discriminator</b> sees real and forged pictures and says how likely each is to be real.
- The generator is trained so that the discriminator makes mistakes. The discriminator is trained to make none.

In the ideal end state the generator copies reality exactly, and the discriminator says 50% every time.

### Worked example: the smallest GAN there is

The "pictures" are single numbers here. Real ones lie around 4 with a spread of 1.25. The forger starts around 0:

```py
import numpy as np
rng = np.random.default_rng(0); a, b, w1, w2, c = 1.0, 0.0, 0.0, 0.0, 0.0            # forger: a*z + b. Detective: sigmoid(w1*x + w2*x*x + c)
sig = lambda x: 1 / (1 + np.exp(-np.clip(x, -30, 30))); D = lambda x: sig(w1 * x + w2 * x * x + c); lr = .02; n = 512
for step in range(1, 12001):
    real, z = rng.normal(4, 1.25, n), rng.normal(0, 1, n); fake = a * z + b
    er, ef = 1 - D(real), -D(fake); dec = 1e-2                                               # what the detective got wrong
    w1 += lr * (np.mean(er * real) + np.mean(ef * fake) - dec * w1); w2 += lr * .1 * (np.mean(er * real ** 2) + np.mean(ef * fake ** 2) - dec * w2); c += lr * (np.mean(er) + np.mean(ef) - dec * c)
    z = rng.normal(0, 1, n); fake = a * z + b; g = (1 - D(fake)) * (w1 + 2 * w2 * fake); a += lr * np.mean(g * z); b += lr * np.mean(g)
    if step in (1, 300, 1000, 3000, 6000, 12000): print(f"round {step:>5}: forgeries around {b:5.2f}, spread {abs(a):4.2f}, detective is right {(np.mean(D(real) > .5) + np.mean(D(fake) < .5)) / 2:.0%} of the time")
```

Output:

```text
round     1: forgeries around  0.00, spread 1.00, detective is right 73% of the time
round   300: forgeries around  1.46, spread 1.56, detective is right 83% of the time
round  1000: forgeries around  4.05, spread 1.05, detective is right 46% of the time
round  3000: forgeries around  4.31, spread 0.41, detective is right 54% of the time
round  6000: forgeries around  3.69, spread 1.62, detective is right 58% of the time
round 12000: forgeries around  4.00, spread 1.24, detective is right 50% of the time
```

The forgeries wander towards the real ones. They do not walk in a straight line, but overshoot and swing back. That is typical of GANs: nobody minimises an error here. Two opponents are chasing each other.

### Strengths and troubles

- <b>Quick:</b> one single pass gives the finished picture.
- <b>Unstable:</b> if one gets too strong, the other learns nothing any more.
- <b>Mode collapse:</b> the forger finds one single banknote that always gets through and paints only that one.

GANs dominated from 2014 to about 2021. Today they are used mainly where speed counts, for example for enlarging pictures.

---

## Diffusion: removing noise

<b>There</b> (easy, nothing to learn): add a little noise to a real picture, up to a thousand times, until only noise is left.

<b>Back</b> (this is what is learned): given a noisy picture, <b>which part is noise?</b> The network guesses it, and one subtracts part of it.

![Destroying is easy, the way back is learned](cs-diffusion-steps.svg)

The exercise is wonderfully simple. Take a picture, add known noise, let the network guess, compare. No opponent, no seesaw. That is why diffusion trains so reliably.

### Worked example: from noise to two islands

Our "pictures" are points here, and all the real ones lie in two small heaps. For such simple data one can calculate the ideal restorer exactly, without training:

```py
import numpy as np
rng = np.random.default_rng(0); centre = np.array([ [-3.0, 0.0], [3.0, 1.0] ]); width = .2; T = 60; keep = np.cumprod(1 - np.linspace(1e-3, .15, T))     # how much of the picture is left after t steps
def restorer(x, t):                                                     # best guess: which part of x is noise?
    s = keep[t]; m = np.sqrt(s) * centre; v = s * width ** 2 + 1 - s; d = x[:, None] - m; w = np.exp(-(d ** 2).sum(-1) / 2 / v); w /= w.sum(1, keepdims=True)
    return np.sqrt(1 - s) * (w[..., None] * d).sum(1) / v
def near(x): return np.mean(np.linalg.norm(x[:, None] - centre, axis=-1).min(1) < .6)
x = rng.normal(0, 1, (2000, 2)); print(f"start, pure noise:  {near(x):4.0%} on an island")
for t in range(T - 1, -1, -1):
    s, before = keep[t], keep[t - 1] if t else 1.0; e = restorer(x, t); picture = (x - np.sqrt(1 - s) * e) / np.sqrt(s); x = np.sqrt(before) * picture + np.sqrt(1 - before) * e
    if t in (40, 20, 10, 0): print(f"{T - t:>2} steps back:      {near(x):4.0%} on an island")
print(f"left island {np.mean(x[:, 0] < 0):.0%}, right island {np.mean(x[:, 0] > 0):.0%}, no two points equal: {len(np.unique(x.round(6), axis=0)) == 2000}")
```

Output:

```text
start, pure noise:    0% on an island
20 steps back:        2% on an island
40 steps back:       20% on an island
50 steps back:       65% on an island
60 steps back:       99% on an island
left island 51%, right island 49%, no two points equal: True
```

Out of 2,000 random points come 2,000 different "pictures", divided between both heaps. Nothing collapsed.

---

## How does the text get in?

1. A text model turns "a cat in a space suit, watercolour" into numbers.
2. In every step the restorer sees those numbers too, by way of attention: [Attention and Transformers](/wiki/computer-science/attention-and-transformers).
3. <b>Guidance:</b> one calculates each step twice, with and without the text, and exaggerates the difference. A high value follows the text more strictly and looks harsher. A low one gives more freedom.

### Latent diffusion: working in small

Removing noise from 786,432 numbers fifty times is expensive. So a separate network squeezes the picture together beforehand, to about 1/48 of the numbers. Everything happens in this small space, and at the very end it is unpacked. That is the idea behind <b>Stable Diffusion</b>. The squeezer is an autoencoder: [Autoencoders](/wiki/computer-science/autoencoders).

Newer models often use a transformer as the restorer instead of a picture network, and take straighter paths (flow matching), so that 4 to 30 steps suffice.

---

## Side by side

| | GAN | Diffusion | Autoregressive |
| --- | --- | --- | --- |
| Idea | Two opponents | Remove noise | Piece by piece, like text |
| Training | Tricky | Stable | Stable |
| Speed | One pass | Several to fifty passes | Slow, many pieces |
| Variety | Prone to collapse | High | High |
| Also for | Enlarging | Sound, video, proteins | Text and pictures in one model |

---

## What else can be done with it

- <b>Repairing or replacing parts</b> (inpainting): only make noise in the marked area.
- <b>Picture to picture:</b> add only half the noise, then take it away with a new text.
- <b>Control</b> by a pose, edges or depth.
- <b>Your own style or product</b> with a few pictures and LoRA: [Fine-Tuning and LoRA](/wiki/computer-science/fine-tuning-and-lora).

---

## Honest limits

- <b>Text, hands, exact counts</b> have become much better, but remain weak points.
- <b>Prejudices:</b> ask for "a boss", and see who appears. The model draws the average of its training data.
- <b>Copyright:</b> whether training with other people's pictures is allowed is being argued about in courts, with different answers in different countries.
- <b>Forged pictures of real people.</b> Never without consent. Marks such as C2PA (origin data in the file) and invisible watermarks help a little, but can be lost.

---

## Common mistakes

- <b>"It puts together pieces of pictures from a database."</b> There is no database in it. (Some pictures that appeared very often in training can nevertheless come out nearly unchanged.)
- <b>More steps = better.</b> After a certain point hardly anything changes.
- <b>Turning up guidance to the maximum.</b> Colours become garish and shapes stiff.

---

## Deep dive (interview Q&A)

<toggle>
How does a GAN work?

A generator makes samples from random numbers, a discriminator tells real from generated. They are trained against each other until the discriminator can only guess.
</toggle>

<toggle>
What is mode collapse?

The generator produces only a few variants, because they fool the discriminator, and loses the variety of the real data.
</toggle>

<toggle>
What does a diffusion model learn?

To predict the noise in a noisy picture. From pure noise it then produces a picture step by step.
</toggle>

<toggle>
Why is diffusion easier to train than a GAN?

It has a clear goal with a simple error to minimise. There is no opponent whose strength has to be balanced.
</toggle>

<toggle>
What is latent diffusion?

The process takes place in the compressed space of an autoencoder instead of on the pixels. That saves a great deal of computing time.
</toggle>

---

## Interview cheatsheet

- GAN: forger, detective, one step, unstable.
- Diffusion: there with noise, back with a network.
- Guidance: how strictly the text counts.
- Latent: squeeze first, then calculate.
- Consent, origin, bias.

## Where this leads

- [Autoencoders](/wiki/computer-science/autoencoders): the squeezer
- [AI Safety Basics](/wiki/computer-science/ai-safety-basics): misuse and labelling
- [Blob/Object Storage](/wiki/system-design/blob-object-storage): where millions of pictures are kept

Sources: [GAN paper](https://arxiv.org/abs/1406.2661), [Diffusion paper](https://arxiv.org/abs/2006.11239). The programs were run in Python with NumPy. They work with numbers and points, not with real pictures.
