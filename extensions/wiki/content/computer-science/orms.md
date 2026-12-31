---
title: "ORMs"
slug: "orms"
section: "Backend & Frontend"
group: "Backend"
order: 5003
icon: "🔄"
cover: "https://images.unsplash.com/photo-1611462985358-60d3498e0364"
coverPosition: "50%"
---

<callout icon="🪞" color="green_bg">
<b>An ORM translates between objects in your program and rows in the database. It saves a lot of typing, but it does not save you from knowing SQL.</b>

- Class = table, object = row, attribute = column
- <b>N+1:</b> one harmless line in a loop sends hundreds of queries. The most frequent performance problem of all
- Always have the SQL displayed while developing. Then there are no surprises
</callout>


<table-of-contents />

---

## In plain words

You work with a colleague who only speaks Japanese. You have an <b>interpreter</b>.

- You say: "Please give me Asha's orders." The interpreter says it in Japanese and brings back the answer in your language. Wonderful.
- But if you say: "Give me the first order. And its customer. Now the second. And its customer...", he walks back and forth a hundred times. He does exactly what you say. He does not point out that one sentence would have been enough.
- And with something really tricky you wish you could speak Japanese yourself.

The ORM (<b>object-relational mapper</b>) is this interpreter. The database speaks SQL, your program speaks objects.

Where the comparison stops: an interpreter would shake his head after the tenth walk. The ORM never complains. You have to count the trips yourself.

---

## Why do the two not fit together?

| In the program | In the database |
| --- | --- |
| An order <b>has</b> a list of items | Two tables, the item points to the order |
| Inheritance: a dog is an animal | There is no such thing |
| Two variables, the same object | Identity through the primary key |
| <code>None</code> | <code>NULL</code>, with its own logic |
| You follow pointers one by one | You ask for sets in one go |

This is called the <b>object-relational impedance mismatch</b>. The last line is the most important one: programs think in <b>steps</b>, databases in <b>sets</b>.

---

## First steps

With SQLAlchemy, the most widespread ORM for Python:

```py
from sqlalchemy import ForeignKey, String, create_engine, event, func, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, selectinload, joinedload, raiseload

class Base(DeclarativeBase): pass
class Author(Base):
    __tablename__ = "authors"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    books: Mapped[list["Book"]] = relationship(back_populates="author", cascade="all, delete-orphan")
class Book(Base):
    __tablename__ = "books"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    author_id: Mapped[int] = mapped_column(ForeignKey("authors.id"), index=True)
    author: Mapped[Author] = relationship(back_populates="books")

engine = create_engine("sqlite://"); Base.metadata.create_all(engine)
sql = []; event.listen(engine, "before_cursor_execute", lambda conn, cur, stmt, *a: sql.append(" ".join(stmt.split())))

with Session(engine) as s:
    s.add(Author(name="Asha", books=[Book(title="Rain"), Book(title="Dust")])); s.commit()
    a = s.scalars(select(Author).where(Author.name == "Asha")).one()
    a.name = "Asha Rao"                                     # just change the attribute
    a.books.append(Book(title="Light")); s.commit()
    print(a.name, [b.title for b in a.books])
for q in sql[:3] + [q for q in sql if q.startswith("UPDATE")]: print("  ", q)
```

Output:

```text
Asha Rao ['Rain', 'Dust', 'Light']
   INSERT INTO authors (name) VALUES (?)
   INSERT INTO books (title, author_id) VALUES (?, ?) RETURNING id
   INSERT INTO books (title, author_id) VALUES (?, ?) RETURNING id
   UPDATE authors SET name=? WHERE authors.id = ?
```

Nowhere did we write SQL. The database still saw nothing else. And note the question marks: the ORM uses <b>parameters</b>, so ordinary queries are safe against injection: [Dynamic SQL](/wiki/computer-science/dynamic-sql).

### The session: a shopping basket

You put changes in, and at the checkout everything is paid for at once.

| | |
| --- | --- |
| <b>Identity map</b> | The same row = the same object. Asked for twice, only one exists |
| <b>Unit of work</b> | It remembers what has changed and works out the order: first the author, then the book |
| <b>flush</b> | Send the SQL, but the transaction is still open |
| <b>commit</b> | Final |
| <b>rollback</b> | All back to the beginning |

One session per request. Not one for the whole program, and never shared between threads.

---

## The N+1 problem

![One question and then one for each result](cs-n-plus-one.svg)

```py
with Session(engine) as s:
    s.add_all(Author(name=f"author {i}", books=[Book(title=f"book {i}.{j}") for j in range(3)]) for i in range(100)); s.commit()

def count(name, stmt):
    with Session(engine) as s:
        sql.clear(); n = sum(len(a.books) for a in s.scalars(stmt).unique())        # looks completely harmless
        print(f"{name:<26}{len(sql):>4} queries, {n} books")
count("lazy (the default)", select(Author))
count("eager, second query", select(Author).options(selectinload(Author.books)))
count("eager, with a join", select(Author).options(joinedload(Author.books)))
with Session(engine) as s:
    sql.clear(); s.execute(select(Author.name, func.count(Book.id)).join(Book).group_by(Author.id)).all(); print(f"{'only count':<26}{len(sql):>4} query, and no objects at all")
```

Output:

```text
lazy (the default)         102 queries, 303 books
eager, second query          2 queries, 303 books
eager, with a join           1 queries, 303 books
only count                   1 query, and no objects at all
```

With a database in the same city one trip takes perhaps 1 ms. 102 queries are then a tenth of a second, for nothing. With ten times as many authors, one second. On your laptop with three rows of test data you notice <b>nothing</b>.

| | <b>Lazy</b> | <b>Eager</b> |
| --- | --- | --- |
| When | On the first access | At once |
| Good | If you rarely need it | If you know that you need it |
| Bad | In every loop | If you fetch half the database along with it |

Three ways to find it: display the SQL (<code>echo=True</code>), count queries in tests, or forbid it completely:

```py
with Session(engine) as s:
    a = s.scalars(select(Author).options(raiseload("*"))).first()
    try: a.books
    except Exception as e: print(type(e).__name__, "-", str(e).split(";")[0])
```

Output:

```text
InvalidRequestError - 'Author.books' is not available due to lazy='raise'
```

A loud error while developing is better than quiet slowness for the customers.

---

## Two schools

| | <b>Active Record</b> | <b>Data Mapper</b> |
| --- | --- | --- |
| Who saves? | The object itself: <code>user.save()</code> | A third party: <code>session.add(user)</code> |
| Feels | Simple, quick | More to learn |
| Objects | Know the database | Know nothing about it, easy to test |
| Examples | Django, Rails, Laravel | SQLAlchemy, Hibernate, Doctrine |

In the JavaScript world there are also <b>Prisma</b> (own description file, generates the code) and <b>Drizzle</b> (very close to SQL).

---

## Changing the table: migrations

Tomorrow the author needs a country. Changing the class does <b>not</b> change the table. For that there are <b>migrations</b>: small, numbered steps that lie in Git and are carried out one after the other everywhere (Alembic, Django migrations, Flyway).

- <b>Read what is generated.</b> A renamed column often looks like "delete the old one, create a new one" to the tool. Your data would be gone.
- On large tables add first, fill in small portions, switch over, and only later remove: [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations).

---

## When SQL after all?

```py
from sqlalchemy import text
with Session(engine) as s:
    sql.clear(); s.execute(text("UPDATE books SET title = upper(title) WHERE author_id <= :n"), {"n": 50}); print("one command for 150 rows:", len(sql), "query")
    s.rollback(); sql.clear()
    for b in s.scalars(select(Book).where(Book.author_id <= 50)): b.title = b.title.upper()
    s.flush(); print("as objects: loads them all, then sends", len(sql), "statements (the ORM bundles the changes)")
    s.rollback()
```

Output:

```text
one command for 150 rows: 1 query
as objects: loads them all, then sends 2 statements (the ORM bundles the changes)
```

| Good with the ORM | Better with SQL |
| --- | --- |
| Create, read, change, delete single things | Reports with many groups |
| Forms, APIs | [Window Functions](/wiki/computer-science/window-functions), recursive queries |
| Objects with relations | Changing a million rows |
| | Everything for which you already have the perfect query |

You do not have to decide. Most good projects use both. Something in between are <b>query builders</b> and <b>micro-ORMs</b> (Dapper): you write the SQL, they turn the rows into objects.

---

## For and against, honestly

| For | Against |
| --- | --- |
| Much less repetitive code | You no longer see what is happening |
| Safe parameters by default | N+1 |
| Types, completion, refactoring | One more large tool to learn |
| Migrations | Special features of the database are hard to reach |

"You can change the database at any time" is often mentioned as an advantage. In practice it hardly ever happens, and if it does, the ORM is the smallest problem.

---

## Common mistakes

- <b>Not looking at the SQL.</b>
- <b>Loading everything, then counting in Python.</b> <code>len(all())</code> instead of <code>count()</code>.
- <b>Forgetting indexes.</b> The ORM usually does not create any for foreign keys by itself: [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side).
- <b>Sending database objects straight out as JSON.</b> Suddenly the password hash is included. Use your own class for the answer.
- <b>Accessing relations after the session is closed.</b> <code>DetachedInstanceError</code>.
- <b>Gluing text into <code>text(...)</code>.</b> There the ORM no longer protects you.

---

## Deep dive (interview Q&A)

<toggle>
What is the N+1 problem?

One query fetches N objects, and then one more query is sent for each to load something related. Solution: eager loading, or one query with a join.
</toggle>

<toggle>
What is the difference between lazy and eager loading?

Lazy loads relations on first access, eager together with the main object. Lazy saves work if they are not needed, but causes N+1 in loops.
</toggle>

<toggle>
What is the difference between Active Record and Data Mapper?

With Active Record the object contains its own saving. With Data Mapper a separate layer takes care of it, and the objects stay free of the database.
</toggle>

<toggle>
What does a session do?

It keeps track of loaded and changed objects, makes sure that each row exists only once, and writes everything in one transaction.
</toggle>

<toggle>
Does an ORM protect against SQL injection?

With its normal queries yes, because it uses parameters. Not if you glue text into raw SQL.
</toggle>

<toggle>
When would you not use an ORM?

For mass changes, complicated evaluations, and if every millisecond counts and you need full control of the query.
</toggle>

---

## Interview cheatsheet

- Class, object, attribute = table, row, column.
- N+1: count your queries.
- Session: basket, commit: checkout.
- Read migrations before running them.
- ORM for objects, SQL for sets.

## Where this leads

- [SQL Joins](/wiki/computer-science/sql-joins): what eager loading does underneath
- [Indexes from the Query's Side](/wiki/computer-science/indexes-from-the-querys-side): why a foreign key needs one
- [Dynamic SQL](/wiki/computer-science/dynamic-sql): when you do write SQL yourself
- [Database Optimization Techniques](/wiki/system-design/database-optimization-techniques): slow queries in large systems

Sources: own runs with SQLAlchemy 2.1 and SQLite in Python 3.13. Django, Prisma and the others are only described, not tried out.
