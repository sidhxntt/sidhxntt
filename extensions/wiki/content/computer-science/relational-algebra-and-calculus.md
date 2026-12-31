---
title: "Relational Algebra and Calculus"
slug: "relational-algebra-and-calculus"
section: "Databases & SQL"
group: "Database Theory"
order: 4005
icon: "➗"
cover: "https://images.unsplash.com/photo-1582730147924-d92f4da00252"
coverPosition: "50%"
---

<callout icon="➗" color="green_bg">
<b>Relational algebra is arithmetic with tables. You put tables in and get a table out. That is why everything can be combined.</b>

- <b>Six basic operations</b> are enough: choose rows, choose columns, combine, subtract, multiply, rename
- <b>Algebra says how</b>, calculus says what. SQL looks like the second, and the database turns it into the first
- <b>Why bother?</b> Because every query plan is an algebra expression. Whoever knows it can read plans
</callout>


<table-of-contents />

---

## In plain words

With numbers you know: 3 × (4 + 5) is the same as 3 × 4 + 3 × 5. Both are right, but one may be quicker to work out. You can rearrange because there are rules.

With tables it is the same. "First put all customers together with all orders, and then take only those from Pune" gives the same as "first take the customers from Pune, then add their orders". The second is a thousand times less work.

The database makes use of exactly this. You write down <b>what</b> you want. It turns that into an expression, rearranges it according to the rules, and picks the cheapest form.

Where the comparison stops: numbers are always there. In tables something can be missing (`NULL`), and then some rules apply only with care.

---

## The operations

| Name | Sign | Does | SQL |
|---|---|---|---|
| <b>Selection</b> | σ | Chooses <b>rows</b> | `WHERE` |
| <b>Projection</b> | π | Chooses <b>columns</b> | `SELECT DISTINCT a, b` |
| <b>Union</b> | ∪ | Rows from either | `UNION` |
| <b>Difference</b> | − | Rows only in the first | `EXCEPT` |
| <b>Product</b> | × | Each with each | `CROSS JOIN` |
| <b>Rename</b> | ρ | New name | `AS` |

These six are the basis. The rest can be built from them:

| Name | Sign | Built from |
|---|---|---|
| Intersection | ∩ | R − (R − S) |
| <b>Theta join</b> | ⋈ with a condition | σ(R × S), with any comparison |
| Equijoin | ⋈ | The same, only with = |
| Natural join | ⋈ | Equal on all columns with the same name |
| Outer joins | ⟕ ⟖ ⟗ | Join plus the rows without a partner |
| <b>Division</b> | ÷ | "Who has <b>all</b> of them?" |

A trap: "selection" chooses rows, but the SQL word `SELECT` chooses columns. The names are the wrong way round, for historical reasons.

### All of it in thirty lines

A table is a set of rows. Every operation takes sets and returns a set:

```py
R = lambda *rows: {tuple(sorted(r.items())) for r in rows}                    # a table = a set of rows
rows = lambda t: [dict(r) for r in t]

def select(t, condition):  return R(*(r for r in rows(t) if condition(r)))
def project(t, *columns):  return R(*({c: r[c] for c in columns} for r in rows(t)))
def product(a, b):         return R(*({**x, **y} for x in rows(a) for y in rows(b)))
def rename(t, **new):      return R(*({new.get(k, k): v for k, v in r.items()} for r in rows(t)))
def join(a, b, condition): return select(product(a, b), condition)            # union and difference are already there: | and -

def show(title, t):
    print(title)
    for r in sorted(rows(t), key=str): print("  ", " | ".join(f"{k}={v}" for k, v in r.items()))

books    = R({"author": "Asha", "title": "Trees"}, {"author": "Ben", "title": "Rivers"})
articles = R({"author": "Asha", "topic": "roots"}, {"author": "Chen", "topic": "rain"})

show("books or articles:", project(books, "author") | project(articles, "author"))
show("only books, no articles:", project(books, "author") - project(articles, "author"))
other = rename(articles, author="writer")
show("both together:", project(join(books, other, lambda r: r["author"] == r["writer"]), "author", "title", "topic"))
print("rows in the product:", len(product(books, other)), "| in the join:", len(join(books, other, lambda r: r["author"] == r["writer"])))
```

Output:

```text
books or articles:
   author=Asha
   author=Ben
   author=Chen
only books, no articles:
   author=Ben
both together:
   author=Asha | title=Trees | topic=roots
rows in the product: 4 | in the join: 1
```

The union shows Asha only once: a set knows no duplicates. SQL is laxer here. It only removes duplicates with `DISTINCT` or `UNION`, because that costs work.

---

## Rules for rearranging

![Same result, very different amounts of work](cs-algebra-trees.svg)

| Rule | In words |
|---|---|
| σ<b>a and b</b>(R) = σ<b>a</b>(σ<b>b</b>(R)) | Two conditions can be checked one after the other |
| σ(R ⋈ S) = σ(R) ⋈ S, if the condition concerns only R | <b>Filter before joining</b> |
| π early | Drop unneeded columns as soon as possible |
| R ⋈ S = S ⋈ R | Either table can come first |
| (R ⋈ S) ⋈ T = R ⋈ (S ⋈ T) | The order of the joins is free |

The database applies this by itself. Look: the condition stands at the <b>end</b> of the query, but is carried out at the <b>beginning</b>.

```sql
CREATE TABLE customer (id int PRIMARY KEY, city text);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int, total int);
INSERT INTO customer SELECT i, 'city ' || i % 1000 FROM generate_series(1, 20000) i;
INSERT INTO orders SELECT i, i % 20000 + 1, i % 90 FROM generate_series(1, 100000) i;
ANALYZE;
EXPLAIN (COSTS OFF) SELECT o.id FROM orders o JOIN customer c ON c.id = o.customer_id WHERE c.city = 'city 7';
```

Output:

```text
                  QUERY PLAN
-----------------------------------------------
 Hash Join
   Hash Cond: (o.customer_id = c.id)
   ->  Seq Scan on orders o
   ->  Hash
         ->  Seq Scan on customer c
               Filter: (city = 'city 7'::text)
```

Read a plan from the inside to the outside. `Filter` sits directly at `Seq Scan on customer`, below the join.

With four tables there are already 120 ways to order the joins as a tree, with ten more than 17 billion. So databases do not try all of them out for large queries.

```py
from math import factorial
for n in (2, 3, 4, 6, 10): print(f"{n:>2} tables: {factorial(2 * n - 2) // factorial(n - 1):>17,} ways")
```

Output:

```text
 2 tables:                 2 ways
 3 tables:                12 ways
 4 tables:               120 ways
 6 tables:            30,240 ways
10 tables:    17,643,225,600 ways
```

---

## Division: "who has all of them?"

Who has read <b>every</b> compulsory book? There is no single word for this in SQL. Two ways:

```sql
CREATE TABLE has_read (name text, book text);
CREATE TABLE compulsory (book text);
INSERT INTO has_read VALUES ('Asha','Trees'),('Asha','Rivers'),('Asha','Stars'),('Ben','Trees'),('Chen','Trees'),('Chen','Rivers');
INSERT INTO compulsory VALUES ('Trees'),('Rivers');

SELECT name FROM has_read JOIN compulsory USING (book) GROUP BY name HAVING count(*) = (SELECT count(*) FROM compulsory) ORDER BY name;

SELECT DISTINCT name FROM has_read h WHERE NOT EXISTS (
  SELECT 1 FROM compulsory c WHERE NOT EXISTS (
    SELECT 1 FROM has_read x WHERE x.name = h.name AND x.book = c.book)) ORDER BY name;
```

Output:

```text
 name
------
 Asha
 Chen

 name
------
 Asha
 Chen
```

- The first <b>counts</b>: as many hits as there are compulsory books.
- The second says it with double negation: "there is <b>no</b> compulsory book that this person has <b>not</b> read".

---

## Relational calculus: only the "what"

Algebra is a recipe: first this, then that. Calculus is a description of the finished dish.

- <b>Tuple calculus:</b> variables stand for whole rows. `{ t.name | customer(t) and t.city = 'Pune' }`
- <b>Domain calculus:</b> variables stand for single values. `{ n | ∃c: customer(n, c) and c = 'Pune' }`

Two signs: <b>∃</b> "there is", <b>∀</b> "for all".

If this reminds you of something: a Python list comprehension is almost exactly the same.

```py
customer = [("Asha", "Pune"), ("Ben", "Delhi"), ("Chen", "Pune")]
print({name for name, city in customer if city == "Pune"})                                # tuple calculus, nearly word for word
print(all(len(name) > 2 for name, _ in customer), any(city == "Goa" for _, city in customer))   # for all, there is
```

Output:

```text
{'Chen', 'Asha'}
True False
```

Edgar Codd showed that algebra and (safe) calculus can express the <b>same</b> questions. That is the reason why SQL works: you write down the "what", and there is guaranteed to be a "how" for it. A language that can do as much as this is called <b>relationally complete</b>.

What neither can do: count and add up, and follow a chain of unknown length ("all bosses above me"). SQL has gone beyond this: `GROUP BY` and [CTEs and Recursive Queries](/wiki/computer-science/ctes-and-recursive-queries).

---

## Common mistakes

- <b>Confusing σ and `SELECT`.</b> σ = rows.
- <b>Forgetting that sets have no duplicates</b>, but SQL tables do.
- <b>`NATURAL JOIN` in real code.</b> It joins on all columns with the same name. If someone adds `created_at` to both, the query silently gives nonsense.
- <b>Pulling the filter of an outer join forward or back.</b> The rule does not simply apply there: [SQL Joins](/wiki/computer-science/sql-joins).

---

## Deep dive (interview Q&A)

<toggle>
What are the basic operations of relational algebra?

Selection, projection, union, difference, Cartesian product and rename. Join, intersection and division can be derived from these.
</toggle>

<toggle>
What is the difference between algebra and calculus?

Algebra is procedural: a sequence of operations. Calculus is declarative: a description of the result. Both have the same expressive power.
</toggle>

<toggle>
What use is it to the query optimiser?

It turns SQL into an algebra tree and uses equivalence rules to find a cheaper tree with the same result.
</toggle>

<toggle>
What does "push down the filter" mean?

Carrying out selections before joins, so that less data has to be joined.
</toggle>

<toggle>
How do you express "for all" in SQL?

With double `NOT EXISTS`, or by comparing counts.
</toggle>

---

## Interview cheatsheet

- σ rows, π columns, × each with each.
- Table in, table out.
- Filter before join.
- Division = double NOT EXISTS.
- SQL: calculus outside, algebra inside.

## Where this leads

- [SQL Joins](/wiki/computer-science/sql-joins): the joins in practice
- [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side): reading plans and making them faster
- [Database Optimization Techniques](/wiki/system-design/database-optimization-techniques): slow queries in large systems
- [Apache Spark and Distributed Computing](/wiki/computer-science/apache-spark-and-distributed-computing): the same tree, spread over a hundred machines

Sources: [PostgreSQL manual](https://www.postgresql.org/docs/current/). The programs were run in Python and PostgreSQL 16.
