---
title: "Triggers and Stored Procedures"
slug: "triggers-and-stored-procedures"
section: "Databases & SQL"
group: "SQL"
order: 4019
icon: "🎯"
cover: "https://images.unsplash.com/photo-1751759196200-577794e8fa60"
coverPosition: "50%"
---

<callout icon="🎯" color="red_bg">
<b>A trigger is a trip wire: whoever touches the table sets something off, whether they know about it or not.</b>

- <b>BEFORE:</b> check or correct the row. <b>AFTER:</b> note it down, pass it on. <b>INSTEAD OF:</b> for views
- <b>Good for:</b> change logs, time stamps, rules that must apply to everybody
- <b>Bad for:</b> business logic. It is invisible, and everyone will look for the bug in the wrong place
</callout>


<table-of-contents />

---

## In plain words

A shop has a bell on the door. Whoever comes in sets it off, whether customer, postman or burglar. Nobody has to remember to ring.

- The door is the <b>table</b>.
- Coming in is the <b>event</b>: insert, change, delete.
- The bell is the <b>trigger</b>.

That is the strength: it works for <b>every</b> program, even for the one that somebody writes in three years' time, and even for a person typing SQL by hand.

It is also the weakness. If the bell suddenly also puts out the light and locks the back door, people stand in the dark and do not know why.

Where the comparison stops: a bell only announces. A trigger can also hold somebody at the door, or change them on the way in.

---

## When does it fire?

![The order when one row is changed](cs-trigger-order.svg)

| | Meaning |
|---|---|
| `BEFORE` | Before writing. May change the row or drop it |
| `AFTER` | Afterwards. The row is in place |
| `INSTEAD OF` | In place of it. Only for views |
| `FOR EACH ROW` | Once per row affected |
| `FOR EACH STATEMENT` | Once per command, no matter how many rows |

In the trigger you have two rows: `NEW` (as it will be) and `OLD` (as it was). With an insert there is no `OLD`, with a delete no `NEW`.

---

## Three useful examples

### 1. When was it last changed?

In PostgreSQL a trigger consists of two parts: a function, and the wire that calls it.

```sql
CREATE TABLE product (id int PRIMARY KEY, name text, price int, updated_at timestamptz);
CREATE FUNCTION set_time() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;                       -- forgotten? then the row is silently not written
END $$;
CREATE TRIGGER product_time BEFORE INSERT OR UPDATE ON product FOR EACH ROW EXECUTE FUNCTION set_time();

INSERT INTO product (id, name, price) VALUES (1, 'Tea', 3);
UPDATE product SET price = 4 WHERE id = 1;
SELECT id, name, price, updated_at > now() - interval '1 minute' AS "just now?" FROM product;
```

Output:

```text
 id | name | price | just now?
----+------+-------+-----------
  1 | Tea  |     4 | t
```

In MySQL it would be: `CREATE TRIGGER t BEFORE UPDATE ON product FOR EACH ROW SET NEW.updated_at = NOW();`. Without the word `SET` it is an error there.

### 2. Who changed what? A change log

```sql
CREATE TABLE account (id int PRIMARY KEY, balance int);
CREATE TABLE account_log (at timestamptz DEFAULT now(), who text DEFAULT current_user, what text, before jsonb, after jsonb);
CREATE FUNCTION note() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO account_log (what, before, after) VALUES (TG_OP, CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END, CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN NULL;                      -- does not matter with AFTER
END $$;
CREATE TRIGGER account_note AFTER INSERT OR UPDATE OR DELETE ON account FOR EACH ROW EXECUTE FUNCTION note();

INSERT INTO account VALUES (1, 100);
UPDATE account SET balance = 70 WHERE id = 1;
DELETE FROM account WHERE id = 1;
SELECT what, before, after FROM account_log ORDER BY at;
BEGIN; INSERT INTO account VALUES (2, 5); ROLLBACK;
SELECT count(*) AS "after rolling back" FROM account_log;
```

Output:

```text
  what  |          before           |           after
--------+---------------------------+---------------------------
 INSERT |                           | {"id": 1, "balance": 100}
 UPDATE | {"id": 1, "balance": 100} | {"id": 1, "balance": 70}
 DELETE | {"id": 1, "balance": 70}  |

 after rolling back
--------------------
                  3
```

The last line shows something important: the trigger belongs to the <b>same transaction</b>. If that is rolled back, the entry in the log disappears too. Good for consistency. Bad if you wanted to record <b>attempts</b>.

### 3. A rule that a CHECK cannot express

`CHECK` only sees its own row. "At most 3 participants per course" needs a look at other rows:

```sql
CREATE TABLE course (id int PRIMARY KEY, places int);
CREATE TABLE booking (course_id int REFERENCES course, name text);
CREATE FUNCTION full_up() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE free int;
BEGIN
  SELECT places INTO free FROM course WHERE id = NEW.course_id FOR UPDATE;         -- lock, otherwise two people slip in at once
  IF (SELECT count(*) FROM booking WHERE course_id = NEW.course_id) >= free THEN RAISE EXCEPTION 'course % is full', NEW.course_id; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER no_overbooking BEFORE INSERT ON booking FOR EACH ROW EXECUTE FUNCTION full_up();
INSERT INTO course VALUES (1, 2);
INSERT INTO booking VALUES (1, 'Asha'); INSERT INTO booking VALUES (1, 'Ben'); INSERT INTO booking VALUES (1, 'Chen');
SELECT string_agg(name, ', ') AS booked FROM booking;
```

Output:

```text
ERROR:  course 1 is full
CONTEXT:  PL/pgSQL function full_up() line 5 at RAISE
  booked
-----------
 Asha, Ben
```

Without `FOR UPDATE` this trigger would be a trap: two bookings at the same moment both see one free place. [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency)

---

## Further kinds

<b>INSTEAD OF</b> makes a complicated view writable:

```sql
CREATE TABLE town (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text UNIQUE);
CREATE TABLE person (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text, town_id int REFERENCES town);
CREATE VIEW person_view AS SELECT p.name, t.name AS town FROM person p JOIN town t ON t.id = p.town_id;
CREATE FUNCTION insert_person() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO town (name) VALUES (NEW.town) ON CONFLICT DO NOTHING;
  INSERT INTO person (name, town_id) SELECT NEW.name, id FROM town WHERE name = NEW.town;
  RETURN NEW;
END $$;
CREATE TRIGGER v INSTEAD OF INSERT ON person_view FOR EACH ROW EXECUTE FUNCTION insert_person();
INSERT INTO person_view VALUES ('Asha', 'Pune'), ('Ben', 'Pune'), ('Chen', 'Goa');
SELECT * FROM person_view ORDER BY name; SELECT count(*) AS towns FROM town;
```

Output:

```text
 name | town
------+------
 Asha | Pune
 Ben  | Pune
 Chen | Goa

 towns
-------
     2
```

- <b>DDL triggers</b> (PostgreSQL: event triggers): react to `CREATE`, `ALTER`, `DROP`. For example: forbid dropping tables in the live system
- <b>Logon triggers</b> (SQL Server, Oracle): when someone logs on. Oracle also has one for logging off, SQL Server does not
- <b>Nested triggers:</b> one sets off the next. PostgreSQL has no limit of its own for this, so watch out for loops

If several triggers wait for the same event, PostgreSQL carries them out in <b>alphabetical</b> order of their names. That is why some are called `a_check`, `b_time`.

---

## What does it cost?

```bash
P="psql -X -h /tmp -U postgres -d scratch -q -At"
$P <<'END' 2> /dev/null
DROP SCHEMA IF EXISTS demo CASCADE; CREATE SCHEMA demo; SET search_path = demo;
CREATE TABLE a (id int); CREATE TABLE b (id int); CREATE TABLE c (id int); CREATE TABLE log (id int);
CREATE FUNCTION r() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO demo.log VALUES (NEW.id); RETURN NULL; END $$;
CREATE FUNCTION s() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO demo.log SELECT id FROM fresh; RETURN NULL; END $$;
CREATE TRIGGER t AFTER INSERT ON b FOR EACH ROW EXECUTE FUNCTION r();
CREATE TRIGGER t AFTER INSERT ON c REFERENCING NEW TABLE AS fresh FOR EACH STATEMENT EXECUTE FUNCTION s();
END
t() { $P -c "EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON) INSERT INTO demo.$1 SELECT generate_series(1, 200000)" | grep "Execution Time" | awk '{print $3}'; }
A=$(t a); B=$(t b); C=$(t c)
echo "$A $B $C" | awk '{print "without a trigger: 1"; print "log per row:       " int($2/$1+.5) " times as long"; print "log per statement: " int($3/$1+.5) " times as long"}'
$P -c "DROP SCHEMA demo CASCADE" 2> /dev/null
```

Output:

```text
without a trigger: 1
log per row:       6 times as long
log per statement: 2 times as long
```

(200,000 rows. The numbers vary a little from run to run.) For large quantities therefore take a trigger <b>per statement</b> with a transition table: it gets all the new rows at once.

---

## Stored procedures and functions

A trigger is code inside the database. There are two more ways of putting code there:

| | <b>Function</b> | <b>Procedure</b> |
|---|---|---|
| Called with | `SELECT f(x)` | `CALL p(x)` |
| Gives back | A value or a table | Nothing (possibly output parameters) |
| `COMMIT` inside? | No | <b>Yes</b> (PostgreSQL from version 11) |
| Good for | Calculating, looking up | Clearing up in portions |

```sql
CREATE FUNCTION with_tax(net numeric, percent numeric DEFAULT 18) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$ SELECT round(net * (1 + percent / 100), 2) $$;
SELECT with_tax(100) AS standard, with_tax(100, 5) AS reduced;

CREATE TABLE event (id int); INSERT INTO event SELECT generate_series(1, 25000);
CREATE PROCEDURE clear_up(portion int) LANGUAGE plpgsql AS $$
DECLARE n int; rounds int := 0;
BEGIN
  LOOP
    DELETE FROM event WHERE ctid IN (SELECT ctid FROM event LIMIT portion);
    GET DIAGNOSTICS n = ROW_COUNT; EXIT WHEN n = 0;
    COMMIT; rounds := rounds + 1;                -- small transactions: nobody has to wait long
  END LOOP;
  RAISE NOTICE '% rounds', rounds;
END $$;
CALL clear_up(10000);
```

Output:

```text
 standard | reduced
----------+---------
   118.00 |  105.00

NOTICE:  3 rounds
```

<b>For</b> code in the database: close to the data, no travelling back and forth, one place for all programs. <b>Against:</b> harder to test, to version and to debug, and the database is the part of a system that is hardest to make bigger. Most teams today keep business logic in the program and use the database for rules and mass operations.

---

## Often better than a trigger

| You want | Better |
|---|---|
| A default value | `DEFAULT` |
| A calculated column | `GENERATED ALWAYS AS (...) STORED` |
| A rule for one row | `CHECK` |
| Pointers must be valid | `FOREIGN KEY` |
| To inform other systems | [Change Data Capture](/wiki/system-design/change-data-capture). Never call a web service from a trigger: the transaction waits for it |

---

## Common mistakes

- <b>`RETURN NULL` or no `RETURN NEW` in a BEFORE trigger.</b> The row disappears without an error.
- <b>Business logic in triggers.</b>
- <b>Trigger A changes table B, whose trigger changes table A.</b>
- <b>Slow things in it</b>, or things outside the database: e-mails cannot be rolled back.
- <b>Forgetting bulk loading.</b> `COPY` does set off row triggers in PostgreSQL, while some tools switch them off.

---

## Deep dive (interview Q&A)

<toggle>
What is a trigger?

Code that the database executes automatically when a table or view is changed.
</toggle>

<toggle>
What is the difference between BEFORE and AFTER?

BEFORE runs before writing and can change or suppress the row. AFTER runs once the row is written, and suits logs and follow-up changes.
</toggle>

<toggle>
What is INSTEAD OF for?

For views that cannot be written to directly: the trigger carries out the change on the underlying tables instead.
</toggle>

<toggle>
What is the difference between row and statement triggers?

Row: once for every row affected. Statement: once per command. With transition tables the second is much faster for bulk operations.
</toggle>

<toggle>
What is the difference between a function and a procedure?

A function returns a value and is used in a query. A procedure is called with CALL and may control transactions.
</toggle>

<toggle>
What are the disadvantages of triggers?

Hidden effects, slower writing, difficult debugging, danger of chains and loops.
</toggle>

---

## Interview cheatsheet

- BEFORE corrects, AFTER notes, INSTEAD OF replaces.
- NEW and OLD.
- Same transaction: rolled back together.
- Per statement for bulk.
- DEFAULT, CHECK, FOREIGN KEY first.

## Where this leads

- [The Relational Model: Tables, Keys and Constraints](/wiki/computer-science/the-relational-model-tables-keys-and-constraints): rules without a trigger
- [Change Data Capture](/wiki/system-design/change-data-capture): passing on changes without a trigger
- [Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency): why `FOR UPDATE` stands there

Sources: [PostgreSQL on trigger behaviour](https://www.postgresql.org/docs/current/trigger-definition.html). The examples were run in PostgreSQL 16. The remarks on MySQL, SQL Server and Oracle were not.
