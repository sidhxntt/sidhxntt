---
title: "Linters, Monorepos and Turborepo"
slug: "linters-monorepos-and-turborepo"
section: "Backend & Frontend"
group: "Browser & JavaScript"
order: 5007
icon: "🧰"
cover: "https://images.unsplash.com/photo-1545558014-8692077e9b5c"
coverPosition: "50%"
---

<callout icon="🧹" color="gray_bg">
<b>Around the actual code there is a small factory: it checks, tidies up, translates and packs. Well set up, you hardly notice it. Badly set up, you notice nothing else.</b>

- <b>Linter</b> finds mistakes. <b>Formatter</b> tidies up. Two different tasks
- <b>Bundler</b> turns 500 files into a few small ones for the browser
- <b>Monorepo</b> = many projects, one repository. <b>Turborepo</b> only rebuilds what has changed
</callout>


<table-of-contents />

---

## In plain words

You write a cookery book together with nine others.

- The <b>formatter</b> is the typesetter: same font everywhere, same margins. He does not read the content.
- The <b>linter</b> is the proofreader: "Here it says 200 g flour, but there is no flour in the list."
- The <b>type checker</b> asks: "You write 'bake for 3 eggs'. Do you mean minutes?"
- The <b>test cook</b> really cooks it: [Testing Basics](/wiki/computer-science/testing-basics).
- The <b>printing works</b> makes one handy book out of 500 loose sheets. That is the <b>bundler</b>.

And the <b>monorepo</b>? All the books of the publisher stand on one shelf and share one chapter "Basic recipes". If you improve it there, it is improved in all of them. And if only one book has changed, only that one is printed again.

Where the comparison stops: a proofreader has a coffee break. These tools run on <b>every</b> save, in fractions of a second.

---

## Packages and the lock file

```json
{
  "scripts": { "dev": "vite", "build": "vite build", "lint": "eslint .", "test": "vitest" },
  "dependencies":    { "react": "^19.0.0" },
  "devDependencies": { "eslint": "^10.0.0" }
}
```

| Written | Allows |
| --- | --- |
| <code>^19.2.0</code> | 19.x.x, from 19.2.0 |
| <code>~19.2.0</code> | 19.2.x |
| <code>19.2.0</code> | Exactly this one |

The numbers mean <b>major.minor.patch</b>: "something is broken now", "something new", "something repaired". That is a promise, not a guarantee.

That is why there is the <b>lock file</b>: it notes exactly what was installed, including packages of packages, with checksums. It <b>belongs in Git</b>.

- <code>npm install</code>: may choose newer versions, changes the lock file
- <b><code>npm ci</code></b>: exactly as in the lock file. For servers and builds

Every package can carry out code when being installed. A few letters mixed up in the name, and you have caught a malicious one. So: few packages, check the spelling, lock versions.

---

## Linter: finds mistakes


```bash
cat > eslint.config.js <<'END'
import js from "@eslint/js";
export default [
  js.configs.recommended,
  { languageOptions: { globals: { console: "readonly" } }, rules: { eqeqeq: "error", "prefer-const": "warn" } },
];
END
cat > shop.js <<'END'
export function price(list, code) {
  let discount = 0.1;
  if (code == "SUMMER") return list * (1 - discont);
  return list;
  console.log("never reached");
}
END
npx eslint shop.js | sed "s#/tmp/es/##" | grep -v "^$"
```

Output:

```text
shop.js
  2:7   error    'discount' is assigned a value but never used        no-unused-vars
  2:7   warning  'discount' is never reassigned. Use 'const' instead  prefer-const
  3:12  error    Expected '===' and instead saw '=='                  eqeqeq
  3:44  error    'discont' is not defined                             no-undef
  5:3   error    Unreachable code                                     no-unreachable
✖ 5 problems (4 errors, 1 warning)
  0 errors and 1 warning potentially fixable with the `--fix` option.
```

Without running the program even once: a typing error in <code>discont</code>, dead code, an unused variable, and a comparison that would turn <code>"0"</code> and <code>0</code> into the same thing.

Older instructions show a file <code>.eslintrc.json</code>. This is no longer read. Since version 9 it is called <code>eslint.config.js</code>:

```bash
mv eslint.config.js away.js && echo '{ "rules": { "semi": "error" } }' > .eslintrc.json; npx eslint shop.js 2>&1 | grep -m2 -i "eslint.config\|couldn"; mv away.js eslint.config.js
```

Output:

```text
ESLint couldn't find an eslint.config.* file.
From ESLint v9.0.0, the default configuration file is now eslint.config.*.
```

| Language | Linter | Formatter |
| --- | --- | --- |
| JavaScript, TypeScript | ESLint, Biome, Oxlint | Prettier, Biome |
| Python | <b>Ruff</b>, Pylint | Ruff, Black |
| Shell | ShellCheck | shfmt |
| CSS | Stylelint | Prettier |

---

## Formatter: tidies up

```bash
printf 'const   a={b:1,c:"two"}\nif(a.b){doIt( a ,"x" )}else{stop()}\n' > ugly.js && echo "before:" && cat ugly.js && echo "after:" && npx prettier ugly.js
```

Output:

```text
before:
const   a={b:1,c:"two"}
if(a.b){doIt( a ,"x" )}else{stop()}
after:
const a = { b: 1, c: "two" };
if (a.b) {
  doIt(a, "x");
} else {
  stop();
}
```

The point is not that Prettier's taste is the best. The point is that <b>nobody has to discuss it any more</b>, and that changes in Git only show what has really changed.

So do not check semicolons and quotation marks with ESLint any more, although old tutorials still do so. Division of labour: the formatter for the look, the linter for mistakes.

![Where is what checked? The earlier, the cheaper](cs-check-stations.svg)

---

## Types

TypeScript is JavaScript with labels on it. The labels are checked and then <b>thrown away</b>.

```ts
type Order = { id: number; items: string[]; paid?: Date };
function label(o: Order): string { return `#${o.id}: ${o.items.join(", ")}${o.paid ? "" : " (open)"}`; }
console.log(label({ id: 7, items: ["tea", "cake"] }));
```

Output:

```text
#7: tea, cake (open)
```

Node.js 22 simply skips the types when running (here with a switch). It does <b>not check</b> them. For that there is <code>tsc --noEmit</code>.

And the types only apply to <b>your</b> code. What comes from outside (JSON from an API) can be anything. Check it at the border, for example with Zod.

---

## Bundler: from many to few


```bash
printf 'export const used = () => "I am needed";\nexport const unused = () => "nobody calls me, although I am a very long text ".repeat(100);\n' > lib.js
printf 'import { used } from "./lib.js";\nconsole.log(used());\ndocument.querySelector("#more").onclick = async () => (await import("./chart.js")).draw();\n' > app.js
printf 'export const draw = () => console.log("a large chart library");\n' > chart.js
npx esbuild app.js --bundle --splitting --format=esm --minify --outdir=out --log-level=error
for f in out/*; do echo "$(basename $f | sed 's/-[A-Z0-9]*\./-HASH./'): $(wc -c < $f) bytes"; done
echo "the unused text in the result: $(grep -c 'nobody calls me' out/app.js) times"
```

Output:

```text
app.js: 136 bytes
chart-HASH.js: 66 bytes
the unused text in the result: 0 times
```

- <b>Bundling:</b> one file instead of hundreds of requests.
- <b>Tree shaking:</b> <code>unused</code> is gone.
- <b>Minifying:</b> short names, no blanks.
- <b>Code splitting:</b> the chart is in its own file, and is only loaded on a click.
- <b>Hash in the name:</b> if the content changes, the name changes. So browsers may keep the file for ever: [HTTP](/wiki/computer-science/http).
- <b>Source map:</b> shows you your original code in the developer tools.

Today: <b>Vite</b> for most projects. Next.js brings its own (Turbopack). Webpack is still found in many existing ones.

---

## Monorepo or many repositories?

![A change in one package: what has to be built again?](cs-monorepo-graph.svg)

| | <b>Monorepo</b> | <b>Many</b> (polyrepo) |
| --- | --- | --- |
| Change to a shared part | <b>One commit</b>, everything fits together | Publish a version, then update everywhere |
| Overview | All in one place | Everyone has theirs |
| Rights | Everybody sees everything | Per repository |
| Build time | Grows, needs tools | Small |
| Good for | Teams that share a lot | Independent teams |

Google keeps almost all its code in a single one, with specially built tools. For you <b>npm workspaces</b> (or pnpm) are enough: several <code>package.json</code> in one repository that may refer to each other.

Monorepo does <b>not</b> mean monolith. One repository can contain twenty services that are delivered separately: [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture).

---

## Turborepo: only build what is new

Two packages, <code>web</code> uses <code>ui</code>:


```bash
echo '{ "name": "ui",  "version": "1.0.0", "scripts": { "build": "mkdir -p dist && cp index.js dist/" } }' > packages/ui/package.json
echo '{ "name": "web", "version": "1.0.0", "dependencies": { "ui": "*" },
        "scripts": { "build": "mkdir -p dist && cat ../../packages/ui/dist/index.js index.js > dist/app.js" } }' > apps/web/package.json
echo '{ "tasks": { "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] } } }' > turbo.json
echo 'export const x = 1' > packages/ui/index.js; echo 'console.log(1)' > apps/web/index.js

go "first time"                                     # go = npx turbo run build, shortened output
go "nothing changed"
echo 'console.log(2)' > apps/web/index.js;     go "web changed"
echo 'export const x = 2' > packages/ui/index.js; go "ui changed, and web uses ui"
```

Output:

```text
--- first time
ui:build: cache miss
web:build: cache miss
--- nothing changed
ui:build: cache hit
web:build: cache hit
--- web changed
ui:build: cache hit
web:build: cache miss
--- ui changed, and web uses ui
ui:build: cache miss
web:build: cache miss
```

- <b><code>^build</code></b>: first build everything I depend on.
- Turborepo works out a <b>checksum</b> from all the inputs. If it knows it already, it just fetches the old result from the store.
- The store can be shared (<b>remote cache</b>). Then your colleague's laptop does not build what yours has already built.
- <code>outputs</code> must be right. If you forget a folder, it is missing after a cache hit, and you search for a long time.

In older instructions the word <code>tasks</code> is still <code>pipeline</code>. Since version 2 Turborepo refuses that and says so. Alternatives: Nx, Bazel (very large, many languages).

---

## Common mistakes

- <b>Not checking in the lock file.</b> "It works on my computer."
- <b>A linter with 500 warnings.</b> Nobody reads them. Either an error, or switched off.
- <b>Introducing strict rules in an old project in one go.</b> Only for changed files first.
- <b>Checking only in the pipeline.</b> Also in the editor and before the commit.
- <b>Monorepo without a cache.</b> Then everything is built every time.

---

## Deep dive (interview Q&A)

<toggle>
What is the difference between a linter and a formatter?

A linter looks for likely mistakes and bad patterns. A formatter only changes the appearance.
</toggle>

<toggle>
What is a lock file for?

It records the exact versions and checksums of all packages, so that every installation gives the same result.
</toggle>

<toggle>
What is tree shaking?

The bundler leaves out exports that are used nowhere. It works with ES modules, because their imports are fixed.
</toggle>

<toggle>
What are the advantages and disadvantages of a monorepo?

Changes across projects in one commit and shared tools, but larger builds, more difficult rights and a need for caching.
</toggle>

<toggle>
How does Turborepo save time?

It builds a graph of the tasks, runs independent ones in parallel and skips everything whose inputs have not changed.
</toggle>

---

## Interview cheatsheet

- Lint = mistakes. Format = look. Types = labels.
- npm ci on servers.
- ^ minor, ~ patch.
- Bundle, shake, split, hash.
- Same checksum = fetch from the store.

## Where this leads

- [CI/CD Pipelines](/wiki/computer-science/ci-cd-pipelines): running all of this automatically
- [Git and GitHub](/wiki/computer-science/git-and-github): hooks before the commit
- [How a Browser Draws a Page: HTML, CSS and the DOM](/wiki/computer-science/how-a-browser-draws-a-page-html-css-and-the-dom): why small files matter
- [Micro-services and Monolithic Architecture](/wiki/system-design/micro-services-and-monolithic-architecture): services are something other than repositories

Sources: own runs with ESLint 10.17, Prettier 3.10, esbuild 0.28 and Turborepo 2.11 on Node.js 22. Vite, Nx and Bazel were not tried out.
