---
title: "Linked Lists"
slug: "linked-lists"
section: "Programming & Algorithms"
group: "Data Structures"
order: 2009
icon: "🔗"
cover: "https://images.unsplash.com/photo-1600987608520-29713f8cc23e"
coverPosition: "50%"
---

<callout icon="🔗" color="yellow_bg">
<b>A linked list is a treasure hunt: every item holds a note saying where the next one is.</b>

- Adding or removing next to an item you already hold is O(1). Nothing has to move
- Finding item number 500 means following 499 notes
- On its own it is rarely the best choice. Combined with a hash table it is excellent, and that is how many caches work
</callout>


<table-of-contents />

---

## In plain words

In a cinema row (an array) everybody sits side by side. In a treasure hunt each clue can be anywhere in town, and it tells you where to go next.

Want to add a clue between two others? Change one note, write one more. Nobody else is disturbed. Want the tenth clue? You must follow the first nine.

If you lose one note, you lose everything after it.

Where the comparison stops: walking across town takes minutes. Following a pointer takes nanoseconds, but it may be a hundred times slower than reading a neighbour, because the next item is probably not in the CPU's cache.

---

## The parts

- <b>Node:</b> one item, with a value and a reference to the next node.
- <b>Head:</b> the first node. Lose it and the list is gone.
- <b>Tail:</b> the last node. Its "next" is empty (`None`, `null`).
- <b>Singly linked:</b> each node knows the next one.
- <b>Doubly linked:</b> each node also knows the previous one, so you can walk back and remove yourself.
- <b>Circular:</b> the last points to the first, for things that go round and round.

![Inserting means changing two arrows](cs-list-insert.svg)

```py
class Node:
    def __init__(self, value, next=None): self.value, self.next = value, next

def show(head):
    out = []
    while head: out.append(str(head.value)); head = head.next
    return " -> ".join(out)

head = Node("bread", Node("milk", Node("eggs")))
print(show(head))
milk = head.next
milk.next = Node("butter", milk.next)          # insert after milk: two arrows
print(show(head))
head.next = head.next.next                     # remove milk: one arrow
print(show(head))
```

Output:

```text
bread -> milk -> eggs
bread -> milk -> butter -> eggs
bread -> butter -> eggs
```

Order matters when inserting. First point the new node at the rest, then point the old node at the new one. The other way round you lose the rest of the list.

---

## Costs, next to an array

| Operation | Linked list | Array |
| --- | --- | --- |
| Get item number i | O(n) | O(1) |
| Add at the front | O(1) | O(n) |
| Add at the end | O(1) if you keep the tail | O(1) amortised |
| Insert or remove at a node you hold | O(1), needs a doubly linked list to remove | O(n) |
| Search | O(n) | O(n) |
| Memory per item | Value plus one or two pointers | Just the value |
| Friendly to the CPU cache | No | Yes |

People like to say "insertion is O(1)". That is only true once you are <b>at</b> the place. Getting there is O(n).

### Measure it

This C program adds up 5 million numbers three ways: from an array, from a list whose nodes happen to lie in order, and from a list whose nodes are scattered over memory, as they are after a long day of adding and removing.

```bash
cat > walk.c <<'C'
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
#define N 5000000
typedef struct Node { long v; struct Node *next; } Node;
static double now(void){ struct timespec t; clock_gettime(CLOCK_MONOTONIC,&t); return t.tv_sec+t.tv_nsec/1e9; }
static double walk(Node *h, long *sum){ double t=now(); long s=0; for(;h;h=h->next) s+=h->v; *sum=s; return now()-t; }
int main(void){
  long *a=malloc(N*sizeof *a), s1=0,s2,s3; Node *n=malloc(N*sizeof *n); int *p=malloc(N*sizeof *p);
  for(int i=0;i<N;i++){ a[i]=n[i].v=i; p[i]=i; }
  double t=now(); for(int i=0;i<N;i++) s1+=a[i]; double arr=now()-t;
  for(int i=0;i<N;i++) n[i].next = i+1<N ? &n[i+1] : 0;
  double ordered=walk(&n[0],&s2);
  for(int i=N-1;i>0;i--){ int j=rand()%(i+1),x=p[i]; p[i]=p[j]; p[j]=x; }
  for(int i=0;i<N;i++) n[p[i]].next = i+1<N ? &n[p[i+1]] : 0;
  double scattered=walk(&n[p[0]],&s3);
  printf("same sums: %s\narray %.1f ms | list, nodes in order %.1f ms | list, nodes scattered %.1f ms\n", s1==s2&&s2==s3?"yes":"no", arr*1e3, ordered*1e3, scattered*1e3);
}
C
gcc -O1 -o walk walk.c && ./walk
```

Output:

```text
same sums: yes
array 2.6 ms | list, nodes in order 8.0 ms | list, nodes scattered 656.9 ms
```

Same number of steps every time. The scattered list is slower only because nearly every step has to fetch a new piece of memory.

---

## Four classic moves

### 1) Reverse it

Walk along and turn each arrow round. Three names are enough: the one before, the current one and the next.

```py
class Node:
    def __init__(self, value, next=None): self.value, self.next = value, next
def show(h):
    out = []
    while h: out.append(str(h.value)); h = h.next
    return " -> ".join(out)

def reverse(head):
    before = None
    while head:
        after = head.next          # remember the rest before cutting
        head.next = before         # turn the arrow
        before, head = head, after
    return before

print(show(reverse(Node(1, Node(2, Node(3, Node(4)))))))
```

Output:

```text
4 -> 3 -> 2 -> 1
```

### 2) Find the middle: slow and fast

Two walkers. One takes single steps, the other double steps. When the fast one reaches the end, the slow one is in the middle.

### 3) Detect a circle

Same two walkers. If the list loops, the fast one comes round and meets the slow one, like runners on a track. If the fast one reaches an end, there is no loop.

```py
class Node:
    def __init__(self, value, next=None): self.value, self.next = value, next

def middle(h):
    slow = fast = h
    while fast and fast.next: slow, fast = slow.next, fast.next.next
    return slow.value
def has_loop(h):
    slow = fast = h
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast: return True
    return False

e = Node(5); chain = Node(1, Node(2, Node(3, Node(4, e))))
print("middle:", middle(chain), "| loop:", has_loop(chain))
e.next = chain.next                       # 5 now points back to 2
print("loop:", has_loop(chain))
```

Output:

```text
middle: 3 | loop: False
loop: True
```

### 4) A dummy head

Special cases at the front ("what if I remove the first node?") disappear if you put a fake node before the list and always work with "the node before".

---

## Where they are really used

- <b>LRU caches:</b> a doubly linked list keeps the order of use, a hash table finds the node at once: [LRU Lists and Time to Live](/wiki/computer-science/lru-lists-and-time-to-live).
- <b>Hash tables:</b> entries that land in the same slot can hang there as a short list: [Hash Tables and Hash Functions](/wiki/computer-science/hash-tables-and-hash-functions).
- <b>Operating systems:</b> lists of processes, free memory blocks and open files.
- <b>Undo history</b> and "next / previous" in a player.
- <b>Git:</b> every commit points to its parent: [Git and GitHub](/wiki/computer-science/git-and-github).

For ordinary program code, reach for an array first.

---

## Common mistakes

- Losing the rest of the list by changing an arrow before saving where it pointed.
- Forgetting the empty list and the list with one node.
- Updating `next` but not `prev` in a doubly linked list.
- Walking without a stop in a list that has become a circle.

---

## Deep dive (interview Q&A)

<toggle>
When is a linked list better than an array?

When you hold references to nodes and must often remove or move them in O(1), as in an LRU cache, or when you add at the front all the time.
</toggle>

<toggle>
Why is it slower to walk through, even though both are O(n)?

Nodes are scattered in memory, so many steps miss the cache. Array items arrive several at a time.
</toggle>

<toggle>
How do you delete a node in a singly linked list if you only have that node?

Copy the value of the next node into it and skip the next node. This does not work for the last one.
</toggle>

<toggle>
How do you find the third node from the end in one pass?

Let one walker go three steps ahead, then move both. When the first one falls off the end, the second one is there.
</toggle>

---

## Interview cheatsheet

- Insert: new node points first, then the old one points to it.
- Reverse: before, current, after.
- Slow and fast walkers: middle, loop.
- O(1) insertion only counts if you are already there.
- Hash table + doubly linked list = LRU.

## Where this leads

- [LLD: LRU Cache](/wiki/system-design/lld-lru-cache): the full class design, as asked in interviews
- [Invalidation , Freshness, Eviction & Sizing](/wiki/system-design/invalidation-freshness-eviction-sizing): what to remove from a full cache
- [Blockchain](/wiki/computer-science/blockchain): a linked list whose arrows cannot be forged

Sources: [Python collections](https://docs.python.org/3/library/collections.html). All programs were run in Python 3.
