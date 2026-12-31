---
title: "Design an Image Generation Service"
slug: "design-an-image-generation-service"
section: "Real Use Cases"
group: ""
order: 4040
icon: "🎨"
cover: "https://images.unsplash.com/photo-1545781287-82be77a9695b"
coverPosition: "50%"
---

<callout icon="🎨" color="blue_bg">
**Goal:** Turn a sentence into a picture within seconds, for millions of people, without burning money.

- It is a queue in front of very expensive workers
- Accept the order, give a number, paint in the background
- Fairness, safety and full graphics cards are the real design
</callout>

<table-of-contents />

---

## In plain words

Imagine a painter who works in a strange way. He starts with a canvas full of random coloured dots, like the snow on an old television. Someone reads your wish aloud: "a red boat at sunset". He looks at the noise, wipes away a little of what does **not** look like a red boat, steps back, and looks again. After about 25 rounds there is a red boat.

Our job is not to be the painter. Our job is to run the **studio**: there are a few very expensive painters (graphics cards, called GPUs), a long line of customers, and each picture takes several seconds. Nobody should wait too long, nobody should jump the line, and no painter should stand idle.

So this is mostly a **queue problem with costly workers**.

---

## What we are building

<columns>
<column>
### It must

1. Turn a text into 1 to 4 pictures
2. Show progress, and the result when it is ready
3. Make variations and change parts of a picture
4. Keep a gallery of everything I made
</column>
<column>
### And it should be

- **Predictable:** paying users within about 15 seconds
- **Fair:** one user with 500 wishes must not block the rest
- **Safe:** refuse forbidden pictures, before and after painting
- **Affordable:** GPU time is nearly the whole bill
</column>
</columns>

---

## Rough numbers

| Assumption | Calculation | Result |
| --- | --- | --- |
| 5 million pictures a day | ÷ 86,400 | 58 a second, at peak about 150 |
| One GPU needs 4 seconds for a picture | 1 ÷ 4 | 0.25 pictures a second per GPU |
| GPUs for the average | 58 ÷ 0.25 | about 230 |
| GPUs for the peak | 150 ÷ 0.25 | **600** |
| Storage, 1.5 MB per picture | 5M × 1.5 MB | 7.5 TB a day |

The gap between 230 and 600 is the design problem. Buying for the peak means most cards sleep at night. So we make waiting acceptable, and we fill quiet hours with work that is not urgent.

---

## How the painting works, just enough

![Flow diagram: Your text, Text encoder words become numbers, Random noise from a seed, Remove a little noise about 25 to 50 rounds, Decoder small picture becomes large, Safety check, Picture](diagram:flow-ea403a8e56bb.svg)

- The rounds do not work on the full picture but on a small, compressed version. In Stable Diffusion a 512 × 512 picture is a grid of only 64 × 64 while it is painted. The decoder makes it large at the end
- **The seed** is the number that creates the starting noise. The same text, seed, settings and model give (nearly) the same picture again. Save it, and "make it again, but with a blue boat" becomes possible
- **Fewer rounds** are quicker and rougher. That gives us a "fast preview" and a "high quality" button

---

## The design

A picture takes seconds, so a normal request that waits for the answer is a bad fit: connections break, and a retry paints twice. We take the order, give a number, and paint in the background.

![Flow diagram: App, API, Queues, GPU worker, Object storage](diagram:flow-c7e9bf1f1a74.svg)

### The line in front of the painters

One simple line is unfair. We use a few, and a rule for taking from them:

| Line | Who | Share of the GPUs |
| --- | --- | --- |
| Fast | Paying users, first pictures | Served first |
| Normal | Free users | What is left, but never nothing |
| Slow | Large batches, nightly work | Quiet hours |

Inside each line we take from **users in turn**, not from orders in turn. Someone with 500 wishes gets one slot per round like everybody else.

### Which GPU gets the job?

A model has to be loaded into the memory of the card, and this takes from many seconds to minutes. So a card should keep painting with the model it already has.

![Loading a model costs more than painting several pictures with it](sd-imagegen-affinity.svg)

The scheduler prefers a card that already has the right model. It gives up this preference if the job has waited too long. Rarely used models share a few cards.

### Several pictures at once

A card painting four pictures together needs far less than four times as long. So a worker waits a moment, about 100 milliseconds, and takes jobs with the **same model and the same size**. When the line is long, there is no need to wait: enough jobs are already there.

---

## Saving money

- **Previews first:** four small, quick pictures, and only the chosen one is painted large
- **Stop early:** if the user closes the page, stop the job between two rounds
- **Check before painting:** a refused wish must not cost GPU time
- **Cheap cards for patient work:** cloud providers rent spare machines at a large discount and can take them back at short notice. Fine for the slow line, because a lost job is simply painted again
- **Do not cache by text.** Two people who write "a cat" want different cats. Cache only the encoded text, which helps when many wishes share a style

---

## Safety

Two gates, because each misses things:

1. **Before:** read the wish. Refuse illegal content, real people in harmful situations, and attempts to trick the filter
2. **After:** look at the finished picture. A harmless text can still give a harmful picture

And afterwards: a report button, and limits for accounts that are refused again and again. Mark pictures as made by AI, with a visible or hidden sign and with a note in the file (the C2PA standard), so that others can check it.

Uploads that users want to change go through the same checks.

---

## When things go wrong

| Problem | What to do |
| --- | --- |
| A GPU dies in the middle | The job goes back into the line after its time limit. Paint again from the start with the same seed |
| The same job is painted twice | The result is saved under the job number, so the second one replaces the first, and the credit is taken once |
| The line grows and grows | Show the real waiting time, offer fewer rounds, pause the free line, see [Overload Control: Load Shedding, Backpressure & Waiting Rooms](/wiki/system-design/overload-control-load-shedding-backpressure-waiting-rooms) |
| Painting fails | Give the held credit back automatically |
| A new model version is bad | Send 1% of the jobs to it first, and compare how often people download the results |

---

## Deep dive (interview Q&A)

<toggle>
How do you follow the progress?

The worker writes "job 512, round 12 of 25" to a fast store, and the app listens over Server-Sent Events. If the connection breaks, the app simply asks for the state of job 512. The truth is the job, not the connection. See [Push vs Pull](/wiki/system-design/push-vs-pull).
</toggle>

<toggle>
When do you start more GPUs?

Look at the expected waiting time: jobs in line × seconds per job ÷ cards. Starting a card with its model takes minutes, so also plan with the clock: evenings are busy every day. How busy the card is tells you little, because it is always 100% when it paints.
</toggle>

<toggle>
How do you store 7.5 TB a day?

Object storage behind a CDN. Small versions for the gallery. Move pictures nobody has opened for months to cheaper storage. For free users, delete after a time you have announced. You could also keep only the recipe (text, seed, model version) and paint again when needed, as long as the old model is still available.
</toggle>

<toggle>
How is this different from serving a chat model?

A chat answer has an unknown length and needs growing memory, so requests join and leave all the time. A picture has a **fixed** number of rounds and fixed memory, so the time is known beforehand. That makes planning, waiting times and batches much easier. Compare [Serving LLMs at Scale](/wiki/system-design/serving-llms-at-scale).
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Background job with a queue, storage with links, progress |
| Senior | Fair lines, model already loaded, batches, credits held and returned |
| Staff | Cost per picture, peak against average, safety on both sides, model changes |

---

## Interview cheatsheet

- "It is a queue in front of very expensive workers"
- Accept, give a number, paint later, show progress
- Take users in turn, not orders in turn
- Prefer the card that already has the model
- Check the text before and the picture after
- Hold the credit, take it when done, return it on failure

Source: [Hugging Face Diffusers: Stable Diffusion step by step](https://huggingface.co/docs/diffusers/en/using-diffusers/write_own_pipeline)
