---
title: "Git and GitHub"
slug: "git-and-github"
section: "Programming & Algorithms"
group: "Programming Foundations"
order: 2006
icon: "🌿"
cover: "https://images.unsplash.com/photo-1607729050964-7bafb9dc1346"
coverPosition: "50%"
---

<callout icon="🌿" color="green_bg">
<b>Git is a time machine for a folder. Every commit is a photo of all the files. A branch is only a bookmark on one of the photos.</b>

- <b>Three places:</b> your folder, the tray (staging), the album (repository)
- <b>Git</b> is the tool on your computer. <b>GitHub</b> is a website on which many people store their albums
- What has been committed can almost always be saved. What has not been committed cannot
</callout>


<table-of-contents />

---

## In plain words

You write a thesis and save: `thesis.doc`, `thesis_new.doc`, `thesis_final.doc`, `thesis_final_REALLY.doc`. You know how that ends.

Git does it properly:

- You take a <b>photo</b> of the whole folder whenever something is finished, and write underneath it what is new. A <b>commit</b>.
- The photos hang in a chain. Each knows the one before it.
- You want to try something risky? You open a <b>second chain</b> from the same photo. A <b>branch</b>. If it goes well, you join both together (<b>merge</b>). If not, you throw it away.
- Two people work at the same time, each with a <b>complete</b> album at home. Now and then they compare.

Where the comparison stops: a photo of a thousand files would be large. Git stores identical files only once, so an additional photo costs almost nothing.

---

## Why version control?

| | Central (Subversion) | <b>Distributed</b> (Git, Mercurial) |
|---|---|---|
| Whole history | Only on the server | <b>On every computer</b> |
| Without a network | You can hardly do anything | Commit, branch, compare: everything |
| Server gone | History gone | Everyone has a copy |
| Getting started | Simpler | More terms to learn |

---

## The three places

![What each command moves where](cs-git-areas.svg)

```bash
export GIT_CONFIG_GLOBAL=/tmp/gitconf GIT_AUTHOR_DATE="2026-01-01T10:00:00" GIT_COMMITTER_DATE="2026-01-01T10:00:00"
git config --global user.name "Asha"; git config --global user.email asha@example.com; git config --global init.defaultBranch main; git config --global advice.detachedHead false
rm -rf /tmp/g1 && mkdir /tmp/g1 && cd /tmp/g1 && git init -q
echo "flour" > recipe.txt; echo "call mum" > private.txt
git status --short                              # ?? = Git does not know it yet
git add recipe.txt; git status --short          # A = on the tray
git commit -q -m "Start the recipe"
echo "sugar" >> recipe.txt; git diff --unified=0 | tail -1
git commit -q -am "Add sugar"
git log --oneline | sed 's/^[0-9a-f]*/<id>/'
```

Output:

```text
?? private.txt
?? recipe.txt
A  recipe.txt
?? private.txt
+sugar
<id> Add sugar
<id> Start the recipe
```

Why the <b>tray</b>? So that you can choose. You have changed five files, but two belong together. Put only those on the tray: one commit, one thought.

A good commit message finishes the sentence "This commit will ...": <i>Add discount for members</i>. Not: <i>fix</i>, <i>stuff</i>, <i>asdf</i>.

### `.gitignore`

A list of what Git should not see: `node_modules/`, `.env`, `*.log`. <b>Passwords never belong in Git.</b> Even if you delete them in the next commit, they stay in the history. If it does happen: treat the password as stolen and change it.

---

## What a commit really is

```bash
export GIT_CONFIG_GLOBAL=/tmp/gitconf; cd /tmp/g1
git cat-file -p HEAD | sed -E 's/[0-9a-f]{40}/<id>/; s/[0-9]{10} \+0000/<time>/'
echo "branch main is a file with $(wc -c < .git/refs/heads/main) characters"
```

Output:

```text
tree <id>
parent <id>
author Asha <asha@example.com> 1767241800 +0530
committer Asha <asha@example.com> 1767241800 +0530

Add sugar
branch main is a file with 41 characters
```

A commit contains: a pointer to the state of <b>all</b> the files (tree), a pointer to its <b>parent</b>, who, when, why. The id is a fingerprint of all this. If anything changed in an old commit, its id would change, and so would that of every one after it: [Cryptographic Hashing and Storing Passwords](/wiki/computer-science/cryptographic-hashing-and-storing-passwords).

And a branch? A tiny file with 40 characters of id and a line break. That is why creating a branch in Git takes no time at all.

---

## Branches and joining them

![A branch, joined in three ways](cs-git-branches.svg)

```bash
export GIT_CONFIG_GLOBAL=/tmp/gitconf; cd /tmp/g1
git switch -q -c vanilla; echo "vanilla" >> recipe.txt; git commit -q -am "Add vanilla"
git switch -q main;       echo "serves 4" > info.txt; git add info.txt; git commit -q -m "Note portions"
git merge -q --no-edit vanilla
git log --oneline --graph | sed -E 's/[0-9a-f]{7}/<id>/'
cat recipe.txt
```

Output:

```text
*   <id> Merge branch 'vanilla'
|\  
| * <id> Add vanilla
* | <id> Note portions
|/  
* <id> Add sugar
* <id> Start the recipe
flour
sugar
vanilla
```

| | <b>Merge</b> | <b>Squash</b> | <b>Rebase</b> |
|---|---|---|---|
| Result | Both chains stay, a commit with two parents joins them | All your commits become a single one | Your commits are written <b>anew</b> onto the end |
| History | True, but branched | Short and clean | A straight line |
| Danger | None | Details are lost | Old commits get new ids |

<b>The golden rule:</b> never rebase what others already have. They would have the old commits, you the new ones, and Git would believe that both are needed.

If nothing has happened on `main` in the meantime, Git only moves the bookmark forward: <b>fast-forward</b>.

### Conflicts

Two people changed the same line. Git cannot know who is right, and asks:

```bash
export GIT_CONFIG_GLOBAL=/tmp/gitconf; cd /tmp/g1
git switch -q -c less;  sed -i 's/sugar/100 g sugar/' recipe.txt; git commit -q -am "Less sugar"
git switch -q main;     sed -i 's/sugar/300 g sugar/' recipe.txt; git commit -q -am "More sugar"
git merge less 2>&1 | tail -1
cat recipe.txt
printf 'flour\n200 g sugar\nvanilla\n' > recipe.txt          # you decide, and delete the three marker lines
git commit -q -am "Merge: agree on 200 g"; git log -1 --format=%s
```

Output:

```text
Automatic merge failed; fix conflicts and then commit the result.
flour
<<<<<<< HEAD
300 g sugar
=======
100 g sugar
>>>>>>> less
vanilla
Merge: agree on 200 g
```

A conflict is not an accident. It is a question. The smaller and more frequent your commits and merges are, the fewer you get.

---

## Undoing

The question is always: <b>how far has it already got?</b>

| Situation | Command | What is lost? |
|---|---|---|
| Changed, not yet on the tray | `git restore file` | <b>Your change, for good</b> |
| On the tray by mistake | `git restore --staged file` | Nothing |
| Last commit message wrong, not pushed yet | `git commit --amend` | Nothing |
| Take back the last commit, keep the changes | `git reset --soft HEAD~1` | Nothing |
| Throw away the last commit completely | `git reset --hard HEAD~1` | The changes (see reflog) |
| <b>Already pushed</b> | `git revert <id>` | Nothing: a <b>new</b> commit does the opposite |
| Put something aside for a moment | `git stash`, later `git stash pop` | Nothing |

```bash
export GIT_CONFIG_GLOBAL=/tmp/gitconf; cd /tmp/g1
echo "salt" >> recipe.txt; git commit -q -am "Add salt"
git revert --no-edit HEAD > /dev/null; echo "after revert: $(tail -1 recipe.txt)"; git log -2 --format=%s
git reset -q --hard HEAD~2; echo "after hard reset: $(git log -1 --format=%s)"
git reset -q --hard 'HEAD@{1}'; echo "saved through the reflog: $(git log -1 --format=%s)"
```

Output:

```text
after revert: vanilla
Revert "Add salt"
Add salt
after hard reset: Merge: agree on 200 g
saved through the reflog: Revert "Add salt"
```

The last line is the safety net: `git reflog` notes where you were, for about 90 days. Commits that no branch can see any more can be fetched back with it.

### Looking things up

| I want to know | Command |
|---|---|
| What have I changed, not yet on the tray? | `git diff` |
| What is on the tray, ready for the commit? | `git diff --staged` |
| What does this branch have that `main` does not? | `git log main..my-branch` |
| What is in this one commit? | `git show <id>` |
| The history of one file, even if it was renamed | `git log --follow file` |
| What have I put aside? | `git stash list`, throw away: `git stash drop` |

Rename and delete files with `git mv old new` and `git rm file`. Then the change is on the tray at once.

```bash
export GIT_CONFIG_GLOBAL=/tmp/gitconf; rm -rf /tmp/g2 && mkdir /tmp/g2 && cd /tmp/g2 && git init -q
echo "flour" > cake.txt; git add .; git commit -q -m "Start"; git switch -q -c my-branch
git mv cake.txt lemon-cake.txt; git commit -q -m "Rename the cake"; echo "lemon" >> lemon-cake.txt; git commit -q -am "Add lemon"
echo "only on my branch:"; git log --format="  %s" main..my-branch
echo "history of the file, past the rename:"; git log --follow --format="  %s" lemon-cake.txt
echo "sugar" >> lemon-cake.txt; git add .; echo "on the tray: $(git diff --staged | tail -1)"
git stash -q; echo "put aside: $(git stash list | wc -l)"; git stash pop -q; echo "and back: $(tail -1 lemon-cake.txt)"
```

Output:

```text
only on my branch:
  Add lemon
  Rename the cake
history of the file, past the rename:
  Add lemon
  Rename the cake
  Start
on the tray: +sugar
put aside: 1
and back: sugar
```

If certain files should be ignored in <b>all</b> your projects, such as those of your editor, enter them in a file of your own and tell Git once: `git config --global core.excludesfile ~/.gitignore_global`.

---

## With others: remote

```bash
export GIT_CONFIG_GLOBAL=/tmp/gitconf; rm -rf /tmp/hub.git /tmp/ben; cd /tmp/g1
git clone -q --bare . /tmp/hub.git; git remote add origin /tmp/hub.git        # our own little "GitHub"
git clone -q /tmp/hub.git /tmp/ben; cd /tmp/ben
echo "bake 30 min" >> recipe.txt; git commit -q -am "Add baking time"; git push -q
cd /tmp/g1; git fetch -q; echo "behind by: $(git rev-list --count main..origin/main)"
git merge -q origin/main; tail -1 recipe.txt
```

Output:

```text
behind by: 1
bake 30 min
```

- <b>clone:</b> fetch a complete copy, once at the start
- <b>fetch:</b> look what is new. Your files stay as they are
- <b>pull:</b> fetch + merge (or rebase, depending on the setting)
- <b>push:</b> upload your commits

If `push` is refused, somebody was quicker. Pull first, then push. `push --force` overwrites their work. If it has to be, then `--force-with-lease`.

---

## GitHub: the place where people meet

Git is the engine, GitHub is a car with this engine. GitLab and Bitbucket are other cars.

### Pull request

A pull request is not a Git command. It is a page on GitHub that says: "I have finished this branch. Please have a look and take it over."

![Flow diagram: Branch, Commits, Push, Open pull request, Tests green?, Someone has read it?, Merge into main, Delete branch](diagram:flow-b3b907618dd0.svg)

Do not confuse it with `git pull`: that is a command which fetches things for you.

- <b>Small</b> pull requests are read properly. With 2,000 lines everyone writes "looks good".
- Write down <b>why</b>, not only what.
- <b>Protected branch:</b> nobody may push directly to `main`, and nothing gets in without green tests.

### Fork or clone?

| | Clone | Fork |
|---|---|---|
| Where | On your computer | On GitHub, under your name |
| What for | Working | If you are <b>not allowed</b> to write to the original |

For open source: fork, clone, branch, push to your fork, pull request to the original.

### What else there is

- <b>Issues:</b> bugs and wishes, with labels and boards
- <b>Actions:</b> run something automatically on every push: tests, build, deployment: [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines). <b>Artifacts</b> are files that such a run leaves behind
- <b>Releases and tags:</b> a name for a certain commit, such as `v1.4.0`
- <b>Packages:</b> storage for finished packages and container images. In contrast to the npm registry they are tied to your GitHub account and its permissions

### How do teams arrange their branches?

- <b>Trunk-based:</b> short branches, merged after a day or two. Usual today
- <b>GitFlow:</b> additional long-lived branches for development and releases. Makes sense if you have to look after several versions at once

---

## Common mistakes

- <b>One huge commit on Friday evening.</b>
- <b>Working directly on `main`.</b>
- <b>Passwords in the repository.</b>
- <b>Rebasing shared branches</b>, or `push --force` to them.
- <b>Committing conflict markers</b> (`<<<<<<<`).
- <b>Large binary files.</b> They stay in the history for ever. For that there is Git LFS.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between Git and GitHub?

Git is the version control program on your computer. GitHub is a service that stores Git repositories and adds collaboration: pull requests, issues, automation.
</toggle>

<toggle>
What is the difference between merge and rebase?

Merge joins two histories with a commit that has two parents. Rebase writes your commits anew on top of the other branch, so the history becomes linear and the ids change.
</toggle>

<toggle>
What is the difference between reset and revert?

Reset moves the branch back and changes the history. Revert adds a new commit that cancels the old one, which is safe for shared branches.
</toggle>

<toggle>
What is the difference between fetch and pull?

Fetch only downloads. Pull also integrates into the current branch.
</toggle>

<toggle>
What is the staging area?

A preparation area in which you choose what goes into the next commit.
</toggle>

<toggle>
What is a detached HEAD?

You have checked out a commit directly instead of a branch. New commits belong to no branch and are easily lost, so create a branch first.
</toggle>

---

## Interview cheatsheet

- Folder → tray → album → remote.
- Branch = 40 characters.
- Shared: revert. Private: reset, rebase.
- fetch looks, pull takes over.
- reflog saves you.

## Where this leads

- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): what happens after the push
- [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code): servers as text in Git
- [Releases: Canary, Blue-Green, Rollback & Live Migrations](/wiki/system-design/releases-canary-blue-green-rollback-live-migrations): getting changes to the users safely

Sources: [Git documentation on restore](https://git-scm.com/docs/git-restore). All the commands were run with Git 2.43 in a temporary folder. GitHub itself was not used.
