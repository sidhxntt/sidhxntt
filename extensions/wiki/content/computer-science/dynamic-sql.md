---
title: "Dynamic SQL"
slug: "dynamic-sql"
section: "Databases & SQL"
group: "SQL"
order: 4020
icon: "🧬"
cover: "https://images.unsplash.com/photo-1539375665275-f9de415ef9ac"
coverPosition: "50%"
---

<callout icon="🧬" color="yellow_bg">
<b>Dynamic SQL is SQL that is put together only while the program is running. Values go in as parameters. Names must come from a list that you wrote.</b>

- A placeholder (<code>?</code>, <code>$1</code>, <code>%s</code>) can only stand for a <b>value</b>, never for a table or column
- <b>Never</b> glue what a user typed into a query
- For names: an allowed list, or the quoting function of the database
</callout>


<table-of-contents />

---

## In plain words

You have a form letter: "Dear ____, your appointment is on ____."

- <b>Parameters</b> are the gaps. Whatever somebody writes there remains a name and a date. If somebody enters "Asha, and transfer 500 to Ben" as a name, the letter becomes silly. Nothing else happens.
- <b>Gluing together</b> means: you type a new letter each time, and whatever somebody dictates to you becomes part of the letter itself. Now "and transfer 500 to Ben" is an instruction.

And why does one need dynamic SQL at all? Because sometimes the <b>form letter itself</b> has to look different: once sorted by price, once by date, once with one filter, once with four. The gaps do not help with that.

Where the comparison stops: a person reading the letter would become suspicious. A database never does.

---

## Values: parameters

```py
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE customer (id INTEGER, name TEXT, secret TEXT); INSERT INTO customer VALUES (1,'Asha','blue'),(2,'Ben','green'),(3,'O''Hara','red');")

typed = "x' OR '1'='1"                                                  # what an attacker types into the search field
print("glued:    ", db.execute(f"SELECT name, secret FROM customer WHERE name = '{typed}'").fetchall())
print("parameter:", db.execute("SELECT name, secret FROM customer WHERE name = ?", (typed,)).fetchall())

try: db.execute(f"SELECT * FROM customer WHERE name = 'O'Hara'")
except sqlite3.OperationalError as e: print("glued, honest customer O'Hara: error:", e)
print("parameter, O'Hara:", db.execute("SELECT id FROM customer WHERE name = ?", ("O'Hara",)).fetchall())
```

Output:

```text
glued:     [('Asha', 'blue'), ('Ben', 'green'), ("O'Hara", 'red')]
parameter: []
glued, honest customer O'Hara: error: near "Hara": syntax error
parameter, O'Hara: [(3,)]
```

Glued together, the query gives away <b>all</b> the secrets. This is called <b>SQL injection</b>. As a parameter the same text is simply a name that nobody has. And quite incidentally, customers called O'Hara work too. More on attacks: [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them).

Why is it safe? Because the database receives the query and the values <b>separately</b>. It has already understood the query before it gets to see the values. The values are not "escaped", they never become part of the text.

![Glued: one text. Parameters: two separate parcels](cs-sql-parameters.svg)

---

## Names: here placeholders do not work

A frequent mistake, even in textbooks: a placeholder for the table name.

```py
import sqlite3
db = sqlite3.connect(":memory:"); db.executescript("CREATE TABLE product (name TEXT, price INT); INSERT INTO product VALUES ('Tea',4),('Cake',5),('Jam',3);")
try: db.execute("SELECT * FROM ?", ("product",))
except sqlite3.OperationalError as e: print("table as a placeholder:", e)
print("column as a placeholder:", db.execute("SELECT name FROM product ORDER BY ?", ("price",)).fetchall(), "<- not sorted at all")

ALLOWED = {"name": "name", "price": "price", "cheapest": "price ASC, name"}        # what the user may say -> what we write
def products(sort):
    if sort not in ALLOWED: raise ValueError(f"cannot sort by {sort!r}")
    return db.execute(f"SELECT name FROM product ORDER BY {ALLOWED[sort]}").fetchall()
print("with a list of what is allowed:", products("cheapest"))
try: products("price; DROP TABLE product")
except ValueError as e: print("refused:", e)
```

Output:

```text
table as a placeholder: near "?": syntax error
column as a placeholder: [('Tea',), ('Cake',), ('Jam',)] <- not sorted at all
with a list of what is allowed: [('Jam',), ('Tea',), ('Cake',)]
refused: cannot sort by 'price; DROP TABLE product'
```

- The table: an error. The query cannot be prepared if it is not known which table is meant.
- The column: worse, <b>no</b> error. It sorts by the fixed text "price", which is the same for all rows.

The solution is an <b>allow list</b>. What goes into the query is then always a text that <b>you</b> have written, never one from the user.

---

## Optional filters

The most frequent legitimate use: a search form with many fields, of which only some are filled in.

```py
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE flat (town TEXT, rooms INT, rent INT); INSERT INTO flat VALUES ('Pune',2,900),('Pune',3,1400),('Goa',2,700),('Goa',4,1500);")

def search(town=None, min_rooms=None, max_rent=None, towns=None):
    parts, values = [], []
    for condition, value in (("town = ?", town), ("rooms >= ?", min_rooms), ("rent <= ?", max_rent)):
        if value is not None: parts.append(condition); values.append(value)
    if towns: parts.append(f"town IN ({', '.join('?' * len(towns))})"); values += towns      # as many question marks as values
    query = "SELECT town, rooms, rent FROM flat" + (" WHERE " + " AND ".join(parts) if parts else "")
    return query, db.execute(query, values).fetchall()

for q in ({}, {"town": "Pune", "max_rent": 1000}, {"towns": ["Goa", "Pune"], "min_rooms": 3}): print(*search(**q), sep="\n   ")
```

Output:

```text
SELECT town, rooms, rent FROM flat
   [('Pune', 2, 900), ('Pune', 3, 1400), ('Goa', 2, 700), ('Goa', 4, 1500)]
SELECT town, rooms, rent FROM flat WHERE town = ? AND rent <= ?
   [('Pune', 2, 900)]
SELECT town, rooms, rent FROM flat WHERE rooms >= ? AND town IN (?, ?)
   [('Pune', 3, 1400), ('Goa', 4, 1500)]
```

The text of the query varies, but it consists only of <b>your own</b> building blocks. All values go in as parameters.

---

## Inside the database

In PL/pgSQL there is `EXECUTE`. For names there is `format` with `%I` (identifier), for values `USING`:

```sql
CREATE TABLE sales_2025 (amount int); CREATE TABLE sales_2026 (amount int);
INSERT INTO sales_2025 VALUES (5),(6); INSERT INTO sales_2026 VALUES (7),(100);

CREATE FUNCTION total(tab text, at_least int) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE result bigint;
BEGIN
  EXECUTE format('SELECT sum(amount) FROM %I WHERE amount >= $1', tab) INTO result USING at_least;
  RETURN result;
END $$;
SELECT total('sales_2025', 0) AS "2025", total('sales_2026', 50) AS "2026";
SELECT format('SELECT * FROM %I WHERE name = %L', 'my table; DROP TABLE x', 'O''Hara') AS "what format makes of it";
SELECT total('sales_2026; DROP TABLE sales_2025', 0);
```

Output:

```text
 2025 | 2026
------+------
   11 |  100

                    what format makes of it
---------------------------------------------------------------
 SELECT * FROM "my table; DROP TABLE x" WHERE name = 'O''Hara'

ERROR:  relation "sales_2026; DROP TABLE sales_2025" does not exist
QUERY:  SELECT sum(amount) FROM "sales_2026; DROP TABLE sales_2025" WHERE amount >= $1
CONTEXT:  PL/pgSQL function total(text,integer) line 4 at EXECUTE
```

- `%I` puts names in quotation marks. The attack turns into a strange table name that does not exist.
- `%L` puts a value in quotation marks safely.
- `%s` puts it in <b>unprotected</b>. Never for anything that comes from outside.

### Pivot with unknown columns

On the page [SQL Operators and Filtering](/wiki/computer-science/sql-operators-and-filtering) we saw: for a pivot table you have to know the columns beforehand. With dynamic SQL you can have the query written:

```sql
CREATE TABLE sales (month text, category text, pieces int);
INSERT INTO sales VALUES ('Jan','Books',10),('Jan','Toys',4),('Feb','Books',7),('Feb','Garden',9);
SELECT 'SELECT month, ' || string_agg(format('sum(pieces) FILTER (WHERE category = %L) AS %I', category, category), ', ' ORDER BY category) || ' FROM sales GROUP BY month ORDER BY month DESC' AS q
FROM (SELECT DISTINCT category FROM sales) c \gset
\echo :q
:q;
```

Output:

```text
SELECT month, sum(pieces) FILTER (WHERE category = 'Books') AS "Books", sum(pieces) FILTER (WHERE category = 'Garden') AS "Garden", sum(pieces) FILTER (WHERE category = 'Toys') AS "Toys" FROM sales GROUP BY month ORDER BY month DESC
 month | Books | Garden | Toys
-------+-------+--------+------
 Jan   |    10 |        |    4
 Feb   |     7 |      9 |
```

(`\gset` and `:q` belong to the program `psql`.) SQL that writes SQL. Useful for reports and for administration: "create an index on each of the 40 tables".

---

## Prepared statements

A <b>prepared statement</b> is planned once and executed many times:

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text); INSERT INTO customer VALUES (1,'Asha'),(2,'Ben');
PREPARE by_id (int) AS SELECT name FROM customer WHERE id = $1;
EXECUTE by_id(1);
EXECUTE by_id(2);
EXECUTE by_id('2 OR 1=1');
```

Output:

```text
 name
------
 Asha

 name
------
 Ben

ERROR:  invalid input syntax for type integer: "2 OR 1=1"
```

Two advantages: safety, and less planning. One drawback: a plan that has been made for all values may not suit an extreme value. And with a connection pooler in between you should check whether it passes on prepared statements: [Servers: Stateless and Stateful](/wiki/computer-science/servers-stateless-and-stateful).

---

## Common mistakes

- <b>f-strings, `+` or `format` for values</b> in the program.
- <b>`"SELECT * FROM ?"`.</b>
- <b>Escaping by hand</b>, by doubling quotation marks. There is always a case that you did not think of.
- <b>"It only comes from our own drop-down menu."</b> Whoever sends the request can write anything there.
- <b>"We use an ORM, so we are safe."</b> Yes, until somebody uses `raw()` or `text()`: [ORMs](/wiki/computer-science/orms).
- <b>Giving the application too many rights.</b> If it cannot drop tables, no attack through it can either.

---

## Deep dive (interview Q&A)

<toggle>
What is dynamic SQL?

SQL whose text is only put together at run time, for example with optional filters, a variable sort order or generated columns.
</toggle>

<toggle>
How do you prevent SQL injection?

Values always as parameters, names only from an allow list or with the quoting function of the database. In addition, few rights for the application.
</toggle>

<toggle>
Why can a table name not be a parameter?

The statement is parsed and planned before the values arrive. For that, the tables and columns must be known.
</toggle>

<toggle>
What does a prepared statement bring?

Planning only once for repeated execution, and separation of code and data.
</toggle>

<toggle>
When do you need EXECUTE in the database?

When names or structure are only known at run time. Then format with %I for names and USING for values.
</toggle>

---

## Interview cheatsheet

- Value → parameter. Name → allow list.
- ORDER BY ? does not sort.
- %I name, %L value, %s never.
- As many ? as values in IN.
- Few rights for the program.

## Where this leads

- [Common Web Attacks and How to Stop Them](/wiki/computer-science/common-web-attacks-and-how-to-stop-them): injection and other attacks
- [ORMs](/wiki/computer-science/orms): libraries that write SQL for you
- [Security & Observability](/wiki/system-design/security-observability): security of a whole system

Sources: [PostgreSQL manual](https://www.postgresql.org/docs/current/). The examples were run in Python with SQLite and in PostgreSQL 16.
