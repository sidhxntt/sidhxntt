---
title: "Data Wrangling and Web Scraping"
slug: "data-wrangling-and-web-scraping"
section: "Data Mining & Spark"
group: "Data Mining"
order: 8007
icon: "🤠"
cover: "https://images.unsplash.com/photo-1627874458807-1ea486b9cbb2"
coverPosition: "50%"
---

<callout icon="🤠" color="orange_bg">
<b>Data wrangling turns five files that do not fit together into one table you can work with. Scraping is fetching data from web pages when there is no better way.</b>

- Four moves do most of the work: <b>rename, reshape, join, check</b>
- After every join <b>count the rows</b>. That is where most silent mistakes happen
- Scraping: first look for an <b>API</b>, then ask, and only then read the page, slowly and politely
</callout>


<table-of-contents />

---

## In plain words

You inherit <b>recipes from three grandmothers</b>. One writes in cups, the other in grams, the third "a little of it". One calls it "curd cheese", the other "quark". One has the ingredients on the left, the other at the bottom.

Before you can say which cake needs the most sugar, you have to sit down: same units, same names, same form, doubles out. This is <b>wrangling</b>. (A wrangler is somebody who catches horses and gets them used to the saddle.)

Where the comparison stops: with recipes you notice if you have read "10 kg of salt". A program calculates on without batting an eyelid.

What to do with <b>missing values</b> and <b>outliers</b> is on its own page: [Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data). Here it is about shape, joining and fetching.

---

## Ten steps, one order

![From the heap to the table](cs-wrangle-steps.svg)

1. <b>Collect</b> and keep the originals unchanged
2. <b>Look:</b> how many rows, which types, what is strange?
3. <b>Clean:</b> formats, units, missing values
4. <b>Reshape:</b> one row per observation
5. <b>Remove duplicates</b>
6. <b>Join</b>
7. <b>Enrich:</b> weekday from the date, region from the postcode
8. <b>Deal with outliers</b>
9. <b>Check</b> with rules
10. <b>Write down</b> what was done. The best documentation is the script itself

---

## Reshape: wide or long?

People like <b>wide</b> tables: one column per month. Programs like <b>long</b> ones: one row per observation. This is the most frequent move of all:

```py
import pandas as pd
wide = pd.DataFrame({"branch": ["north", "south"], "jan": [100, 80], "feb": [120, 90]}); print(wide.to_string(index=False)); print()
long = wide.melt(id_vars="branch", var_name="month", value_name="sales"); print(long.to_string(index=False)); print()
print("and back:", long.pivot(index="branch", columns="month", values="sales").to_dict())
```

Output:

```text
branch  jan  feb
 north  100  120
 south   80   90

branch month  sales
 north   jan    100
 south   jan     80
 north   feb    120
 south   feb     90

and back: {'feb': {'north': 120, 'south': 90}, 'jan': {'north': 100, 'south': 80}}
```

In the long form a new month is simply new rows. In the wide form it would be a new column, and all programs would have to be changed. Tidy means: <b>each variable a column, each observation a row</b>.

---

## Join, and what goes wrong

```py
import pandas as pd
orders = pd.DataFrame({"order": [1, 2, 3, 4], "customer": ["K1", "K2", "k1 ", "K9"], "amount": [10, 20, 30, 40]})
customers = pd.DataFrame({"customer": ["K1", "K2", "K2"], "city": ["Berlin", "Paris", "Lyon"]})
j = orders.merge(customers, on="customer"); print(f"naive:   {len(orders)} orders -> {len(j)} rows, total {orders.amount.sum()} -> {j.amount.sum()}")
orders["customer"] = orders.customer.str.strip().str.upper(); print("doubles:", customers[customers.duplicated("customer", keep=False)].city.tolist())
try: orders.merge(customers, on="customer", validate="many_to_one")
except pd.errors.MergeError as e: print("pandas can watch out:", str(e).split(";")[0])
clean = customers.drop_duplicates("customer", keep="last"); j = orders.merge(clean, on="customer", how="left", validate="many_to_one", indicator=True)
print(f"careful: {len(j)} rows, total {j.amount.sum()} | without a customer: {j.loc[j._merge == 'left_only', 'customer'].tolist()}")
```

Output:

```text
naive:   4 orders -> 3 rows, total 100 -> 50
doubles: ['Paris', 'Lyon']
pandas can watch out: Merge keys are not unique in right dataset
careful: 4 rows, total 100 | without a customer: ['K9']
```

In the first line <b>two</b> mistakes cancel each other out so neatly that the number of rows almost looks right: two orders have disappeared, and one is there <b>twice</b>. So, with every join:

- Bring keys into the same form beforehand.
- Say what you expect (<code>validate</code>).
- Compare the number of rows and the <b>sum</b> before and after.
- Look at what found <b>no</b> partner.

What kinds of joins there are: [SQL Joins](/wiki/computer-science/sql-joins).

### If the names do not quite match

```py
import difflib, unicodedata, re
known = ["Deutsche Bahn AG", "Siemens AG", "Tata Consultancy Services"]
def simple(s): s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower(); return " ".join(sorted(re.sub(r"\b(ag|gmbh|ltd|limited)\b|[^a-z ]", "", s).split()))
index = {simple(k): k for k in known}
for x in ("DEUTSCHE BAHN", "Bahn, Deutsche AG", "Simens", "Tata Consultancy", "Telekom"):
    hit = difflib.get_close_matches(simple(x), index, n=1, cutoff=.75); print(f"{x:<20} -> {index[hit[0]] if hit else 'please have a look by hand'}")
```

Output:

```text
DEUTSCHE BAHN        -> Deutsche Bahn AG
Bahn, Deutsche AG    -> Deutsche Bahn AG
Simens               -> Siemens AG
Tata Consultancy     -> Tata Consultancy Services
Telekom              -> please have a look by hand
```

First <b>simplify</b> (upper and lower case, accents, legal form, order), then measure <b>similarity</b>. And leave a pile for a human, instead of guessing.

---

## Checking with rules

```py
import pandas as pd
t = pd.DataFrame({"id": [1, 2, 2, 4], "date": pd.to_datetime(["2026-03-01", "2026-03-02", "2026-03-02", "2062-03-04"]), "amount": [10.0, -5.0, 20.0, 30.0], "country": ["DE", "FR", "FR", "Germany"]})
rules = {"id is unique": ~t.id.duplicated(keep=False), "date not in the future": t.date <= "2026-12-31", "amount is positive": t.amount > 0, "country is a code": t.country.str.fullmatch("[A-Z]{2}")}
for name, ok in rules.items(): print(f"{'ok  ' if ok.all() else 'FAIL'} {name:<24}" + ("" if ok.all() else f"rows {t.index[~ok].tolist()}"))
```

Output:

```text
FAIL id is unique            rows [1, 2]
FAIL date not in the future  rows [3]
FAIL amount is positive      rows [1]
FAIL country is a code       rows [3]
```

Such rules belong in the script, not in your head. Next month a new file will come. In a permanent pipeline: [Data Quality & Data Contracts](/wiki/system-design/data-quality-data-contracts).

<b>Tools:</b> pandas and Polars (Python), dplyr (R), SQL, OpenRefine (free, with a mouse, very good for name chaos), Power Query (in Excel), and dbt in data warehouses.

---

# Scraping: data from web pages

## First the other ways

![Always start at the top](cs-scrape-ladder.svg)

1. Is there a <b>download</b> or an open data portal?
2. Is there an <b>API</b>? Faster, more stable, permitted.
3. <b>Ask.</b> An e-mail often works.
4. Only then: read the page.

---

## How it works

Fetch the page, take the HTML apart, pick out the right places. Tried on a small web shop that runs here on the same computer:

```py
import re, time, urllib.request, urllib.robotparser
from urllib.parse import urljoin
from bs4 import BeautifulSoup
rules = urllib.robotparser.RobotFileParser(SHOP + "/robots.txt"); rules.read(); me = "course-example/1.0"
print("may I? /page/1:", rules.can_fetch(me, SHOP + "/page/1"), "| /admin/users:", rules.can_fetch(me, SHOP + "/admin/users"), "| pause:", rules.crawl_delay(me), "s")
url, books = SHOP + "/page/1", []
while url and rules.can_fetch(me, url):
    html = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": me}), timeout=10).read(); soup = BeautifulSoup(html, "html.parser")
    for b in soup.select("div.book"):
        price = re.search(r"\d+\.\d\d", b.select_one(".price").text); books.append((b.h2.text, float(price[0]) if price else None))
    nxt = soup.select_one("a.next"); url = urljoin(url, nxt["href"]) if nxt else None; time.sleep(rules.crawl_delay(me) or 1)
print(books)
```

Output:

```text
may I? /page/1: True | /admin/users: False | pause: 1 s
[('Dune', 9.9), ('Emma', 7.5), ('Ulysses', None)]
```

If the page is only put together in the browser by JavaScript, this HTML is <b>empty</b>. Then either look in the browser's network tab for the data behind it (often there is a tidy JSON), or use a real browser under program control, such as Playwright.

---

## May I do that?

This is not legal advice, but these are the questions to ask:

| Question | Why |
| --- | --- |
| Do the <b>terms of use</b> forbid it? | You may be breaking a contract, especially if you are logged in |
| Is it <b>personal data</b>? | Data protection law also applies to publicly visible data |
| Are texts or pictures <b>protected by copyright</b>? | Facts are usually free, their presentation is not |
| Does <b>robots.txt</b> say no? | Not a law, but a clear wish. Respect it |
| Do you have to get round a <b>barrier</b> (login, CAPTCHA, block)? | Then stop. That is the sign for "no" |

And the etiquette:

- <b>Slowly.</b> One request per second, not a hundred. You are using someone else's server.
- Say <b>who you are</b> (User-Agent).
- <b>Remember</b> what you have already fetched.
- Stop on errors <b>429</b> and <b>503</b>, and come back later.

And technically: a scraper is <b>fragile</b>. The day after tomorrow the class is no longer called <code>price</code>, and your program delivers empty rows. So check the number and the form of the results every time.

---

## Common mistakes

- <b>Changing the original file.</b>
- <b>Cleaning by hand in Excel.</b> Nobody can repeat it next month.
- <b>Join without counting.</b>
- <b>Rounding or converting units twice.</b>
- <b>Scraping although there is an API.</b>
- <b>Hammering a server without a pause.</b>
- <b>Guessing instead of leaving a pile for a human.</b>

---

## Deep dive (interview Q&A)

<toggle>
What is data wrangling?

Bringing raw data into a form with which one can work: cleaning, reshaping, joining, enriching, checking.
</toggle>

<toggle>
What does "tidy data" mean?

Each variable is a column, each observation a row, each kind of observation a table of its own.
</toggle>

<toggle>
What can go wrong with a join?

Duplicate keys multiply rows, differently written keys lose rows. Both change sums unnoticed.
</toggle>

<toggle>
How do you match names that are written differently?

Normalise first, then compare by similarity with a threshold, and check doubtful ones by hand.
</toggle>

<toggle>
What is robots.txt?

A file in which a website says which areas automatic programs should stay out of.
</toggle>

<toggle>
What is the difference between scraping and an API?

An API is an offered, stable interface with rules. Scraping reads pages meant for people and breaks when they change.
</toggle>

---

## Interview cheatsheet

- Original stays untouched, everything as a script.
- melt = long, pivot = wide.
- Count rows and sums around every join.
- Rules in code.
- API first. Then politely and slowly.

## Where this leads

- [Feature Engineering: Cleaning the Data](/wiki/computer-science/feature-engineering-cleaning-the-data): missing values and outliers
- [SQL Joins](/wiki/computer-science/sql-joins): all kinds of joining
- [Types of Data You Can Mine](/wiki/computer-science/types-of-data-you-can-mine): what there is to fetch
- [HTTP](/wiki/computer-science/http): how a request works

Sources: [pandas, merging](https://pandas.pydata.org/docs/user_guide/merging.html), [Hadley Wickham, "Tidy Data", 2014](https://doi.org/10.18637/jss.v059.i10), [robots.txt, RFC 9309](https://www.rfc-editor.org/rfc/rfc9309), [Beautiful Soup](https://www.crummy.com/software/BeautifulSoup/bs4/doc/).
