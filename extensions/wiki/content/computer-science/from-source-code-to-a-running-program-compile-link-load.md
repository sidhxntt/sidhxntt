---
title: "From Source Code to a Running Program: Compile, Link, Load"
slug: "from-source-code-to-a-running-program-compile-link-load"
section: "Computer Systems"
group: "Computer Basics"
order: 1008
icon: "⚙️"
cover: "https://images.unsplash.com/photo-1558877385-6fc9b25e3adf"
coverPosition: "50%"
---

<callout icon="🏭" color="blue_bg">
<b>Your source code is a text. The processor cannot read it. Between the two lie three steps: translate (compile), join together (link), and fetch into memory (load).</b>

- <b>Compiler:</b> translates everything beforehand. <b>Interpreter:</b> carries it out while reading. Most languages today do a bit of both
- <b>Static linking:</b> everything in one file. <b>Dynamic:</b> libraries are fetched when the program starts
- "Undefined reference" comes from the <b>linker</b>, "cannot open shared object" from the <b>loader</b>. Whoever knows this finds the mistake faster
</callout>


<table-of-contents />

---

## In plain words

You have written a play in English, and it is to be performed in Japan.

- <b>Compiler:</b> a translator translates the whole book first. That takes a week. After that the actors play without a pause. But the Japanese book is of no use in Brazil.
- <b>Interpreter:</b> a simultaneous interpreter sits next to the stage and translates sentence by sentence while the play is running. You can start at once, and the same English book works in every country, provided there is an interpreter. But it is slower.

And the play says: "Now the song from page 12 of the songbook is sung."

- <b>Linking:</b> somebody has to find the song. Either you copy it into your book (<b>static</b>), or you write "see songbook", and it has to be there on the evening (<b>dynamic</b>).
- <b>Loading:</b> on the evening itself the book is taken from the shelf and laid on the stage.

Where the comparison stops: a good interpreter remembers sentences that keep coming up. Some program languages do that too and then translate them permanently: this is called <b>JIT</b>.

---

## The way of a C program

![From text to a running program](cs-compile-pipeline.svg)

Two files. `main.c` uses a function that is in `greet.c`:

```bash
rm -rf /tmp/cl && mkdir /tmp/cl && cd /tmp/cl
printf '#include <stdio.h>\nvoid greet(const char *name) { printf("Hello, %%s\\n", name); }\n' > greet.c
printf 'void greet(const char *name);\nint main(void) { greet("Asha"); return 0; }\n' > main.c

gcc -c main.c greet.c                       # 1. compile: each file on its own
echo "main.o:";  nm main.o  | awk '{print "  ", $(NF-1), $NF}'
echo "greet.o:"; nm greet.o | awk '{print "  ", $(NF-1), $NF}'
gcc main.o greet.o -o app && ./app          # 2. link  3. load and run
```

Output:

```text
main.o:
   U greet
   T main
greet.o:
   T greet
   U printf
Hello, Asha
```

`nm` shows the names in a finished piece. <b>T</b> = "I have this". <b>U</b> = "I need this and do not know where it is" (undefined). The linker's work is to find a T for every U.

And if there is none?

```bash
cd /tmp/cl && gcc main.o -o broken 2>&1 | grep -o "undefined reference.*"
printf 'int main(void) { return 1 +; }\n' > typo.c; gcc typo.c 2>&1 | grep -o "error:.*" | head -1
```

Output:

```text
undefined reference to `greet'
error: expected expression before ‘;’ token
```

| Step | Input | Output | Typical error |
|---|---|---|---|
| <b>Preprocess</b> | `.c` | `.c` with all `#include` filled in | "No such file or directory" |
| <b>Compile</b> | Text | Machine code with gaps (`.o`) | "expected ';'", wrong types |
| <b>Link</b> | `.o` files, libraries | Program | <b>"undefined reference to"</b> |
| <b>Load</b> | Program | Process in memory | <b>"cannot open shared object file"</b> |
| <b>Run</b> | | | Crash, wrong result |

The first three happen at <b>compile time</b>, the last two at <b>run time</b>. An error at compile time only annoys you. One at run time annoys your users.

---

## Static or dynamic linking

```bash
cd /tmp/cl
gcc -static main.o greet.o -o app_static
echo "dynamic: $(stat -c %s app | awk '{print int($1/1000)}') kB, static: $(stat -c %s app_static | awk '{print int($1/1000)}') kB"
echo "app needs at the start:"; ldd app | awk '{print "  ", $1}' | grep -E "libc|ld-linux"
echo "app_static needs:"; ldd app_static 2>&1 | sed 's/^\t/   /'

gcc -shared -fPIC greet.c -o libgreet.so            # our own library as a separate file
gcc main.c -L. -lgreet -o app_dyn
./app_dyn 2>&1 | grep -o "error while.*"            # linked, but not found when loading
LD_LIBRARY_PATH=. ./app_dyn                         # say where to look
printf '#include <stdio.h>\nvoid greet(const char *n) { printf("Namaste, %%s\\n", n); }\n' > greet.c
gcc -shared -fPIC greet.c -o libgreet.so            # only the library is new, the program is the same
LD_LIBRARY_PATH=. ./app_dyn
```

Output:

```text
dynamic: 70 kB, static: 640 kB
app needs at the start:
   libc.so.6
   /lib/ld-linux-aarch64.so.1
app_static needs:
   not a dynamic executable
error while loading shared libraries: libgreet.so: cannot open shared object file: No such file or directory
Hello, Asha
Namaste, Asha
```

Look at the last line: the program was <b>not</b> translated anew, yet behaves differently. That is the strength (a security hole in a library is closed for all programs at once) and the danger (an update can break a program that nobody has touched).

| | Static | Dynamic |
|---|---|---|
| File | Large | Small |
| Needs on the target computer | Nothing | The right libraries in the right version |
| Memory with 50 programs | The library 50 times | <b>Once, shared by all</b> |
| Update of a library | Build every program anew | Exchange one file |
| Start | Slightly faster | Slightly slower |
| Typical | Go, small container images | Most Linux and Windows programs |

Do not mix up: static <b>linking</b> (copied into the file) and <b>loading</b> (fetched into memory). Even with a statically linked program not everything goes into memory at once. The operating system only fetches the pages that are really touched: [Virtual Memory and Page Replacement](/wiki/computer-science/virtual-memory-and-page-replacement).

---

## Compiler, interpreter, and what lies in between

The pure forms have become rare:

![Four ways from text to processor](cs-compile-models.svg)

| | C, Rust, Go | Java, C# | Python | JavaScript |
|---|---|---|---|---|
| Before the start | To machine code | To <b>bytecode</b> | (Automatically) to bytecode | Nothing |
| While running | Nothing | JIT turns busy parts into machine code | Bytecode is interpreted | Interpreted, then JIT |
| File for each processor? | Yes, one each | No, one for all | No | No |
| Start | At once | Slower | Quick | Quick |
| Speed on calculations | Very high | High after warming up | Low | High after warming up |

"Python is interpreted line by line" is therefore not quite right. Python translates the <b>whole file</b> first, into bytecode for an imaginary processor:

```py
import dis
code = compile("x = a * 2 + 1", "", "exec")
for i in dis.get_instructions(code): print(f"  {i.opname:<14}{i.argrepr}")
try: compile("print('first line')\nif x\n", "file.py", "exec")
except SyntaxError as e: print("line", e.lineno, "is wrong, and line 1 was not carried out either")
```

Output:

```text
  RESUME        
  LOAD_NAME     a
  LOAD_CONST    2
  BINARY_OP     *
  LOAD_CONST    1
  BINARY_OP     +
  STORE_NAME    x
  RETURN_CONST  None
line 2 is wrong, and line 1 was not carried out either
```

That is what the `.pyc` files in `__pycache__` are.

### What does it cost?

```bash
cd /tmp/cl
printf '#include <stdio.h>\nint main(void){ unsigned long s=0; for (unsigned long i=0;i<200000000UL;i++) s = s*31 + i; printf("%%lu\\n", s); }\n' > loop.c
gcc -O2 loop.c -o loop
printf 's = 0\nfor i in range(5000000): s = (s * 31 + i) & 0xFFFFFFFFFFFFFFFF\nprint(s)\n' > loop.py
ms() { local a=$(date +%s%N); "$@" > /dev/null; echo $(( ($(date +%s%N) - a) / 1000 )); }
C=$(ms ./loop); P=$(ms python3 loop.py)
awk -v c=$C -v p=$P 'BEGIN { r = (p/5e6) / (c/2e8); print "per round Python needs", (r > 50 ? "more than 50" : "about " int(r)), "times as long as C" }'
rm -rf /tmp/cl
```

Output:

```text
per round Python needs more than 50 times as long as C
```

That sounds worse than it is. Most programs wait for databases and networks. And where it matters, Python calls C: NumPy, pandas, the AI libraries. The loop then runs in translated code.

---

## What happens when loading

You type `./app` and press Enter:

1. The shell calls `fork` and `exec`: [Processes](/wiki/computer-science/processes).
2. The operating system looks at the first bytes of the file. (Linux format: <b>ELF</b>, Windows: PE, macOS: Mach-O. If it begins with `#!`, it starts the program named there: [Shell Scripting](/wiki/computer-science/shell-scripting).)
3. It sets up an address space and notes: "the code lies in this file from here to there". <b>Nothing is copied yet.</b>
4. With dynamic programs the <b>dynamic loader</b> (`ld.so`) comes first. It finds the libraries and enters the addresses.
5. The jump to the beginning. Then `main`.

A program can also fetch a library <b>later</b>, in the middle of running, for example a plug-in: <b>dynamic loading</b> (`dlopen`). Every `import` of a C library in Python does exactly this.

---

## Why this still concerns you today

- <b>"Works on my computer."</b> Usually a dynamic library in another version. This is the main reason for [Docker](/wiki/computer-science/docker): pack everything in.
- <b>`exec format error`:</b> the program was built for another processor (Intel instead of ARM). A classic with Apple computers and cloud servers.
- <b>JVM warm-up:</b> a freshly started Java service is slow for the first few minutes. That matters when scaling up and with [Lambda: Code Without Servers](/wiki/computer-science/lambda-code-without-servers).
- <b>Build time:</b> large C++ projects take hours. That is why only changed files are translated anew, and results are kept.

---

## Common mistakes

- <b>"Interpreted = slow."</b> JavaScript is interpreted at first and yet often fast.
- <b>Confusing linker errors with compiler errors.</b> "Undefined reference" is never a typing mistake in the syntax. A file or library is missing.
- <b>Shipping the debug version</b> without optimisation (`-O2`).
- <b>Relying on libraries of the target computer</b> without writing down the version.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a compiler and an interpreter?

A compiler translates the whole program into another form before it runs. An interpreter carries it out directly. Many languages combine both: compile to bytecode, then interpret or translate again while running.
</toggle>

<toggle>
What does the linker do?

It joins compiled files and libraries into one program and replaces references to names with addresses.
</toggle>

<toggle>
What is the difference between static and dynamic linking?

Static: the library's code is copied into the program. Dynamic: the program only contains a reference, and the library is found and connected at start-up.
</toggle>

<toggle>
What does the loader do?

It sets up the program in memory, connects dynamic libraries and jumps to the entry point.
</toggle>

<toggle>
What is a JIT compiler?

One that translates frequently executed parts into machine code while the program is running, using what it has observed so far.
</toggle>

<toggle>
What is bytecode?

Instructions for a virtual machine. The same bytecode runs on every processor for which there is such a machine.
</toggle>

---

## Interview cheatsheet

- Compile → link → load → run.
- U needs a T.
- Static: large and independent. Dynamic: small and shared.
- Java, Python: bytecode. Java, JavaScript: + JIT.
- Undefined reference = linker. Shared object = loader.

## Where this leads

- [Processes](/wiki/computer-science/processes): what comes out in the end
- [Virtual Memory and Page Replacement](/wiki/computer-science/virtual-memory-and-page-replacement): why loading is so quick
- [Docker](/wiki/computer-science/docker): packing all the libraries in
- [Cold Starts & Failure Modes](/wiki/system-design/cold-starts-failure-modes): slow beginnings in large systems

Sources: own runs with GCC, Python 3.13 on Linux (ARM). The statements on Java and JavaScript were not measured here.
