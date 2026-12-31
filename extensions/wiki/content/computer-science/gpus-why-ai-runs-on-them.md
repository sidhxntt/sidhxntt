---
title: "GPUs: Why AI Runs on Them"
slug: "gpus-why-ai-runs-on-them"
section: "Computer Systems"
group: "Computer Basics"
order: 1006
icon: "🎮"
cover: "https://images.unsplash.com/photo-1605134550917-5fe8cf25a125"
coverPosition: "50%"
---

<callout icon="🎮" color="purple_bg">
<b>A GPU does thousands of small sums at the same moment. A CPU does a few complicated things one after another, very quickly.</b>

- GPUs were built to colour millions of pixels at once. Neural networks turned out to need the same kind of sums
- The limit is usually not the arithmetic. It is <b>memory</b>: how much fits on the card and how quickly it can be read
- A GPU only helps when the same operation runs over a lot of data. For branching, step-by-step work a CPU wins
</callout>


<table-of-contents />

---

## In plain words

You need to add up 10,000 shopping bills.

- A <b>CPU</b> is one brilliant accountant. She can do anything: tax, contracts, sums. She finishes each bill in a second.
- A <b>GPU</b> is a hall with 5,000 pupils. Each can only do simple sums and is slower than the accountant. But they all work at once, and they all follow the same instruction from the teacher.

For 10,000 bills the hall wins easily. For one complicated contract the hall is useless.

Where the comparison stops: pupils can each think for themselves. GPU cores in a group must take the same step at the same time, so "you do this, you do that" slows the whole group down.

---

## Two chips, two goals

![Where each chip spends its space](cs-cpu-vs-gpu.svg)

| | CPU | GPU |
| --- | --- | --- |
| Goal | Finish one task as soon as possible | Finish as many tasks as possible per second |
| Workers | A few to a few hundred strong cores | Thousands of simple ones |
| Space on the chip goes to | Caches and guessing what comes next | Arithmetic units |
| Good at | Operating systems, databases, business logic, branching | Graphics, neural networks, simulations, video |
| Bad at | The same sum a billion times | Lots of `if`, tiny jobs, jumping around in memory |

In the words of the trade, a CPU is built for <b>low latency</b> and a GPU for <b>high throughput</b>.

---

## Why neural networks fit so well

Inside a neural network almost everything is one operation: multiply a big grid of numbers by another big grid and add up. This is <b>matrix multiplication</b>, explained in [Vectors, Matrices and Similarity](/wiki/computer-science/vectors-matrices-and-similarity).

To get one number of the answer you take a row, a column, multiply pairs and add. The important part is that every number in the answer can be worked out <b>without waiting for the others</b>. A 4,000 × 4,000 answer has 16 million independent little jobs. That is exactly the hall of pupils.

### Worked example: count the work

```py
n = 4_000
sums = 2 * n**3                       # one multiply and one add, n times, for each of n*n answers
print(f"{sums / 1e9:.0f} billion operations for one {n} x {n} multiplication")
for name, per_second in [("one CPU core, plain code", 2e9), ("a good CPU, all cores", 1e12), ("a data-centre GPU", 5e13)]:
    print(f"{name:<26} about {sums / per_second:8.3f} s")
```

Output:

```text
128 billion operations for one 4000 x 4000 multiplication
one CPU core, plain code   about   64.000 s
a good CPU, all cores      about    0.128 s
a data-centre GPU          about    0.003 s
```

The speeds are round figures to show the scale, not a benchmark of any product.

### See the idea on a CPU

You can feel the same effect without a GPU. NumPy hands the whole job to code that works on several numbers per step, in place of one at a time.

```py
import time, numpy as np
a = np.random.rand(3_000_000); b = np.random.rand(3_000_000)

t = time.perf_counter(); s = 0.0
for x, y in zip(a, b): s += x * y
one_by_one = time.perf_counter() - t

t = time.perf_counter(); d = a @ b
all_at_once = time.perf_counter() - t

print("same answer:", abs(s - d) < 1e-3)
print(f"{one_by_one / all_at_once:.0f} times faster in bulk")
```

Output:

```text
same answer: True
210 times faster in bulk
```

Part of that gain is avoiding Python's own overhead and part is doing several sums per step. A GPU pushes the second part much further.

---

## Memory is the real limit

A GPU has its own memory, called <b>VRAM</b>. On the chips used for AI it is a special kind stacked right beside the processor (HBM), because thousands of hungry workers need to be fed.

Three rules follow:

1. <b>The model has to fit.</b> A model with 7 billion numbers stored in 2 bytes each needs 7 × 2 = 14 GB before it answers a single question.
2. <b>Copying to the card is slow.</b> Data travels from the computer's RAM over a much narrower road. Sending many tiny jobs back and forth wastes most of the time.
3. <b>Batching pays.</b> The card is happiest with a full load, so requests are grouped and processed together.

```py
def gigabytes(params_billion, bytes_each): return params_billion * bytes_each
for p in (7, 70):
    print(f"{p}B parameters:", ", ".join(f"{n} {gigabytes(p, b):g} GB" for n, b in
          [("32-bit", 4), ("16-bit", 2), ("8-bit", 1), ("4-bit", 0.5)]))
```

Output:

```text
7B parameters: 32-bit 28 GB, 16-bit 14 GB, 8-bit 7 GB, 4-bit 3.5 GB
70B parameters: 32-bit 280 GB, 16-bit 140 GB, 8-bit 70 GB, 4-bit 35 GB
```

Storing each number in fewer bits is called <b>quantisation</b>. A little accuracy is lost, and a model that needed two cards may fit on one.

---

## Words you will hear

| Word | Meaning |
| --- | --- |
| CUDA | NVIDIA's system for writing programs that run on its GPUs. AMD's equivalent is ROCm |
| Kernel | The small function that every GPU thread runs on its own piece of data |
| Tensor core, matrix unit | A part of the chip that does nothing but matrix sums |
| FLOPS | Floating point operations per second, the usual speed figure |
| TPU, NPU | Chips designed only for neural networks: Google's in data centres, small ones in phones and laptops |
| VRAM | The GPU's own memory |

---

## Common mistakes

- <b>Expecting any program to speed up.</b> If the work cannot be split into many equal pieces, a GPU sits idle.
- <b>Looking only at FLOPS.</b> For running language models, memory size and memory speed often matter more.
- <b>Sending one item at a time.</b> The trip to the card can cost more than the sum.

---

## Deep dive (interview Q&A)

<toggle>
Why is a GPU faster than a CPU for neural networks?

The work is the same sum over millions of numbers with no order between them. A GPU spends its chip area on arithmetic units and runs thousands of them together.
</toggle>

<toggle>
When is a CPU the better choice?

Small jobs, work with many branches, work that depends on the previous step, and anything where moving the data to the card would take longer than the calculation.
</toggle>

<toggle>
My GPU shows 20% use during training. What is likely wrong?

It is waiting for data. The usual causes are slow loading from disk, preprocessing on too few CPU cores, or batches that are too small.
</toggle>

<toggle>
A model has 13 billion parameters. Does it fit on a 24 GB card?

At 16 bits it needs 26 GB, so no. At 8 bits it needs 13 GB plus working space, so yes.
</toggle>

---

## Interview cheatsheet

- CPU: few strong workers, low latency. GPU: thousands of simple workers, high throughput.
- Neural networks are matrix multiplication, and matrix multiplication splits perfectly.
- Memory needed ≈ number of parameters × bytes per parameter, plus working space.
- Batch the work, keep data on the card, avoid many small copies.

## Where this leads

- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): batching, memory limits and quantisation decide how many users one card can serve
- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): comparing millions of vectors is the same bulk arithmetic
- [Attention and Transformers](/wiki/computer-science/attention-and-transformers): the network design that made this hardware so sought after

Sources: [NVIDIA CUDA guide, introduction](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/introduction.html). The Python examples were run on a CPU. No GPU was used for this page.
