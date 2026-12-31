---
title: "Design Google Calendar"
slug: "design-google-calendar"
section: "Real Use Cases"
group: ""
order: 4007
icon: "📅"
cover: "#595a58"
coverPosition: "50%"
---

<callout icon="📅" color="blue_bg">
**A calendar is a simple table until time itself makes trouble: repeats, time zones and clock changes.**

- A series is one rule plus a few exceptions
- Future appointments: local time and place, never "plus 24 hours"
- Everybody wants the reminder at the same minute
</callout>

<table-of-contents />

---

## In plain words

A calendar looks like a simple table: date, time, title. But then:

- "Every Tuesday, until we stop." Is that **one** entry or infinitely many?
- "9 o'clock in Berlin." When is that in Mumbai? And in summer?
- "All 200 employees at 10 o'clock": and at 9:50 **all** want their reminder at the same minute

The amount of data is harmless here. What makes calendars difficult is **time itself**, and it is full of traps that everyone falls into once.

---

## What we are building

<columns>
<column>
### It must

1. Show a day, a week, a month
2. Create, change, cancel
3. Invite, and accept or decline
4. Repeat: "every second Tuesday"
5. Remind, for example 30 minutes before
</column>
<column>
### And it should be

- **Right,** in every time zone, before and after the clock change
- **Reminders on time,** not twice
- **Private:** others see at most "busy"
- **Quick:** a week in under 100 ms
</column>
</columns>

<callout icon="🎯" color="gray_bg">
<b>Left out:</b> hardware in meeting rooms, video calls, working offline.
</callout>

---

## Rough numbers

10 million people a day, 3 new entries each: 30 million, about **350 a second**. Looking ten times as often: 3,500 a second. Calm.

But not evenly: most appointments begin on the **full hour**. If 5 million people want a reminder for 10:00, then at 9:50 there are 5 million messages **in one minute**, 83,000 a second. That is the peak that must be planned for.

---

## The tables

| Table | Contains |
| --- | --- |
| **events** | id, calendar, title, start, end, **time zone**, repeat rule, version |
| **attendees** | event, person, answer (yes, no, open) |
| **exceptions** | event, which day, what is different |
| **reminders** | when, for whom, event, sent? |

For "show my week" you need everything **that overlaps** with it, not only what begins in it. A holiday that began last week belongs to it as well:

> begins **before** the end of my week **and** ends **after** its beginning

That one sentence is the solution to every question about overlapping, including "is the room free?".

---

## Time: three rules

**1) Store the past in world time (UTC).** Unambiguous, sortable.

**2) Store the future as local time plus place.** "9 o'clock in Berlin". Because if a country changes its rules next year (this really happens), the meeting is still at 9 on the wall clock there. If you had stored only the world time, it would be at 8 or 10.

**3) Never calculate with "plus 24 hours".** There are days with 23 and with 25 hours.

```python
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

BERLIN, MUMBAI = ZoneInfo("Europe/Berlin"), ZoneInfo("Asia/Kolkata")
first = datetime(2026, 10, 20, 9, 0, tzinfo=BERLIN)                    # a Tuesday, 9 o'clock

print("wrong: every 168 hours")
for n in range(3):
    t = (first.astimezone(timezone.utc) + timedelta(hours=168 * n)).astimezone(BERLIN)
    print("  ", t.strftime("%a %d %b %H:%M"), "in Berlin")

print("right: same wall clock time, 7 days later")
for n in range(3):
    t = first + timedelta(days=7 * n)                                  # Python moves the wall clock here
    print("  ", t.strftime("%a %d %b %H:%M"), "in Berlin =", t.astimezone(MUMBAI).strftime("%H:%M"), "in Mumbai")
```

```txt
wrong: every 168 hours
   Tue 20 Oct 09:00 in Berlin
   Tue 27 Oct 08:00 in Berlin
   Tue 03 Nov 08:00 in Berlin
right: same wall clock time, 7 days later
   Tue 20 Oct 09:00 in Berlin = 12:30 in Mumbai
   Tue 27 Oct 09:00 in Berlin = 13:30 in Mumbai
   Tue 03 Nov 09:00 in Berlin = 13:30 in Mumbai
```

After the clock change on 25 October the wrong version is suddenly at 8 o'clock. And look at the last column: for the colleague in Mumbai the meeting really does move by an hour, because India does not change its clocks. This is not a mistake. It is life.

---

## Repeating: do not write it all down

"Every Tuesday, for ever" is **one** row with a rule. There is a standard for it (RFC 5545):

```txt
FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;UNTIL=20271231T000000Z
```

The individual dates are only calculated when someone looks at a certain week.

![One rule, a few exceptions, and the dates are calculated](sd-gcal-repeat.svg)

**Exceptions** ("this week on Wednesday for once") stand in the small table and replace the calculated date.

**"Change this and all following ones":** end the old rule the day before, and begin a new one. So the past stays as it was.

**So that searching stays fast:** when looking, all repeating ones that are still running must be calculated. For one person that is 50, no problem.

---

## Finding a free time

Everybody's busy times in one list, sorted by beginning, overlapping ones merged. The gaps are free:

```python
def free(busy, day_start, day_end, need):
    gaps, end = [], day_start
    for s, e in sorted(b for person in busy for b in person):
        if s - end >= need:
            gaps.append((end, s))
        end = max(end, e)
    if day_end - end >= need:
        gaps.append((end, day_end))
    return gaps


h = lambda t: f"{t // 60}:{t % 60:02d}"
asha = [(540, 600), (720, 780)]                 # 9:00-10:00, 12:00-13:00 in minutes
ravi = [(570, 660), (840, 960)]                 # 9:30-11:00, 14:00-16:00
print([f"{h(a)} to {h(b)}" for a, b in free([asha, ravi], 540, 1080, need=45)])
```

```txt
['11:00 to 12:00', '13:00 to 14:00', '16:00 to 18:00']
```

Others only learn "busy", never the title.

**Booking a room twice** is best prevented by the database itself. PostgreSQL can do exactly that:

```sql
CREATE EXTENSION btree_gist;
CREATE TABLE bookings (
  room int, during tstzrange,
  EXCLUDE USING gist (room WITH =, during WITH &&)      -- same room and overlapping: refused
);
```

Tried out with PostgreSQL 16:

```txt
INSERT ... room 7, 10:00 to 11:00   -> stored
INSERT ... room 7, 11:00 to 12:00   -> stored   (the end does not count)
INSERT ... room 7, 10:30 to 11:30   -> ERROR: conflicting key value violates exclusion constraint
```

---

## Creating and inviting

![Flow diagram: Asha creates, One transaction: event, guests, reminders, note 'tell everybody', Answer: done, Worker, Invitations, Other calendars](diagram:flow-20cce2adec83.svg)

What must be together is in one transaction. Emails come afterwards, from a worker that can repeat them.

**Two people change the same meeting:** version number. Whoever saves second sees "it has changed in the meantime" ([Database Locking & Concurrency](/wiki/system-design/database-locking-concurrency)).

**People outside your system:** invitations as an `.ics` file by email. All calendars understand it.

---

## Reminders

A table `reminders` with an index on the time. Every few seconds, workers take what is due:

```sql
SELECT id FROM reminders WHERE at <= now() AND NOT sent
ORDER BY at LIMIT 500 FOR UPDATE SKIP LOCKED;          -- each worker gets different ones
```

- **5 million at 9:50:** fetch those of the next minutes **in advance** and put them ready in a queue, divided among many workers
- **Moved meeting:** the reminder carries the version of the event. If it no longer fits, it is thrown away
- **Repeating ones:** always write only the **next** reminder. After sending, calculate the one after that
- **On the phone:** the app can set the alarm **itself**. Then it even works without internet, and your peak becomes much smaller
- **Not twice:** each has a number, and a double is recognised

More about jobs at a certain time: [Design Job Scheduler](/wiki/system-design/design-job-scheduler).

---

## Deep dive (interview Q&A)

<toggle>
A meeting with 5,000 guests is moved. What happens?

One change to **one** row. Everybody's calendar points to it, nobody has a copy. The 5,000 messages are divided by workers. Whoever looks before that already sees the new time.
</toggle>

<toggle>
What does 2:30 mean on the night when the clocks go forward?

It does not exist. And in autumn it exists twice. You need a rule: usually the next valid time for the missing one, and the first of the two for the double one. Libraries can do it if you use them correctly. It is important to test these two nights.
</toggle>

<toggle>
How do you show the calendars of 20 colleagues at once?

Ask for all 20 in **one** query (`calendar IN (...)`), not in 20. "Only busy or free" can be prepared per person and day and kept in the cache for a few minutes. The rights are checked for each one separately.
</toggle>

---

## What is expected at each level

| Level | Shows |
| --- | --- |
| Mid | Tables, guests, overlap condition, reminders by table |
| Senior | Rule plus exceptions, time zones, version number, peak on the hour |
| Staff | Splitting series, exchange with other calendars, rights down to "busy" |

---

## Interview cheatsheet

- One sentence for overlapping: begins before the end, ends after the beginning
- Future: local time plus place. Never plus 24 hours
- Repeats: one rule and exceptions, calculate when looking
- The database forbids double rooms
- Reminders: fetch in advance, because everybody begins on the hour
