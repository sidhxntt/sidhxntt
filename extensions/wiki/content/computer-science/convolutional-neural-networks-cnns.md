---
title: "Convolutional Neural Networks (CNNs)"
slug: "convolutional-neural-networks-cnns"
section: "Machine Learning & AI"
group: "Deep Learning"
order: 7031
icon: "👁️"
cover: "https://images.unsplash.com/photo-1763186711084-0bf81d9ffe0e"
coverPosition: "50%"
---

<callout icon="👁️" color="orange_bg">
<b>A CNN looks at a picture through a small window that slides across it. The same window everywhere: whoever can recognise an eye at the top left can do it at the bottom right too.</b>

- <b>Convolution:</b> a small pattern of numbers is laid over every spot. How well does it fit?
- <b>Pooling:</b> make it smaller, keep the strongest
- First layers see edges, later ones eyes, wheels, faces
</callout>


<table-of-contents />

---

## In plain words

You are looking for a small cat in a huge picture puzzle. You do not stare at the whole sheet at once. You take a piece of cardboard with a small hole and slide it across, row by row. At each spot you ask: "Does this look like a cat's ear?" You make a cross on a second sheet wherever it does.

Then you do the same with a hole for whiskers. And in the end you look at the sheets with the crosses: where ears, whiskers and tail are close together, there is the cat.

Where the comparison stops: you know what an ear looks like. The network learns by itself which small patterns are worth looking for.

---

## Why not an ordinary network?

```py
img = 224 * 224 * 3; print(f"ordinary layer with 64 neurons: {img * 64 + 64:>10,} weights"); print(f"64 windows of 3 x 3:            {3 * 3 * 3 * 64 + 64:>10,} weights")
```

Output:

```text
ordinary layer with 64 neurons:  9,633,856 weights
64 windows of 3 x 3:                 1,792 weights
```

Two ideas save nearly everything:

1. <b>Look locally:</b> neighbouring pixels belong together, distant ones usually do not.
2. <b>Share weights:</b> the same window is used everywhere.

And a gift on top: if the cat moves ten pixels to the right, the crosses move along with it. An ordinary network would have to learn the cat anew at each spot.

---

## Convolution

A small table of numbers, the <b>kernel</b> (or filter), for example 3 × 3, is laid over the picture. Multiply number by number, add up, write the result down. Then move one along.

![One step of the window](cs-convolution-step.svg)

```py
import numpy as np
def conv(img, k, stride=1, pad=0):
    img = np.pad(img, pad); h = k.shape[0]; n = (img.shape[0] - h) // stride + 1
    return np.array([[(img[i * stride:i * stride + h, j * stride:j * stride + h] * k).sum() for j in range(n)] for i in range(n)])
img = np.zeros((8, 8)); img[2:6, 2:6] = 1; show = lambda a: "\n".join(" ".join(f"{int(v):>2}" for v in r) for r in a)
print("picture: a white square"); print(show(img)); print("\nkernel 'bright to the right of dark' answers:"); print(show(conv(img, np.array([[-1, 0, 1]] * 3))))
```

Output:

```text
picture: a white square
 0  0  0  0  0  0  0  0
 0  0  0  0  0  0  0  0
 0  0  1  1  1  1  0  0
 0  0  1  1  1  1  0  0
 0  0  1  1  1  1  0  0
 0  0  1  1  1  1  0  0
 0  0  0  0  0  0  0  0
 0  0  0  0  0  0  0  0

kernel 'bright to the right of dark' answers:
 1  1  0  0 -1 -1
 2  2  0  0 -2 -2
 3  3  0  0 -3 -3
 3  3  0  0 -3 -3
 2  2  0  0 -2 -2
 1  1  0  0 -1 -1
```

Plus where the left edge is, minus at the right edge, zero everywhere else. So this kernel finds vertical edges. In a CNN nobody writes down these nine numbers. They are <b>learned</b>, like all weights: [Neural Networks](/wiki/computer-science/neural-networks).

### Padding and stride

- <b>Padding:</b> put a border of zeros around the picture. Without it, it shrinks with each layer and the edge is looked at less often. "valid" = no border, "same" = just enough to keep the size.
- <b>Stride:</b> how far does the window jump? 2 halves the size.

<b>New size = (old + 2 · padding − kernel) ÷ stride + 1</b>, rounded down

```py
size = lambda n, k, p, s: (n + 2 * p - k) // s + 1
for n, k, p, s, t in ((32, 3, 0, 1, "valid: shrinks"), (32, 3, 1, 1, "same: stays"), (32, 3, 1, 2, "stride 2: half"), (224, 7, 3, 2, "first layer of ResNet")): print(f"{n:>3} pixels, kernel {k}, padding {p}, stride {s} -> {size(n, k, p, s):>3}   {t}")
```

Output:

```text
 32 pixels, kernel 3, padding 0, stride 1 ->  30   valid: shrinks
 32 pixels, kernel 3, padding 1, stride 1 ->  32   same: stays
 32 pixels, kernel 3, padding 1, stride 2 ->  16   stride 2: half
224 pixels, kernel 7, padding 3, stride 2 -> 112   first layer of ResNet
```

### Several channels

A colour picture has three layers (red, green, blue). A kernel then is 3 × 3 × 3 and delivers <b>one</b> new sheet. 64 kernels deliver 64 sheets, the <b>feature maps</b>. The next layer looks for patterns <b>in these</b> sheets, that is, patterns of patterns.

---

## Pooling

Divide the sheet into 2 × 2 squares and keep one number of each:

- <b>Max pooling:</b> the largest. "Was there an ear somewhere here?"
- <b>Average pooling:</b> the mean.

10 × 10 becomes 5 × 5, a quarter of the numbers. Small shifts then make no difference. Many newer networks use stride 2 instead.

```py
import numpy as np
a = np.array([[1, 9, 0, 2], [3, 4, 1, 1], [0, 0, 7, 5], [2, 1, 6, 8]]); b = a.reshape(2, 2, 2, 2); print("max:", b.max((1, 3)).tolist(), "| average:", b.mean((1, 3)).tolist())
m = np.zeros((6, 6)); m[2, 2] = 9; s = np.roll(m, 1, 1); p = lambda z: z.reshape(3, 2, 3, 2).max((1, 3)); print("shifted by one pixel, same result after pooling:", np.array_equal(p(m), p(s)))
```

Output:

```text
max: [[9, 2], [2, 8]] | average: [[4.25, 1.0], [0.75, 6.5]]
shifted by one pixel, same result after pooling: True
```

---

## The whole network

![Flow diagram: Picture, Convolution + ReLU, Pooling, Unroll, Ordinary layers, Softmax: cat 92%](diagram:flow-53117ec7169c.svg)

At the front it <b>finds clues</b>, at the back it <b>decides</b>.

### Worked example: trained from scratch

Small pictures with a horizontal or a vertical stroke at a random place. One layer with four windows, all programmed by hand:

```py
import numpy as np
rng = np.random.default_rng(0)
def data(n):
    X, y = rng.normal(0, .25, (n, 10, 10)), rng.integers(0, 2, n)
    for i in range(n): r, c = rng.integers(0, 10), rng.integers(0, 6); X[i][(r, slice(c, c + 5)) if y[i] else (slice(c, c + 5), r)] += 1
    return X, y
def cut(X): return np.lib.stride_tricks.sliding_window_view(X, (3, 3), axis=(1, 2)).reshape(len(X), 64, 9)              # all 64 windows of each picture
X, y = data(1500); T, t = data(1000); P, Q = cut(X), cut(T); K, b, V, c = rng.normal(0, .3, (9, 4)), np.zeros(4), rng.normal(0, .3, 4), 0.0
def forward(P): z = P @ K + b; h = np.maximum(0, z); return z, h, h.max(1), 1 / (1 + np.exp(-(h.max(1) @ V + c)))
for step in range(1, 1501):
    i = rng.integers(0, 1500, 64); z, h, m, p = forward(P[i]); d = (p - y[i]) / 64; dm = d[:, None] * V; at = h.argmax(1)
    for k in range(4): w = P[i][np.arange(64), at[:, k]]; on = z[np.arange(64), at[:, k], k] > 0; K[:, k] -= .5 * (dm[:, k] * on) @ w; b[k] -= .5 * (dm[:, k] * on).sum()
    V -= .5 * m.T @ d; c -= .5 * d.sum()
    if step in (1, 200, 1500): print(f"step {step:>4}: {np.mean((forward(Q)[3] > .5) == t):.0%} of new pictures right")
best = np.abs(V).argmax(); print("the most important window has learned:"); print(K[:, best].reshape(3, 3).round(1)); print("its vote:", "horizontal" if V[best] > 0 else "vertical", "| numbers in the whole network:", K.size + 4 + 5)
```

Output:

```text
step    1: 78% of new pictures right
step  200: 92% of new pictures right
step 1500: 99% of new pictures right
the most important window has learned:
[[ 2.   1.4  1.1]
 [-0.5 -0.6 -0.8]
 [-0.9 -0.5 -0.3]]
its vote: horizontal | numbers in the whole network: 45
```

45 numbers are enough, because the same windows are used everywhere. And the learned pattern can be read: a stroke.

---

## Well-known networks

| Name | Year | What was new |
| --- | --- | --- |
| LeNet-5 | 1998 | Reads digits on cheques |
| AlexNet | 2012 | ReLU, dropout, graphics processors. The breakthrough |
| VGG | 2014 | Only 3 × 3 windows, but many layers |
| Inception | 2014 | Several window sizes side by side |
| <b>ResNet</b> | 2015 | Shortcuts past layers. Over 100 layers become possible |
| EfficientNet | 2019 | Depth, width and picture size grow together |
| Vision Transformer | 2020 | No windows any more, attention instead: [Attention and Transformers](/wiki/computer-science/attention-and-transformers) |

---

## More data from the same data

<b>Data augmentation:</b> mirror, turn, crop the pictures, change brightness. A cat remains a cat, and the network sees each picture in many versions.

Think about what is allowed. A mirrored 'b' is a 'd', and a traffic sign for "turn left" must not be mirrored.

---

## What it can do

- <b>Classifying:</b> what is in the picture?
- <b>Finding</b> (YOLO, Faster R-CNN): where, with a box around it?
- <b>Segmenting</b> (U-Net): which pixels belong to it?
- Beyond pictures: sound as a picture of frequencies, time series with a one-dimensional window

You seldom begin from zero. Take a finished network and adapt the back part: [Transfer Learning](/wiki/computer-science/transfer-learning).

---

## Common mistakes

- <b>Mixing up channel first and channel last.</b> The libraries differ.
- <b>Not scaling pixels</b> (0 to 255 instead of 0 to 1).
- <b>Losing count of the sizes.</b> Calculate with the formula.
- <b>Taking good test results for reliability.</b> CNNs love shortcuts: a cow on the beach may not be recognised, because in training cows always stood on grass.

---

## Deep dive (interview Q&A)

<toggle>
What is a convolution in a CNN?

A small kernel slides over the input. At each position the product with the area below is added up. The result is a feature map.
</toggle>

<toggle>
What advantages does weight sharing have?

Far fewer parameters, and a pattern is recognised wherever it occurs.
</toggle>

<toggle>
What do padding and stride do?

Padding adds a border and keeps the size, stride determines the step length and makes the output smaller.
</toggle>

<toggle>
What is pooling for?

It makes the maps smaller, saves calculation and makes the result less sensitive to small shifts.
</toggle>

<toggle>
What was the idea of ResNet?

Shortcuts that add the input of a block to its output. This way the learning signal also reaches the front layers of very deep networks.
</toggle>

---

## Interview cheatsheet

- Small window, same weights, everywhere.
- (n + 2p − k) ÷ s + 1.
- Max pooling halves.
- Edges → parts → objects.
- Mirror and crop for more data.

## Where this leads

- [Transfer Learning](/wiki/computer-science/transfer-learning): using finished networks
- [Generative Image Models: GANs and Diffusion](/wiki/computer-science/generative-image-models-gans-and-diffusion): networks that draw
- [Blob/Object Storage](/wiki/system-design/blob-object-storage): storing millions of pictures

Sources: [ResNet paper](https://arxiv.org/abs/1512.03385). The programs were run in Python with NumPy.
