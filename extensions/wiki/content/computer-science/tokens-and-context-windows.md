---
title: "Tokens and Context Windows"
slug: "tokens-and-context-windows"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7038
icon: "🧩"
cover: "https://images.unsplash.com/photo-1558907353-ceb54f3882ed"
coverPosition: "50%"
---

<callout icon="🧩" color="blue_bg">
<b>A language model does not read letters or words. It reads tokens: pieces of text, each with a number.</b>

- In English one token is about three quarters of a word. Other languages often need more
- You pay per token, and you wait per token
- The <b>context window</b> is how many tokens the model can look at in one go. What is not in it does not exist for the model
</callout>


<table-of-contents />

---

## In plain words

A box of building bricks contains many common shapes: windows, doors, wheels. It also contains single small bricks. A common thing such as "house" is one finished piece. For something unusual you put small bricks together.

A model has a box like that, with perhaps 100,000 to 200,000 pieces. "The" is one piece. "tokenisation" is made of several, such as "token" and "isation". A name nobody has heard before is built from tiny ones. So it can write <b>anything</b> with a limited set.

And the context window is the <b>table</b> on which you work. Only what lies on the table can be used. When the table is full, something has to come off.

Where the comparison stops: you see a wheel and know what it is. The model sees only number 14,832. It has learnt what usually stands next to it.

---

## Why pieces, and not letters or words?

| Choice | Trouble |
| --- | --- |
| Letters | Texts become very long, and one letter means nothing |
| Whole words | Millions of them, with every ending and typing error. A new word cannot be written at all |
| <b>Pieces</b> | A middle way: frequent words whole, rare ones in parts |

### How the pieces are found: byte-pair encoding

Start with single letters. Look for the pair that appears next to each other most often. Glue it together as a new piece. Repeat, thousands of times. That is the whole method, called <b>BPE</b>.

```py
from collections import Counter
text = "low lower lowest slow slower slowest new newer newest " * 5
words = Counter(tuple(w) + ("_",) for w in text.split())            # "_" marks the end of a word
def glue(word, pair):
    out, i = [], 0
    while i < len(word):
        if word[i:i + 2] == pair: out.append("".join(pair)); i += 2
        else: out.append(word[i]); i += 1
    return tuple(out)
rules = []
for step in range(8):
    pairs = Counter()
    for w, n in words.items():
        for p in zip(w, w[1:]): pairs[p] += n
    best = pairs.most_common(1)[0][0]; rules.append(best)
    words = Counter({glue(w, best): n for w, n in words.items()})
    print(f"{step + 1}. glue {best[0]!r} + {best[1]!r}")
def tokenise(word):
    w = tuple(word) + ("_",)
    for r in rules: w = glue(w, r)
    return list(w)
for w in ("lower", "newest", "blowing"): print(f"{w:<8}", tokenise(w))
```

Output:

```text
1. glue 'l' + 'o'
2. glue 'lo' + 'w'
3. glue 'low' + 'e'
4. glue 'r' + '_'
5. glue 's' + 't'
6. glue 'st' + '_'
7. glue 'n' + 'e'
8. glue 'ne' + 'w'
lower    ['lowe', 'r_']
newest   ['new', 'e', 'st_']
blowing  ['b', 'low', 'i', 'n', 'g', '_']
```

"lower" is made of large pieces. "blowing", which the program has never seen, still works, only with more and smaller ones.

Real tokenisers begin with <b>bytes</b> and not with letters, so they can handle every script and every emoji. Relatives of BPE are called WordPiece and Unigram.

---

## Rules of thumb for English

- 1 token ≈ 4 characters ≈ ¾ of a word
- 1,000 tokens ≈ 750 words ≈ one and a half pages
- A novel of 100,000 words ≈ 130,000 tokens

These are only estimates. Every model has its own tokeniser. For exact numbers use the counting tool of the provider. Program code, tables, numbers and many languages need clearly more:

```py
samples = {"English": "The train to Pune leaves at nine tomorrow morning.", "Hindi": "पुणे की ट्रेन कल सुबह नौ बजे निकलती है।", "Tamil": "புனே செல்லும் ரயில் நாளை காலை ஒன்பது மணிக்குப் புறப்படும்.", "Emoji": "🚆🌅"}
for name, s in samples.items(): print(f"{name:<8}{len(s):>3} characters {len(s.encode()):>4} bytes   {len(s.encode()) / len(s):.1f} bytes per character")
```

Output:

```text
English  50 characters   50 bytes   1.0 bytes per character
Hindi    39 characters  101 bytes   2.6 bytes per character
Tamil    58 characters  158 bytes   2.7 bytes per character
Emoji     2 characters    8 bytes   4.0 bytes per character
```

Hindi and Tamil letters take three bytes each. If a tokeniser has seen little text in a language, it has few large pieces for it, and the same sentence costs several times as many tokens. Newer models have become much better at this.

---

## What follows from it

- <b>Spelling and counting letters are hard.</b> Asked how many r's are in "strawberry", the model does not see letters. It sees two or three pieces.
- <b>Arithmetic with long numbers is shaky.</b> 1234567 may be cut into 123, 456 and 7.
- <b>A space matters.</b> " tea" with a space in front is a different token from "tea".
- <b>Price and speed</b> are counted in tokens. Output usually costs several times more than input, because it is produced one token after the other: [How an LLM Answers You](/wiki/computer-science/how-an-llm-answers-you).

---

## The context window

Everything the model can consider has to fit in: the instructions, the conversation so far, attached documents, <b>and</b> the answer it is writing.

![Everything shares one table](cs-context-window.svg)

Common sizes today run from some 100,000 tokens to a million and more. That is a whole shelf of books, but not an archive.

### The model has no memory

This surprises almost everybody. Between two messages the model remembers <b>nothing</b>. The chat program sends the entire conversation again each time.

```py
def count(text): return max(1, round(len(text) / 4))                    # rough rule: four characters per token
system = "You are a helpful assistant for a tea shop. " * 10
history, sent = [], 0
for turn in range(1, 6):
    history.append("I have a question about my order, which has still not arrived. " * 3)
    now = count(system) + sum(map(count, history)); sent += now
    print(f"message {turn}: sends {now:>4} tokens, {sent:>5} in total")
    history.append("Thank you for your message, I am going to look into that for you right away. " * 4)
```

Output:

```text
message 1: sends  157 tokens,   157 in total
message 2: sends  281 tokens,   438 in total
message 3: sends  405 tokens,   843 in total
message 4: sends  529 tokens,  1372 in total
message 5: sends  653 tokens,  2025 in total
```

Each message is a little larger than the one before, so the <b>total</b> grows with the square of the length of the conversation. Providers soften this with <b>prompt caching</b>: a beginning that stays the same costs less the second time.

### When the table is full

- Drop the oldest messages. Simple, and things are forgotten.
- Have older parts summarised and keep the summary.
- Keep the documents outside and fetch only the passages that matter: [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag).

### Bigger is not automatically better

- Every token costs time and money.
- Models find things at the beginning and at the end of a long text more reliably than in the middle.
- Ten irrelevant pages distract from one that matters.

Give the model what it needs, not everything you have.

---

## Special tokens

Besides pieces of text there are invisible marks: "here begins the user", "here begins the assistant", "the end". The last one is how a model stops: it "writes" the token for the end.

The text of a user must never be able to turn into such a mark. Otherwise someone could pretend to be the system.

---

## Common mistakes

- <b>Counting words</b> and being surprised by the bill.
- <b>Forgetting that the answer needs room too.</b>
- <b>Assuming that the model remembers yesterday's chat.</b> Only if a program puts it back into the window.
- <b>Using the tokeniser of another model.</b> The numbers do not match.
- <b>Pasting whole documents</b> for a question about one paragraph.

---

## Deep dive (interview Q&A)

<toggle>
What is a token?

A piece of text from a fixed list, with a number. It can be a word, a part of a word, a punctuation mark or a single byte.
</toggle>

<toggle>
How does byte-pair encoding work?

Start with bytes or letters and keep merging the most frequent neighbouring pair until the list has the desired size.
</toggle>

<toggle>
What is the context window?

The largest number of tokens the model can process together, input and output included.
</toggle>

<toggle>
Why does a long chat get slower and more expensive?

Because the whole conversation is sent and processed again with every message.
</toggle>

<toggle>
Why are language models bad at counting letters?

They see tokens, not letters. The spelling is only known to them indirectly.
</toggle>

---

## Interview cheatsheet

- 1 token ≈ 4 characters ≈ ¾ word in English. Other languages more.
- BPE = glue the most frequent pair, repeat.
- Window = input + output.
- The model forgets, the program sends everything again.
- Relevant beats complete.

## Where this leads

- [Retrieval-Augmented Generation (RAG)](/wiki/system-design/retrieval-augmented-generation-rag): choosing what goes on the table
- [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale): tokens per second, and why long inputs are expensive to serve
- [Attention and Transformers](/wiki/computer-science/attention-and-transformers): what happens to the tokens next

Sources: [Hugging Face on tokenisers](https://huggingface.co/docs/transformers/tokenizer_summary). The programs were run in Python. The token estimate in the last one is the rough rule, not a real tokeniser.
