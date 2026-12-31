---
title: "Vectors, Matrices and Similarity"
slug: "vectors-matrices-and-similarity"
section: "Machine Learning & AI"
group: "Maths for ML"
order: 7001
icon: "🧭"
cover: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b"
coverPosition: "50%"
---

<callout icon="🧭" color="blue_bg">
<b>A vector is a list of numbers that describes one thing. Once things are lists of numbers, a computer can measure how alike they are.</b>

- Two vectors that point in nearly the same direction describe similar things
- The <b>dot product</b> is the basic measurement: multiply pairs, add up
- A <b>matrix</b> is a table of numbers that turns one vector into another. Neural networks are mostly that
</callout>


<table-of-contents />

---

## In plain words

Describe films with two numbers from 0 to 10: how much <b>action</b> and how much <b>romance</b>.

- "Fast Trains": (9, 1)
- "Slow Letters": (1, 9)
- "Runaway Bride": (6, 5)

Now draw each film as an arrow on a sheet of paper. Films of the same kind point in the same direction. To find something similar to "Fast Trains", look for the arrow with the smallest angle to it.

That is all. A film, a word, a customer, a picture: give each a list of numbers, and "similar" becomes "close together".

Where the comparison stops: you can draw two numbers, and imagine three. Real systems use hundreds or thousands. Nobody can picture that, but the arithmetic is exactly the same.

---

## Vectors

A vector is an ordered list: <code>v = [9, 1]</code>. The number of entries is its <b>dimension</b>.

![Similar things point the same way](cs-vectors-angle.svg)

- <b>Adding:</b> place by place. [9, 1] + [1, 9] = [10, 10].
- <b>Scaling:</b> multiply every entry. The arrow gets longer and keeps its direction.
- <b>Length</b> (norm): Pythagoras. The length of [3, 4] is √(9 + 16) = 5.

### The dot product

Multiply the pairs and add them up:

[9, 1] · [6, 5] = 9×6 + 1×5 = 59

It is large when both are large in the same places. If it is 0, the arrows stand at a right angle and have nothing to do with each other.

---

## Three ways to measure "alike"

| Measure | Asks | Note |
| --- | --- | --- |
| Dot product | How much do they agree, and how strongly? | Long vectors score higher |
| Cosine similarity | What is the angle between them? | From −1 (opposite) to 1 (same direction). Length does not matter |
| Euclidean distance | How far apart are the tips? | 0 means identical. Smaller is closer |

```py
import numpy as np
films = {"Fast Trains": [9, 1], "Slow Letters": [1, 9], "Runaway Bride": [6, 5], "Tiny Trains": [1.8, 0.2]}
me = np.array(films["Fast Trains"], float)
print(f"{'compared with Fast Trains':<27}{'dot':>6}{'cosine':>9}{'distance':>10}")
for name, v in films.items():
    v = np.array(v, float); dot = me @ v; cos = dot / np.linalg.norm(me) / np.linalg.norm(v)
    print(f"{name:<27}{dot:6.1f}{cos:9.3f}{np.linalg.norm(me - v):10.2f}")
```

Output:

```text
compared with Fast Trains     dot   cosine  distance
Fast Trains                  82.0    1.000      0.00
Slow Letters                 18.0    0.220     11.31
Runaway Bride                59.0    0.834      5.00
Tiny Trains                  16.4    1.000      7.24
```

Look at "Tiny Trains", a short film of the same kind. Its cosine is 1.000: exactly the same direction. By distance it seems far away. Which measure is right depends on the question. For texts one normally wants the direction, because a long article about tea should resemble a short one about tea.

<callout icon="💡" color="yellow_bg">
<b>A useful shortcut.</b> If all vectors are first scaled to length 1 (<b>normalised</b>), dot product and cosine are the same thing, and the distance gives the same ranking. Many systems do this so that they only need the quickest operation.
</callout>


---

## Worked example: find similar sentences

No artificial intelligence yet. We simply count words. Each word is one dimension:

```py
import numpy as np, re
texts = ["the cat sat on the warm mat", "a cat slept on the mat", "stock prices fell on monday", "prices of stock rose sharply"]
words = sorted({w for t in texts for w in re.findall(r"\w+", t)})
def vec(t): return np.array([re.findall(r"\w+", t).count(w) for w in words], float)
M = np.array([vec(t) for t in texts]); M /= np.linalg.norm(M, axis=1, keepdims=True)       # length 1
print(len(words), "dimensions, one per word")
print(np.round(M @ M.T, 2))                                                              # everyone against everyone
q = vec("where did the cat sleep"); q /= np.linalg.norm(q)
print("closest to 'where did the cat sleep':", texts[int(np.argmax(M @ q))])
```

Output:

```text
15 dimensions, one per word
[[1.   0.68 0.15 0.  ]
 [0.68 1.   0.18 0.  ]
 [0.15 0.18 1.   0.4 ]
 [0.   0.   0.4  1.  ]]
closest to 'where did the cat sleep': the cat sat on the warm mat
```

The first two texts belong together, and so do the last two. But "sleep" and "slept" count as completely different words, and so would "feline" and "cat". <b>Embeddings</b> fix that: a trained model produces vectors in which words of similar meaning lie close together. How to search millions of them is a topic of the System Design Wiki: [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search).

---

## Matrices

A matrix is a table of numbers. Its size is given as rows × columns. There are two ways to look at it.

### As a table of data

Each row is a customer, each column a property. Every spreadsheet is a matrix.

### As a machine

Put a vector in, get another one out. Each output number is the dot product of one row with the input.

![Each row asks its own question](cs-matrix-vector.svg)

```py
import numpy as np
v = np.array([2, 1])
machines = {"twice as big": [[2, 0], [0, 2]], "turn by 90 degrees": [[0, -1], [1, 0]], "swap": [[0, 1], [1, 0]], "keep only the first": [[1, 0], [0, 0]]}
for name, m in machines.items(): print(f"{name:<21}{v} -> {np.array(m) @ v}")
A, B = np.array([[0, -1], [1, 0]]), np.array([[2, 0], [0, 1]])
print("first stretch, then turn:", (A @ B) @ v, "| first turn, then stretch:", (B @ A) @ v)
```

Output:

```text
twice as big         [2 1] -> [4 2]
turn by 90 degrees   [2 1] -> [-1  2]
swap                 [2 1] -> [1 2]
keep only the first  [2 1] -> [2 0]
first stretch, then turn: [-1  4] | first turn, then stretch: [-2  2]
```

Multiplying two matrices builds one machine out of two. The <b>order matters</b>: stretching and then turning is not the same as turning and then stretching.

The sizes must fit: (2 × <b>3</b>) times (<b>3</b> × 4) gives (2 × 4). The inner numbers must be equal, and they disappear. Most error messages in machine learning are about exactly this.

A few words you will meet:

- <b>Transpose</b> (Mᵀ): swap rows and columns.
- <b>Identity</b> (I): changes nothing, like multiplying by 1.
- <b>Inverse</b> (M⁻¹): undoes M. Not every matrix has one. The last machine above threw away a number, and nothing brings it back.
- <b>Tensor:</b> the general word. A number, a vector, a matrix, or a stack of matrices such as a colour picture (height × width × 3).

---

## Why it all runs on graphics cards

A layer of a neural network is one line: <b>output = matrix × input + shift</b>, followed by a simple bend. Training and using large models is billions of dot products. They are independent of each other, so thousands of small cores can do them at once: [GPUs: Why AI Runs on Them](/wiki/computer-science/gpus-why-ai-runs-on-them).

```py
import numpy as np, time
n = 200; a, b = np.random.rand(n, n), np.random.rand(n, n)
t = time.perf_counter()
c = [[sum(a[i][k] * b[k][j] for k in range(n)) for j in range(n)] for i in range(n)]; slow = time.perf_counter() - t
t = time.perf_counter(); d = a @ b; quick = time.perf_counter() - t
print(f"200 x 200: loops {slow:.2f} s, numpy {quick * 1000:.2f} ms, same result: {np.allclose(c, d)}")
```

Output:

```text
200 x 200: loops 3.34 s, numpy 1.16 ms, same result: True
```

Never write the loops yourself. The library uses the special instructions of your processor.

---

## Eigenvectors in one paragraph

Most vectors change direction when a matrix is applied. A few do not. They are only stretched or shrunk. These are the <b>eigenvectors</b> of the matrix, and the factor is the <b>eigenvalue</b>. They show the main directions of a transformation. You need them to compress data to its most important directions: [PCA: Fewer Columns, Most of the Story](/wiki/computer-science/pca-fewer-columns-most-of-the-story).

---

## Common mistakes

- <b>Comparing by distance when only the direction counts</b>, or the other way round.
- <b>Mixing units.</b> If one entry is income in rupees and another is age, income decides everything. Scale the columns first: [Feature Engineering: Scaling and Transforming](/wiki/computer-science/feature-engineering-scaling-and-transforming).
- <b>Comparing vectors from two different models.</b> Their numbers mean different things.
- <b>Confusing <code>*</code> and <code>@</code></b> in NumPy. The first multiplies place by place, the second is matrix multiplication.

---

## Deep dive (interview Q&A)

<toggle>
What does the dot product tell you?

How strongly two vectors agree. It is positive when they point roughly the same way, zero at a right angle, negative when they oppose each other. It also grows with their lengths.
</toggle>

<toggle>
Why is cosine similarity popular for text?

It ignores length. A long and a short text about the same thing point in the same direction.
</toggle>

<toggle>
When are cosine similarity and dot product the same?

When all vectors have length 1.
</toggle>

<toggle>
Can you multiply a 3 × 4 matrix by a 3 × 2 matrix?

No. The inner sizes, 4 and 3, differ. With the first one transposed (4 × 3) it works and gives 4 × 2.
</toggle>

<toggle>
What does a layer of a neural network calculate?

A matrix times the input plus a shift, then a non-linear function on each value.
</toggle>

---

## Interview cheatsheet

- Vector = list of numbers = arrow.
- Dot = multiply pairs, add up.
- Cosine = angle. Euclid = distance. Length 1 makes them agree.
- (a × b)(b × c) = (a × c). Order matters.
- Neural network = many matrix multiplications.

## Where this leads

- [Embeddings & Vector Search](/wiki/system-design/embeddings-vector-search): searching millions of vectors for the closest one
- [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag): giving a language model the most similar texts
- [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system): users and products as vectors
- [Attention and Transformers](/wiki/computer-science/attention-and-transformers): attention is a table of dot products

Sources: [NumPy linear algebra](https://numpy.org/doc/stable/reference/routines.linalg.html). All programs were run in Python with NumPy.
