---
title: "SCSS"
slug: "scss"
section: "Backend & Frontend"
group: "Browser & JavaScript"
order: 5006
icon: "🎨"
cover: "https://images.unsplash.com/photo-1619983081593-e2ba5b543168"
coverPosition: "50%"
---

<callout icon="🎀" color="pink_bg">
<b>SCSS is CSS with variables, building blocks and loops. A translator turns it into ordinary CSS before the browser sees it.</b>

- <b>Variables, nesting, mixins, modules, loops.</b> Every valid CSS is also valid SCSS
- A lot of it can now be done by <b>CSS itself</b>: variables, nesting, calculating
- Old tutorials: <code>@import</code>, <code>lighten()</code> and <code>/</code> no longer work as they used to. The new way is on this page
</callout>


<table-of-contents />

---

## In plain words

You write party invitations by hand. One hundred of them, and on each: "Saturday, 7 pm, Rose Street 5". Then the time changes.

A smart person has a <b>template</b>: "{time}, {address}". Change it once, print all of them again. Your guests still receive ordinary paper. They do not even notice that there was a template.

That is SCSS:

- The template is <code>style.scss</code>.
- The printer is the program <b>Sass</b>.
- The paper is <code>style.css</code>. The browser only knows this one.

Where the comparison stops: printed invitations can no longer change. That is precisely the weakness of SCSS variables: in the browser they no longer exist. <b>CSS variables</b> live on there, and can be switched for example for dark mode.

![SCSS variables end with the translation, CSS variables live on in the browser](cs-scss-path.svg)

---

## Sass or SCSS?

Two spellings of the same language. <b>SCSS</b> looks like CSS, with braces. That is what nearly everybody uses. The older one (<code>.sass</code>) works with indentation.

```bash
npm install --save-dev sass
npx sass style.scss style.css               # translate once
npx sass --watch src:dist                   # at every change
```

In most projects you need neither of these commands: Vite, Next.js and others do it by themselves as soon as <code>sass</code> is installed.

---

## The building blocks

### Variables and nesting

```scss
$brand: #0f766e;
$gap: 8px;

.card {
  padding: $gap * 2;
  color: $brand;

  &:hover { opacity: .9; }              // & = the parent
  &__title { font-weight: bold; }       // becomes .card__title
  .icon { width: $gap * 3; }

  @media (max-width: 600px) { padding: $gap; }
}
```

Output:

```text
.card {
  padding: 16px;
  color: #0f766e;
}
.card:hover {
  opacity: 0.9;
}
.card__title {
  font-weight: bold;
}
.card .icon {
  width: 24px;
}
@media (max-width: 600px) {
  .card {
    padding: 8px;
  }
}
```

Rule of thumb: <b>at most three levels deep</b>. Otherwise you get monsters like <code>.page .main .list li a span</code>, which nobody can override any more: [How a Browser Draws a Page: HTML, CSS and the DOM](/wiki/computer-science/how-a-browser-draws-a-page-html-css-and-the-dom).

### Mixins: blocks with parameters

```scss
@mixin button($colour, $size: 1rem) {
  padding: $size * .5 $size;
  border-radius: 6px;
  background: $colour;
  &:focus-visible { outline: 3px solid $colour; outline-offset: 2px; }
  @content;                                         // whatever is written in the braces
}
@mixin from($width) { @media (min-width: $width) { @content; } }

.save   { @include button(teal); }
.delete { @include button(crimson, 2rem) { @include from(800px) { margin-left: auto; } } }
```

Output:

```text
.save {
  padding: 0.5rem 1rem;
  border-radius: 6px;
  background: teal;
}
.save:focus-visible {
  outline: 3px solid teal;
  outline-offset: 2px;
}

.delete {
  padding: 1rem 2rem;
  border-radius: 6px;
  background: crimson;
}
.delete:focus-visible {
  outline: 3px solid crimson;
  outline-offset: 2px;
}
@media (min-width: 800px) {
  .delete {
    margin-left: auto;
  }
}
```

### Placeholders and extend

```scss
%message { padding: 10px; border: 1px solid; }      // does not appear itself

.success { @extend %message; border-color: green; }
.error   { @extend %message; border-color: red; }
```

Output:

```text
.error, .success {
  padding: 10px;
  border: 1px solid;
}

.success {
  border-color: green;
}

.error {
  border-color: red;
}
```

A mixin <b>copies</b> the lines, <code>@extend</code> <b>combines</b> the selectors. That sounds more economical, but often leads to surprises with large projects. If in doubt, mixin.

### Loops, conditions, maps, functions

```scss
@use "sass:map"; @use "sass:math"; @use "sass:color";

$colours: (ok: #16a34a, warn: #d97706, bad: #dc2626);

@function columns($n, $of: 12) { @return math.percentage(math.div($n, $of)); }

@each $name, $c in $colours {
  .badge-#{$name} { color: $c; background: color.adjust($c, $lightness: 45%, $space: hsl); }
}
@for $i from 1 through 3 { .col-#{$i * 4} { width: columns($i * 4); } }

@mixin theme($dark) { @if $dark { background: #111; color: #eee; } @else { background: #fff; color: #111; } }
.night { @include theme(true); }
.first { color: map.get($colours, ok); }
```

Output:

```text
.badge-ok {
  color: #16a34a;
  background: rgb(67.0026497085%, 95.5463698993%, 77.5294117647%);
}

.badge-warn {
  color: #d97706;
  background: rgb(99.3932999209%, 89.483865295%, 78.0576804713%);
}

.badge-bad {
  color: #dc2626;
  background: rgb(98.7745098039%, 92.4019607843%, 92.4019607843%);
}

.col-4 {
  width: 33.3333333333%;
}

.col-8 {
  width: 66.6666666667%;
}

.col-12 {
  width: 100%;
}

.night {
  background: #111;
  color: #eee;
}

.first {
  color: #16a34a;
}
```

<code>#{ }</code> is called <b>interpolation</b>: insert a value into a name.

---

## Several files: @use instead of @import


```bash
printf '$brand: teal !default;\n$-secret: 1;\n@mixin round($r: 6px) { border-radius: $r; }\n' > _theme.scss
printf '@use "theme" with ($brand: navy);\n.a { color: theme.$brand; @include theme.round; }\n' > new.scss
echo "--- new:"; npx sass --no-source-map new.scss
printf '@import "theme";\n.a { color: $brand; }\n' > old.scss
echo "--- old:"; npx sass --no-source-map old.scss 2>&1 | grep -m1 -i deprecat
printf '$red: #ff0000;\n.b { color: lighten($red, 10%%); width: 100%% / 3; }\n' > post.scss
echo "--- from an old tutorial:"; npx sass --no-source-map post.scss 2>/dev/null
```

Output:

```text
--- new:
.a {
  color: navy;
  border-radius: 6px;
}
--- old:
DEPRECATION WARNING [import]: Sass @import rules are deprecated and will be removed in Dart Sass 3.0.0.
--- from an old tutorial:
.b {
  color: lighten(#ff0000, 10%);
  width: 100% / 3;
}
```

Look closely at the last output. Sass reports <b>no error</b>, but the CSS is broken: the browser knows neither <code>lighten()</code> nor <code>100% / 3</code>, and ignores both lines.

| Old | New | Why |
| --- | --- | --- |
| <code>@import "x"</code> | <b><code>@use "x"</code></b> | Everything ended up in one pot, names overwrote each other. Will disappear with version 3 |
| <code>lighten($c, 10%)</code> | <code>color.adjust($c, $lightness: 10%)</code> | Clear names |
| <code>$a / $b</code> | <code>math.div($a, $b)</code> | <code>/</code> has a meaning of its own in CSS |
| <code>map-get($m, k)</code> | <code>map.get($m, k)</code> | |

- <code>_theme.scss</code> with an underscore is a <b>partial</b>: only for including, does not become a CSS file itself.
- <code>@forward</code> passes things on, so that <code>_index.scss</code> can be a front door for a whole folder.
- Names beginning with <code>-</code> stay private.

---

## Do I still need this today?

CSS has caught up. All modern browsers can do this on their own:

```css
:root { --brand: teal; }
[data-theme="dark"] { --brand: aquamarine; }        /* switch in the browser, without translating */

.card {
  color: var(--brand);
  padding: calc(2 * 8px);
  &:hover { background: color-mix(in oklab, var(--brand) 15%, white); }
}
```

| | SCSS | CSS itself |
| --- | --- | --- |
| Variables | Fixed when translating | <b>Live</b>, can be inherited and switched |
| Nesting | Yes | Yes (without <code>&__title</code>) |
| Mixing colours | Yes | <code>color-mix()</code> |
| Loops, functions, maps | <b>Yes</b> | Hardly |
| Mixins | <b>Yes</b> | Not yet everywhere |
| Several files, one result | <b>Yes</b> | Needs a build tool |

And the third way: <b>Tailwind</b> and other tools with ready-made small classes directly in the HTML.

- <b>New, small project:</b> plain CSS is usually enough.
- <b>Large design system, many variants:</b> SCSS is still useful. A good mixture: SCSS for building, CSS variables for everything that changes in the browser.
- <b>Existing SCSS project:</b> stay with it, but replace <code>@import</code>. There is a tool for it: <code>npx sass-migrator module</code>.

---

## Automating it: from Gulp to Vite

A <b>task runner</b> such as Gulp strings steps together: take the files, translate, throw out unused things, write. That looks like this:

```js
import gulp from "gulp"; import * as sassLib from "sass"; import gulpSass from "gulp-sass"; import purgecss from "gulp-purgecss";
const sass = gulpSass(sassLib);
export const styles = () => gulp.src("sass/*.scss")
  .pipe(sass().on("error", sass.logError))                 // translate
  .pipe(purgecss({ content: ["*.html"] }))                 // remove classes that appear nowhere
  .pipe(gulp.dest("public"));
export default () => gulp.watch(["sass/*.scss", "*.html"], { ignoreInitial: false }, styles);
```

(Not run here.) Gulp is mostly found in older projects. Today <b>Vite</b> does the same without a script of your own. Careful with removing unused classes: names that are only put together in the program (<code>"badge-" + kind</code>) are not found, and suddenly the style is missing.

---

## Common mistakes

- <b>Nesting as deep as the HTML.</b>
- <b>Copying old examples</b> without looking at the resulting CSS.
- <b>Expecting SCSS variables in the browser.</b> <code>$brand</code> no longer exists there.
- <b>Editing the generated <code>.css</code> file.</b> It is overwritten at the next run.
- <b>Writing vendor prefixes (<code>-webkit-</code>) by hand.</b> Autoprefixer does this, and for <code>border-radius</code> you have not needed them for many years.

---

## Deep dive (interview Q&A)

<toggle>
What is a CSS preprocessor?

A program that translates an extended language into ordinary CSS before delivery.
</toggle>

<toggle>
What is the difference between a mixin and @extend?

A mixin inserts its lines at each place and can take parameters. extend adds the selector to an existing rule.
</toggle>

<toggle>
Why is @use better than @import?

It loads each file only once, keeps names in their own namespace and allows private members. import is deprecated.
</toggle>

<toggle>
What is the difference between SCSS and CSS variables?

SCSS variables are replaced when translating. CSS variables exist in the browser, are inherited and can be changed at run time.
</toggle>

<toggle>
What does the & mean?

The selector of the surrounding rule. &:hover inside .card gives .card:hover.
</toggle>

---

## Interview cheatsheet

- Template → Sass → CSS.
- $ fixed, -- live.
- Mixin copies, extend combines.
- @use, math.div, color.adjust, map.get.
- Three levels at most.

## Where this leads

- [How a Browser Draws a Page: HTML, CSS and the DOM](/wiki/computer-science/how-a-browser-draws-a-page-html-css-and-the-dom): what the browser does with the CSS
- [Linters, Monorepos and Turborepo](/wiki/computer-science/linters-monorepos-and-turborepo): the other helpers in the project
- [React Basics](/wiki/computer-science/react-basics): styles per component

Sources: [Sass on @import](https://sass-lang.com/d/import). Own runs with Sass 2.3. The Gulp script and the CSS example were not run in a browser.
