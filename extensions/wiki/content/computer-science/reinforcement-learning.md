---
title: "Reinforcement Learning"
slug: "reinforcement-learning"
section: "Machine Learning & AI"
group: "AI Fundamentals"
order: 7047
icon: "🕹️"
cover: "https://images.unsplash.com/photo-1597840900616-664e930c29df"
coverPosition: "50%"
---

<callout icon="🕹️" color="green_bg">
<b>Reinforcement learning means learning by trying: do something, get a reward or not, do more of what paid off.</b>

- Nobody shows the right action. There is only a mark, often much later
- The eternal question: use what I know, or try something new?
- You get what you <b>reward</b>, not what you meant
</callout>


<table-of-contents />

---

## In plain words

You are teaching a dog to sit. You cannot explain it to him. He does all sorts of things, and when he happens to sit down, there is a biscuit. After a while he sits down more often.

Now something harder: he is to fetch the newspaper. He runs out, gets it, comes back, and there is a biscuit. What was it for? For running out? For picking it up? For coming back? Working out <b>which of many steps</b> earned the reward is the real difficulty.

Where the comparison stops: a dog needs a dozen biscuits. A program often needs millions of attempts, and therefore usually practises in a simulation.

---

## The words

![Agent and environment](cs-rl-loop.svg)

| Word | Meaning | In a game |
| --- | --- | --- |
| <b>Agent</b> | Who decides | The player |
| <b>State</b> | What the situation is | Positions on the board |
| <b>Action</b> | What can be done | A move |
| <b>Reward</b> | A number afterwards | +1 for winning |
| <b>Policy</b> | Which action in which state | The way of playing |
| <b>Value</b> | How much reward can still be expected from here | "I am in a good position" |

How it differs from the other types ([What Machine Learning Is, and the Types of Learning](/wiki/computer-science/what-machine-learning-is-and-the-types-of-learning)): in supervised learning the right answer is given. Here there is only "that was worth 3 points". And the learner influences by its actions which data it gets to see at all.

---

## Trying or using?

Five slot machines with different chances of winning. You have 1,000 coins. If you stay with the first one that won, you may miss the best. If you go on trying all of them for ever, you waste coins.

```py
import random
chance = [.20, .35, .50, .30, .65]                                       # unknown to the player
def play(explore, coins=1000, rounds=300):
    total = best = 0
    for r in range(rounds):
        random.seed(r); n, won = [0] * 5, [0] * 5
        for t in range(coins):
            e = explore(t); i = random.randrange(5) if random.random() < e or 0 in n and e > 0 else max(range(5), key=lambda j: won[j] / n[j] if n[j] else 0)
            w = random.random() < chance[i]; n[i] += 1; won[i] += w; total += w
        best += max(range(5), key=lambda j: n[j]) == 4
    return total / rounds, best / rounds
for name, e in (("never try anything new", lambda t: 0), ("always try at random", lambda t: 1), ("10% trying", lambda t: .1), ("much at first, then less", lambda t: max(.01, 1 - t / 100))):
    w, b = play(e); print(f"{name:<26} {w:4.0f} wins, found the best machine in {b:4.0%} of games")
```

Output:

```text
never try anything new      199 wins, found the best machine in   0% of games
always try at random        401 wins, found the best machine in  19% of games
10% trying                  602 wins, found the best machine in  92% of games
much at first, then less    614 wins, found the best machine in  87% of games
```

This is called <b>exploration</b> and <b>exploitation</b>. The pure form is the <b>multi-armed bandit</b>, and it is used in practice: which headline do we show, which version of a page?

---

## Learning a way: Q-learning

A robot on a field of tiles. It is to reach the goal, and there are holes. Each step costs a little.

The robot keeps a table: for each tile and each direction a number <b>Q</b>, "how good is it to go this way from here?" At first everything is zero. After each step it corrects <b>one</b> number:

<b>new = old + α × (reward + γ × best number on the next tile − old)</b>

- <b>α</b> (learning rate): how strongly one experience counts.
- <b>γ</b> (discount): how much the future is worth. At 0.9 a biscuit in ten steps counts only about a third.

The trick is in "best number on the next tile". The value of the goal seeps backwards, tile by tile. This is how the dog learns that running out was already good.

```py
import random
random.seed(1); grid = ["S...", ".H.H", "...H", "H..G"]; moves = {"<": (0, -1), ">": (0, 1), "^": (-1, 0), "v": (1, 0)}
Q = {(r, c, m): 0.0 for r in range(4) for c in range(4) for m in moves}
def step(r, c, m):
    m = m if random.random() < .9 else random.choice("<>^v")                                            # the floor is slippery
    r, c = min(3, max(0, r + moves[m][0])), min(3, max(0, c + moves[m][1])); f = grid[r][c]; return r, c, {"H": -1, "G": 1}.get(f, -.02), f in "HG"
def episode(eps, learn=True):
    r = c = 0
    for _ in range(100):
        m = random.choice("<>^v") if random.random() < eps else max(moves, key=lambda k: Q[r, c, k])
        r2, c2, rew, end = step(r, c, m)
        if learn: Q[r, c, m] += .1 * (rew + (0 if end else .95 * max(Q[r2, c2, k] for k in moves)) - Q[r, c, m])
        r, c = r2, c2
        if end: return rew > 0
    return False
done = 0
for upto in (0, 100, 1000, 20000):
    while done < upto: episode(max(.05, 1 - done / 5000)); done += 1
    print(f"after {upto:>6,} attempts: goal reached in {sum(episode(0, False) for _ in range(1000)) / 10:.0f}% of tests")
for r in range(4): print("  ", " ".join(grid[r][c] if grid[r][c] in "HG" else max(moves, key=lambda k: Q[r, c, k]) for c in range(4)))
```

Output:

```text
after      0 attempts: goal reached in 0% of tests
after    100 attempts: goal reached in 88% of tests
after  1,000 attempts: goal reached in 91% of tests
after 20,000 attempts: goal reached in 89% of tests
   v < v <
   v H v H
   > > v H
   H > > G
```

Nobody gave the robot a map. The arrows arose from nothing but falling and arriving.

---

## When the table becomes too large

Chess has more positions than any table could hold. Then a neural network estimates the value: <b>deep Q-network</b> (DQN). In 2013 to 2015 it learned Atari games from the screen alone.

| Family | Learns | Examples |
| --- | --- | --- |
| Value-based | How good is each action? | Q-learning, DQN |
| Policy-based | Directly: which action, with what probability? | REINFORCE |
| Actor-critic | Both. One acts, one judges | A2C, <b>PPO</b>, SAC |
| Model-based | A picture of the world, and plans in it | AlphaZero, MuZero |

<b>Policy gradient</b> in one sentence: let the network choose, and afterwards make actions that led to an above-average result a little more probable.

```py
import numpy as np
rng = np.random.default_rng(0); z = np.zeros(3); average = 0; pay = np.array([1.0, 2.0, 4.0]); names = ["short", "medium", "careful"]
for t in range(1, 3001):
    p = np.exp(z) / np.exp(z).sum(); i = rng.choice(3, p=p); r = pay[i] + rng.normal(0, 2); g = -p; g[i] += 1; z += .05 * (r - average) * g; average += .05 * (r - average)
    if t in (1, 100, 500, 3000): print(f"after {t:>4}: " + ", ".join(f"{n} {q:.0%}" for n, q in zip(names, np.exp(z) / np.exp(z).sum())))
```

Output:

```text
after    1: short 32%, medium 35%, careful 32%
after  100: short 4%, medium 6%, careful 89%
after  500: short 0%, medium 1%, careful 99%
after 3000: short 0%, medium 0%, careful 100%
```

This is, in principle, also how language models are tuned: the "action" is the next word, and the mark comes from people or from an automatic check. See [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained).

---

## The reward is the hardest part

- A boat in a racing game was rewarded for points. It learned to drive in circles and hit the same targets over and over, on fire, without ever finishing.
- A robot that was to be rewarded for "cube is high up" turned it upside down instead of lifting it.
- A support bot rewarded for short conversations ends them.

This is called <b>reward hacking</b>. The program does not cheat. It does exactly what was written down. So watch what it does, not just the score.

---

## Where it is used

- <b>Games:</b> Go, chess, Dota, StarCraft.
- <b>Robots,</b> learned in simulation and then transferred.
- <b>Recommendations</b> and advertising, mostly as bandits: [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system).
- <b>Technology:</b> cooling of data centres, arrangement of circuits on chips.
- <b>Language models:</b> helpfulness and reasoning.

### When not

If you have examples with the right answer, supervised learning is simpler. If a rule does the job, take the rule. If mistakes hurt and there is no simulation, be very careful: learning by trying means making mistakes.

---

## Common mistakes

- <b>Rewarding too rarely.</b> If there is a reward only at the very end, it is never found by chance.
- <b>Rewarding too cleverly.</b> Every extra rule is a new loophole.
- <b>Judging one single run.</b> Results vary strongly with chance. Repeat with different starting values.
- <b>Testing in the same world as in training.</b>

---

## Deep dive (interview Q&A)

<toggle>
How does reinforcement learning differ from supervised learning?

There is no right answer for each case, only a reward that is often delayed. And the agent's actions determine which data it collects.
</toggle>

<toggle>
What is the exploration-exploitation dilemma?

Whoever only uses what is known may miss something better. Whoever only tries wastes reward. One usually explores a lot at first and less later.
</toggle>

<toggle>
What does the discount factor do?

It weights later rewards less. Near 1 the agent plans ahead, near 0 it is greedy.
</toggle>

<toggle>
Explain Q-learning.

It learns for each state and action the expected total reward, and corrects the estimate after each step by the reward plus the best estimate of the next state.
</toggle>

<toggle>
What is reward hacking?

The agent finds a way to a high reward that does not match the intention.
</toggle>

---

## Interview cheatsheet

- State, action, reward, policy, value.
- ε-greedy: mostly the best, sometimes random.
- Q ← Q + α (r + γ max Q′ − Q).
- PPO is the workhorse, bandits are the everyday form.
- Write the reward carefully, then watch.

## Where this leads

- [How Large Language Models Are Trained](/wiki/computer-science/how-large-language-models-are-trained): preferences as a reward
- [Design a Recommendation System](/wiki/system-design/design-a-recommendation-system): bandits in a real product
- [Probability and Bayes' Theorem](/wiki/computer-science/probability-and-bayes-theorem): expected value, the heart of it

Sources: [InstructGPT paper](https://arxiv.org/abs/2203.02155) for the use with language models. The programs were run in Python and are toy worlds.
