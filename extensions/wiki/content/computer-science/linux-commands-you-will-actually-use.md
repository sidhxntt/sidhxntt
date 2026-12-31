---
title: "Linux Commands You Will Actually Use"
slug: "linux-commands-you-will-actually-use"
section: "Computer Systems"
group: "Linux & Shell"
order: 1023
icon: "🐧"
cover: "https://images.unsplash.com/photo-1663770114127-4f61cb62b56d"
coverPosition: "50%"
---

<callout icon="🐧" color="yellow_bg">
<b>You need about forty commands. Each does one thing. The trick is the pipe: what one gives out, the next one takes in.</b>

- <b>Lost?</b> <code>pwd</code>, <code>ls</code>, <code>man name</code> or <code>name --help</code>
- <b>Server slow?</b> <code>uptime</code>, <code>free -h</code>, <code>df -h</code>, <code>top</code>. In this order
- <b><code>rm</code> has no waste bin.</b> Look with <code>ls</code> first what you are about to delete
</callout>


<table-of-contents />

---

## In plain words

A workshop with small tools instead of one huge machine. There is a saw, a file, a sieve. No tool can do much on its own. But you can stand them in a row, and the workpiece travels from one to the next:

"Take the log file, <b>sieve out</b> the errors, <b>cut out</b> the address, <b>sort</b>, <b>count</b>, show the <b>first ten</b>."

This was the idea of the inventors of Unix around 1970: small programs that do one thing well and speak the common language <b>text</b>. The pipe `|` is the conveyor belt between them.

Where the comparison stops: a saw does not saw off your workbench by mistake. `rm -rf` does.

---

## Finding your way

```bash
rm -rf /tmp/lx && mkdir -p /tmp/lx && cd /tmp/lx
mkdir -p project/{src,logs,docs}                   # several at once, -p: create what is missing
touch project/src/{main,test}.py; echo "read me" > project/docs/readme.txt
cd project; pwd; ls; ls -a src
cp -r docs docs_copy; mv docs_copy backup; rm -r backup; ls
find . -name "*.py"; find . -type f -size +1c
```

Output:

```text
/tmp/lx/project
docs
logs
src
.
..
main.py
test.py
docs
logs
src
./src/main.py
./src/test.py
./docs/readme.txt
```

| Command | Does | Good to know |
|---|---|---|
| `pwd` | Where am I? | |
| `cd` | Go to | `cd -` back, `cd` alone: home |
| `ls` | Show | `-l` details, `-a` hidden ones, `-h` readable sizes, `-t` by time |
| `mkdir`, `rmdir` | Create, remove empty folder | `mkdir -p a/b/c` |
| `touch` | Create an empty file, or renew the time stamp | |
| `cp`, `mv` | Copy, move or rename | `cp -r` for folders, `-i` asks first |
| `rm` | Delete <b>for good</b> | `-r` with everything in it, `-i` asks |
| `find` | Search now, by name, size, age | `find . -mtime -1`: changed in the last day |
| `locate` | Search in a list that is made once a day | Quick, but not up to date |
| `ln -s` | Create a link | |

Shortcuts: `.` here, `..` one up, `~` home, `/` right at the top. The keys <b>Tab</b> (complete), <b>↑</b> (last command) and <b>Ctrl+R</b> (search old commands) save the most time.

---

## Reading and searching text

```bash
cd /tmp/lx/project
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
  ip=10.0.0.$((i % 3 + 1)); code=200; [ $((i % 4)) = 0 ] && code=500; [ $i = 7 ] && code=404
  echo "2026-01-01T10:00:$(printf %02d $i) $ip GET /page$((i % 2)) $code $((i * 37 % 90))ms"
done > logs/access.log
head -3 logs/access.log
echo "--- how many errors?";                 grep -c " 500 " logs/access.log
echo "--- who asks most often?";             awk '{print $2}' logs/access.log | sort | uniq -c | sort -rn
echo "--- slower than 60 ms";                awk '{t = $6; sub("ms", "", t); if (t + 0 > 60) print $4, $6}' logs/access.log
echo "--- average duration";                 awk '{sum += $6} END {print sum / NR " ms"}' logs/access.log
echo "--- replace";                          sed 's/GET //; s/10\.0\.0\./host-/' logs/access.log | head -2
```

Output:

```text
2026-01-01T10:00:01 10.0.0.2 GET /page1 200 37ms
2026-01-01T10:00:02 10.0.0.3 GET /page0 200 74ms
2026-01-01T10:00:03 10.0.0.1 GET /page1 200 21ms
--- how many errors?
3
--- who asks most often?
      4 10.0.0.3
      4 10.0.0.2
      4 10.0.0.1
--- slower than 60 ms
/page0 74ms
/page1 79ms
/page1 63ms
/page0 84ms
--- average duration
45.5 ms
--- replace
2026-01-01T10:00:01 host-2 /page1 200 37ms
2026-01-01T10:00:02 host-3 /page0 200 74ms
```

| Command | Does |
|---|---|
| `cat` | Print everything |
| <b>`less`</b> | Scroll, search with `/`, quit with `q`. (`more` is the older, simpler one) |
| `head`, `tail` | Beginning, end. <b>`tail -f`</b> follows a growing file |
| <b>`grep`</b> | Lines with a pattern. `-i` upper/lower case does not matter, `-r` in all files, `-v` those without, `-C 3` with surroundings |
| `sort`, `uniq -c` | Sort, count neighbouring equal ones (so always sort first) |
| `cut`, <b>`awk`</b> | Cut out columns |
| <b>`sed`</b> | Search and replace |
| `wc -l` | Count lines |
| `diff` | Compare two files |
| `jq` | The same for JSON |
| `nano`, `vim` | Edit. (Trapped in vim? `Esc`, then `:q!`) |

### Pipes and redirection

```bash
cd /tmp/lx
ls project/src nothing > out.txt 2> err.txt;  echo "out: $(wc -l < out.txt) lines, err: $(cut -d: -f3 err.txt)"
ls project/src nothing > all.txt 2>&1;        echo "both in one: $(wc -l < all.txt) lines"
echo '{"user": {"name": "Asha", "tags": ["a", "b"]}}' | jq -r '.user.name, (.user.tags | length)'
```

Output:

```text
out: 3 lines, err:  No such file or directory
both in one: 4 lines
Asha
2
```

`>` overwrites, `>>` appends, `<` reads from, `2>` error messages, `|` on to the next. There are three channels: 0 input, 1 output, 2 errors.

---

## Rights

```bash
cd /tmp/lx; echo 'echo "it runs"' > go.sh
ls -l go.sh | cut -c1-10; ./go.sh 2>&1 | grep -o "Permission denied"
chmod +x go.sh; ls -l go.sh | cut -c1-10; ./go.sh
chmod 640 go.sh; ls -l go.sh | cut -c1-10
```

Output:

```text
-rw-r--r--
Permission denied
-rwxr-xr-x
it runs
-rw-r-----
```

![How to read rwxr-x---](cs-linux-rights.svg)

`r` = 4, `w` = 2, `x` = 1, added together. 755 = owner everything, others read and execute. 600 = only the owner (needed for SSH keys). For folders `x` means "may go in".

- `chown asha:team file`: change owner and group. `chgrp`: only the group
- `sudo command`: carry out as administrator. `su - asha`: become another user
- <b>`chmod 777` is never the solution</b>, but the end of the search for the solution

Users and groups: `useradd`, `usermod -aG group user` (with `-a`! otherwise the old groups are gone), `userdel`, `groupadd`. On Debian and Ubuntu there is the friendlier `adduser`.

---

## Processes

```bash
sleep 300 & P=$!                                   # & : in the background
ps -o stat,comm -p $P | tail -1
kill $P; wait $P 2> /dev/null; echo "exit code $? (= 128 + 15: ended politely)"
sleep 300 & P=$!; kill -9 $P; wait $P 2> /dev/null; echo "exit code $? (= 128 + 9: ended by force)"
ps aux | head -1
```

Output:

```text
S    sleep
exit code 143 (= 128 + 15: ended politely)
exit code 137 (= 128 + 9: ended by force)
USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND
```

- `ps aux` everything, once. <b>`top`</b> or `htop` live
- <b>`kill`</b> asks politely (signal 15), so that the program can clear up. <b>`kill -9`</b> is the power plug. Only if nothing else helps
- `pkill name`, `killall name`: by name. Careful, it hits all of that name
- `Ctrl+C` end, `Ctrl+Z` pause, then `bg` or `fg`
- `nohup command &`: carries on running when you log out. Better: `tmux`, or a systemd service

---

## How is the machine?

```bash
uptime | sed 's/.*load/load/' | awk '{print $1, $2, "(three numbers: the last 1, 5, 15 minutes)"}'
nproc | awk '{print "cores: " $1 ". Load above " $1 " means: somebody is waiting"}'
free -h | head -1; df -h / | head -1
du -sh /tmp/lx | cut -f1; uname -s
```

Output:

```text
load average: (three numbers: the last 1, 5, 15 minutes)
cores: 2. Load above 2 means: somebody is waiting
               total        used        free      shared  buff/cache   available
Filesystem      Size  Used Avail Use% Mounted on
44K
Linux
```

| Question | Command |
|---|---|
| Is it overloaded? | `uptime`: compare load with the number of cores |
| <b>Is the memory full?</b> | `free -h`: look at <b>available</b> |
| <b>Is the disk full?</b> | `df -h`. Who is it? `du -sh * \| sort -h` |
| Where does it stick: processor, disk, memory? | `vmstat 1`: `wa` = waiting for disk, `si/so` = swapping |
| What did the kernel say? | `dmesg \| tail` |
| What did the service say? | `journalctl -u name -f`, or `/var/log` |
| Who is logged on? | `w`, `who`, `last` |
| Which system? | `uname -a`, `cat /etc/os-release` |

If `df` says full and `du` finds nothing: a deleted file is still held open by a program. `lsof +L1` shows it: [Files and File Systems](/wiki/computer-science/files-and-file-systems).

Managing disks (`lsblk`, `fdisk`, `parted`, `mkfs`, `mount`, `umount`): <b>`lsblk`</b> only looks and is harmless. `mkfs` and `fdisk` delete data. Read twice, type once.

---

## Network

```bash
cd /tmp/lx/project && (python3 -m http.server 8765 --bind 127.0.0.1 > /dev/null 2>&1 & echo $! > /tmp/lx/pid); sleep 1
ss -ltn | grep -o "127.0.0.1:8765"
curl -s --noproxy 127.0.0.1 http://127.0.0.1:8765/docs/readme.txt
curl -s --noproxy 127.0.0.1 -o /dev/null -w "code %{http_code}\n" http://127.0.0.1:8765/nothing
kill $(cat /tmp/lx/pid)
```

Output:

```text
127.0.0.1:8765
read me
code 404
```

| Command | Question |
|---|---|
| `ping host` | Is it there? (Some do not answer on purpose) |
| <b>`curl -v url`</b> | What does the server really answer? |
| `wget url` | Download |
| `dig name` | Which address belongs to it? [DNS: The Internet's Phone Book](/wiki/computer-science/dns-the-internets-phone-book) |
| <b>`ss -tlnp`</b> | Who is listening on which port? (`netstat` is the old one) |
| `ip a`, `ip route` | My addresses, my way out (`ifconfig` is the old one) |
| `traceroute host` | Which way? |
| `hostname` | What am I called? |
| `ssh user@host` | Work on another computer |
| `scp a user@host:/b`, <b>`rsync -av`</b> | Copy. `rsync` only transfers what has changed |

---

## Packing and installing

```bash
cd /tmp/lx && tar czf p.tar.gz project && tar tzf p.tar.gz | grep -c . && mkdir there && tar xzf p.tar.gz -C there && ls there/project
seq 1 20000 > n.txt; for c in gzip bzip2 xz; do cp n.txt m.txt; $c m.txt 2> /dev/null && ls m.txt.* | sed 's/m.txt/n.txt/' | tr -d '\n' && echo " $(cat m.txt.* | wc -c) of $(wc -c < n.txt) bytes"; rm -f m.txt*; done
```

Output:

```text
8
docs
logs
src
n.txt.gz 45010 of 108894 bytes
n.txt.bz2 25147 of 108894 bytes
n.txt.xz 4948 of 108894 bytes
```

`tar`: <b>c</b>reate, e<b>x</b>tract, <b>t</b>able of contents, <b>z</b> gzip, <b>f</b> file. `zip` and `unzip` for exchange with Windows.

| System | Install | Update list |
|---|---|---|
| Debian, Ubuntu | `apt install name` (in scripts: `apt-get`) | `apt update` |
| Fedora, Red Hat, Amazon Linux | `dnf install name` (older: `yum`) | |
| openSUSE | `zypper install name` | |
| Alpine (containers) | `apk add name` | |
| macOS | `brew install name` | |

---

## At certain times, and permanently

<b>cron</b> starts something regularly. `crontab -e` opens your list:

```bash
# minute hour day month weekday   command
30 2 * * *      /opt/backup.sh >> /var/log/backup.log 2>&1      # every night at 2:30
*/5 * * * *     /opt/check.sh                                    # every five minutes
0 9 * * 1       /opt/report.sh                                   # Mondays at 9
```

(Not carried out here: there is no cron service on this machine.) The classic trap: cron knows hardly any environment variables. What works in your shell fails there. So always write full paths. For once only: `at 18:00`. For many jobs that depend on each other: [Workflow Orchestration with Airflow](/wiki/system-design/workflow-orchestration-with-airflow).

<b>systemd</b> runs services: `systemctl status nginx`, `start`, `stop`, `restart`, `enable` (also after a restart). The older `service nginx restart` often still works.

---

## Dangerous things

- `rm -rf /some/folder /*`: one blank too many
- `rm -rf "$FOLDER"/`: what if `$FOLDER` is empty? Use `"${FOLDER:?}"`
- `> file`: empties it immediately
- `dd of=/dev/sda`: overwrites the disk
- <b>`curl ... | sudo bash`:</b> you execute something unread as administrator

---

## Common mistakes

- <b>`kill -9` first.</b>
- <b>`uniq` without `sort`.</b>
- <b>File names with blanks</b> without quotation marks.
- <b>Doing everything as root.</b>
- <b>Reading the answer on the internet and not `man`.</b>

---

## Deep dive (interview Q&A)

<toggle>
A server is slow. What do you look at?

uptime (load compared with cores), top (who?), free (available memory, swap), df (disk full?), vmstat or iostat (waiting for disk?), then the logs of the service.
</toggle>

<toggle>
What does chmod 755 mean?

Owner: read, write, execute (7). Group and others: read and execute (5).
</toggle>

<toggle>
What is the difference between kill and kill -9?

kill sends SIGTERM, which the program can catch in order to clear up. -9 is SIGKILL: the kernel ends it at once, without any clearing up.
</toggle>

<toggle>
How do you find out who is using a port?

ss -tlnp or lsof -i :port.
</toggle>

<toggle>
What does 2>&1 do?

It sends error messages to the same place as the normal output.
</toggle>

<toggle>
What is the difference between find and locate?

find searches the disk now. locate searches a prepared list, is faster but possibly out of date.
</toggle>

---

## Interview cheatsheet

- uptime, free, df, top, logs.
- grep, sort, uniq -c, sort -rn, head.
- r4 w2 x1.
- 15 politely, 9 by force.
- ss, ip, dig, curl.

## Where this leads

- [Shell Scripting](/wiki/computer-science/shell-scripting): turning commands into programs
- [Deploy on Plain EC2](/wiki/computer-science/deploy-on-plain-ec2): using all this on a real server
- [Observability](/wiki/system-design/observability): when there are a hundred servers

Sources: own runs on Ubuntu 24.04. Commands without an output were not run here.
