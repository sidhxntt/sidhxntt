---
title: "Shell Scripting"
slug: "shell-scripting"
section: "Computer Systems"
group: "Linux & Shell"
order: 1024
icon: "📜"
cover: "https://images.unsplash.com/photo-1611087889903-b4837b46857c"
coverPosition: "50%"
---

<callout icon="📜" color="blue_bg">
<b>A shell script is a list of commands that you no longer want to type by hand. Three habits separate the good ones from the dangerous ones.</b>

- <b>Quotation marks</b> round every variable: <code>"$name"</code>
- <code>set -euo pipefail</code> at the beginning: stop at the first error
- <b>Exit code</b> 0 = good, everything else = bad. This is how programs talk to each other
</callout>


<table-of-contents />

---

## In plain words

You leave a note for the babysitter: "At 7 dinner. If she does not want any, give her a banana. At 8 brush teeth. Then read three stories."

That is a script: a sequence, a condition, a repetition.

Now imagine a babysitter who follows it <b>literally</b>. "Heat the milk" fails because the cooker is broken. She carries on anyway: "Give the child the milk." Cold. "Wash the pan." There is none. She works through to the last line and says: "Everything done!"

That is exactly how a shell behaves if you do not tell it otherwise. That is what `set -e` is for: <b>if something goes wrong, stop</b>.

Where the comparison stops: a babysitter understands "Anna Lena" as one name. The shell sees two words, unless you put them in quotation marks.

---

## What is a shell?

The program that reads your input and starts other programs.

| | Examples |
|---|---|
| <b>Text</b> (CLI) | bash, zsh, fish, PowerShell, cmd |
| <b>Graphics</b> (GUI) | Windows Explorer, macOS Finder: also shells, only with a mouse |

| Shell | Remark |
|---|---|
| `sh` | The common minimum (POSIX). Found everywhere, even in tiny containers |
| <b>`bash`</b> | The standard on servers. This page |
| `zsh` | Standard on macOS since 2019. Convenient for typing: better completion, themes, plug-ins |
| `ksh` | Older, still found at banks and on AIX |

Tip: <b>type</b> in zsh, <b>write scripts</b> for bash. And note that macOS still ships a bash from 2007 (version 3.2).

---

## The first script

```bash
mkdir -p /tmp/sh && cd /tmp/sh && cat > hello.sh <<'END'
#!/usr/bin/env bash
# Greets somebody. Usage: ./hello.sh NAME
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 NAME" >&2          # error messages belong in channel 2
  exit 2
fi
name=$1                              # no blanks round the = !
echo "Hello, $name. You gave me $# argument(s)."
END
chmod +x hello.sh
./hello.sh 2>&1; echo "exit code $?"
./hello.sh "Asha Rao"; echo "exit code $?"
```

Output:

```text
Usage: ./hello.sh NAME
exit code 2
Hello, Asha Rao. You gave me 1 argument(s).
exit code 0
```

- <b>Line 1</b> (<i>shebang</i>) says who is to read the file.
- `$1`, `$2` arguments, `$#` how many, `"$@"` all, `$0` own name, `$?` last exit code, `$$` own number.

---

## Variables and quotation marks

The most frequent source of errors of all:

```bash
cd /tmp/sh; rm -rf q; mkdir q; cd q; touch "my file.txt" other.txt
f="my file.txt"
ls $f 2>&1 | sed 's/^ls: //'                  # wrong: the shell sees two words
echo "---"; ls "$f"                            # right
name=Asha
echo "$name says 'hi'"; echo '$name says hi'   # double: insert. single: literally
echo "today: $(date -d 2026-01-01 +%A), 7 * 6 = $((7 * 6)), length ${#name}, or else: ${missing:-nobody}"
p=/data/2026/report.csv.gz; echo "${p##*/} | ${p%/*} | ${p%.gz} | ${p/2026/2027} | ${name^^}"
```

Output:

```text
cannot access 'my': No such file or directory
cannot access 'file.txt': No such file or directory
---
my file.txt
Asha says 'hi'
$name says hi
today: Thursday, 7 * 6 = 42, length 4, or else: nobody
report.csv.gz | /data/2026 | /data/2026/report.csv | /data/2027/report.csv.gz | ASHA
```

| Form | Gives |
|---|---|
| `${x:-default}` | Default if empty |
| `${x:?message}` | Stop if empty. Good before `rm` |
| `${p##*/}` | File name |
| `${p%/*}` | Folder |
| `${p%.gz}` | Without the ending |

### Environment variables

An ordinary variable lives only in this shell. With `export` programs that you start <b>inherit</b> it too:

```bash
A=only_here; export B=inherited
bash -c 'echo "A=[$A] B=[$B]"'
( B=changed_in_the_child ); echo "for me still: $B"
echo "$PATH" | tr ':' '\n' | tail -2; command -v ls
```

Output:

```text
A=[] B=[inherited]
for me still: inherited
/sbin
/bin
/usr/bin/ls
```

Only downwards, never back up to the parent. <b>`PATH`</b> is the list of folders in which commands are looked for. "command not found" usually means: it is not in any of them. Permanently: enter it in `~/.bashrc` or `~/.zshrc`.

---

## Conditions

```bash
cd /tmp/sh/q
check() {
  if [[ -z "$1" ]];        then echo "empty"
  elif [[ -d "$1" ]];      then echo "$1: folder"
  elif [[ -f "$1" ]];      then echo "$1: file"
  elif [[ $1 =~ ^[0-9]+$ ]] && (( $1 > 10 )); then echo "$1: number greater than 10"
  else                     echo "$1: something else"; fi
}
check ""; check .; check other.txt; check 42; check abc
case report.csv in *.csv) echo "table";; *.png|*.jpg) echo "picture";; *) echo "unknown";; esac
[ 10 \< 9 ] && echo "as text, 10 comes before 9"; [ 10 -lt 9 ] || echo "as a number it does not"
```

Output:

```text
empty
.: folder
other.txt: file
42: number greater than 10
abc: something else
table
as text, 10 comes before 9
as a number it does not
```

- Numbers: `-eq -ne -lt -le -gt -ge`, or `(( a < b ))`. Texts: `=` and `!=`
- Files: `-f` file, `-d` folder, `-e` exists, `-s` not empty, `-x` executable
- <b>Double square brackets</b>, as above, are the safer version of bash. In `sh` there are only single ones
- `a && b`: b only if a succeeds. `a || b`: b only if a fails

---

## Loops

```bash
cd /tmp/sh/q
for i in {1..3}; do printf '%s ' "$i"; done; echo
for f in *.txt; do echo "file: $f"; done                              # never: for f in $(ls)
n=3; while (( n > 0 )); do printf '%s ' "$n"; n=$((n - 1)); done; echo
printf 'Asha,31\nBen,25\n' > p.csv
while IFS=, read -r name age; do echo "$name will be $((age + 1))"; done < p.csv
towns=("New Delhi" Pune Goa); echo "${#towns[@]} towns, the first: ${towns[0]}"; for t in "${towns[@]}"; do printf '[%s] ' "$t"; done; echo
```

Output:

```text
1 2 3 
file: my file.txt
file: other.txt
3 2 1 
Asha will be 32
Ben will be 26
3 towns, the first: New Delhi
[New Delhi] [Pune] [Goa]
```

---

## Functions

```bash
backup_name() {                       # returns a text via echo
  local file=$1                       # local: stays in here
  echo "${file%.*}-2026-01-01.${file##*.}"
}
is_even() { (( $1 % 2 == 0 )); }      # returns yes or no via the exit code
new=$(backup_name data.csv); echo "$new"
for n in 3 4; do if is_even $n; then echo "$n even"; else echo "$n odd"; fi; done
```

Output:

```text
data-2026-01-01.csv
3 odd
4 even
```

`return` only gives an exit code from 0 to 255, no text. For texts: `echo` and `$( )`.

---

## When something goes wrong

The same script, without and with protection:

```bash
cd /tmp/sh; cat > bad.sh <<'END'
cd /does/not/exist
echo "now I would delete everything in $(pwd)"
cat missing.txt | wc -l
echo "user: $USRE"
echo "all done!"
END
echo "=== without"; bash bad.sh 2> /dev/null; echo "exit code $?"
echo "=== with";    bash -euo pipefail bad.sh 2>&1 | sed 's/.*bad.sh: //'; echo "exit code ${PIPESTATUS[0]}"
```

Output:

```text
=== without
now I would delete everything in /tmp/sh
0
user: 
all done!
exit code 0
=== with
line 1: cd: /does/not/exist: No such file or directory
exit code 1
```

![Without protection the script runs on after an error](cs-shell-strict.svg)

| Option | Protects against |
|---|---|
| `-e` | Carrying on after an error |
| `-u` | Typing errors in variable names |
| `-o pipefail` | Errors in the middle of a pipe being swallowed |

`-e` has gaps (it does not work inside conditions, for example). It is a safety net, not a substitute for thinking.

### Clearing up, no matter what

```bash
cd /tmp/sh; cat > tidy.sh <<'END'
#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"; echo "cleared up"' EXIT        # runs in every case
echo "working in a temporary folder"
false
echo "never reached"
END
bash tidy.sh; echo "exit code $?"
```

Output:

```text
working in a temporary folder
cleared up
exit code 1
```

### Finding errors

- `bash -n script.sh`: only check the syntax
- <b>`bash -x script.sh`</b>: show every command before it is carried out
- <b>ShellCheck:</b> finds almost all the errors on this page by itself. Install it.

---

## A complete example

Back up a folder, keep only the newest three:

```bash
cd /tmp/sh; cat > backup.sh <<'END'
#!/usr/bin/env bash
set -euo pipefail
source=${1:?which folder?}; target=${2:?where to?}; keep=${3:-3}
log() { echo "[backup] $*"; }

[[ -d $source ]] || { log "no such folder: $source" >&2; exit 1; }
mkdir -p "$target"
file="$target/$(basename "$source")-${STAMP:-$(date +%Y%m%d-%H%M%S)}.tar.gz"
tar czf "$file.part" -C "$(dirname "$source")" "$(basename "$source")"
mv "$file.part" "$file"                                  # only now does it count as finished
log "written: $(basename "$file")"
ls -1t "$target"/*.tar.gz | tail -n +$((keep + 1)) | while read -r old; do rm -- "$old"; log "deleted: $(basename "$old")"; done
END
mkdir -p docs; echo hi > docs/a.txt
for d in 1 2 3 4; do STAMP=2026010$d bash backup.sh docs store; touch -d 2026-01-0$d store/docs-2026010$d.tar.gz; done
ls store; bash backup.sh nothing store 2>&1; echo "exit code $?"
cd /; rm -rf /tmp/sh
```

Output:

```text
[backup] written: docs-20260101.tar.gz
[backup] written: docs-20260102.tar.gz
[backup] written: docs-20260103.tar.gz
[backup] written: docs-20260104.tar.gz
[backup] deleted: docs-20260101.tar.gz
docs-20260102.tar.gz
docs-20260103.tar.gz
docs-20260104.tar.gz
[backup] no such folder: nothing
exit code 1
```

Notice three things: writing under a temporary name first (a half-finished file never looks finished), `--` in front of file names, and a clear message with an exit code.

---

## When not a shell script?

- More than about 100 lines
- You need lists in lists, JSON, or calculations with decimals
- It has to run on Windows too

Then Python. The shell is glue between programs, not a programming language for large things.

---

## Common mistakes

- <b>Variables without quotation marks.</b>
- <b>`name = "x"`</b> with blanks: the shell looks for a command called `name`.
- <b>`for f in $(ls)`.</b>
- <b>Passwords as arguments.</b> Everybody can see them with `ps`.
- <b>Bash features under `#!/bin/sh`.</b>
- <b>`cd` without checking</b>, followed by `rm`.

---

## Deep dive (interview Q&A)

<toggle>
What does set -euo pipefail do?

-e ends the script at the first failed command, -u treats unset variables as an error, pipefail makes a pipe fail if any part fails.
</toggle>

<toggle>
What is the difference between single and double quotation marks?

In double ones variables and $( ) are replaced. In single ones everything stays literal.
</toggle>

<toggle>
What is an exit code?

A number from 0 to 255 that a program gives back. 0 means success.
</toggle>

<toggle>
What is the difference between "$@" and "$*"?

"$@" keeps every argument separate, "$*" joins them into a single text.
</toggle>

<toggle>
What is a shebang?

The first line #!, which names the program that is to execute the script.
</toggle>

<toggle>
What does export do?

It passes a variable on to programs started from this shell.
</toggle>

---

## Interview cheatsheet

- "$x" always.
- set -euo pipefail.
- 0 = good.
- trap ... EXIT to clear up.
- bash -x, ShellCheck.

## Where this leads

- [Linux Commands You Will Actually Use](/wiki/computer-science/linux-commands-you-will-actually-use): the building blocks
- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): scripts on every push
- [Docker](/wiki/computer-science/docker): scripts that build an image
- [Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow): when scripts depend on each other

Sources: own runs with Bash 5.2 on Ubuntu 24.04. The remarks on zsh, ksh and macOS were not tried out here.
