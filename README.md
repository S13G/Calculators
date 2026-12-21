# StewardWell Capital website and calculators

A plain HTML, CSS and JavaScript site. There is no build step and no server code: every calculation runs in the
visitor's browser.

What leaves the browser, all of it to Mailchimp:
- Before a PDF report downloads, the email address the visitor types. The budget page also sends a
  "Healthy", "Cautious" or "Critical" label worked out from their expenses.
- The newsletter form on the home page sends the name and email typed into it.

The amounts a visitor types into the calculators are never sent anywhere.

## What is where

```
steward_well/                     the website. Only this folder is deployed.
  index.html                      home page
  budget-calculator.html          Budget and Cashflow Calculator
  networth-and-investment.html    Net Worth and Investment Calculator
  style-guide.html, 401.html, 404.html   left over from the Webflow export

  data/province.js                tax rates and brackets (federal, each province, CPP, EI). Update yearly.

  css/
    normalize.css, webflow.css, stewardwellcapital.webflow.css   site-wide styles from Webflow
    style.css                     styles shared by the two calculator pages
    home.css                      home page only
    budget-calculator.css         budget page only
    networth-and-investment.css   net worth page only
    calculators.css               small fixes shared by both calculators. Loads last.

  js/
    shared/                       used by more than one page
      tailwind-config.js          Tailwind theme settings
      number-input-guard.js       blocks letters and negative amounts in number fields
      menu-scroll-lock.js         phone menu: stop the page scrolling behind it
      calculators-menu.js         the Calculators menu in the top bar
    home/                         home page only (slider, menu, smooth scroll, contact form, footer year)
    budget/                       the budget calculator: 12 files loaded in order (see below), plus menu-links.js
    networth/
      formulas.js                 the compound growth maths. Touches nothing on the page
      networth-calculator.js      assets, liabilities, dropdowns, tabs
      investment-calculator.js    reads the inputs, runs the maths, draws the charts
      pdf-report.js               email capture and PDF report
    end-amount-calculator.js             not loaded by any page yet. Kept for planned calculators.
    additional-contribution-calculator.js   same
    webflow.js                    Webflow's own script. Do not edit.

tools/                            checks to run after a change. Not deployed.
PRODUCT.md, DESIGN.md             what the site is for, and its colours, type and spacing
```

### The budget calculator files

`budget-calculator.html` loads these in this order, and that page is the one place the order is written down.
They are ordinary scripts that share one global scope, so a function in one file can be called from any other,
but the order must stay the same.

| File | Job |
|---|---|
| `state.js` | The calculator's current values, money and percentage formatting, a few small helpers |
| `formulas.js` | All the maths: tax, CPP, EI, budget split, future value. Touches nothing on the page |
| `elements.js` | Looks up the page elements the other files use |
| `income-and-deductions.js` | Province list, deduction rows, input checks, deductions bar |
| `ui-updates.js` | Reads the inputs, runs the maths, redraws the page |
| `events.js` | Connects inputs, buttons and dropdowns to their actions |
| `sections.js` | Opening and closing sections |
| `projection-charts.js` | Savings and investment projection charts |
| `results-panel.js` | Custom amount fields, progress bars, expense summary, result tabs |
| `startup-and-email.js` | Starts the calculator when the page is ready, print button, email capture, Mailchimp |
| `pdf-report.js` | Builds the PDF report |
| `deductions-visibility.js` | Show or hide the deductions breakdown |

`menu-links.js` in the same folder belongs to the page's top bar, not the calculator.

## Rules for changing this code (people and AI)

1. **Do not change a formula or a tax rate by accident.** The maths lives in three files only:
   `js/budget/formulas.js`, `js/networth/formulas.js` and `data/province.js`. Change them only when the
   numbers are meant to change, and say so.
2. **Run both checks after every change** (see below). If a check fails and you did not mean to change that
   behaviour, the change is wrong.
3. **No build tools.** The site must keep working when the folder is simply copied to a web host.
4. **One job per file.** New page-only code goes in that page's folder; code used by two pages goes in
   `js/shared/`. Do not put new `<style>` or `<script>` blocks inside the HTML.
5. **Paths inside a CSS file start from the `css/` folder**, so images are `../images/...`.
6. **Outside libraries are pinned.** Each `<script>` from a CDN has an exact version and an `integrity` value.
   To upgrade one, change the version and the `integrity` value together, or the browser will refuse to load it.
   Tailwind is the exception: its CDN cannot be integrity-checked, so it is loaded without one.
7. **Never put a password or key in this repo.**

## Checks

Both need Node 22 or newer. The page check also needs an internet connection (the pages load libraries from
CDNs) and Chrome, Brave, Edge or Chromium.

```
node tools/test-formulas.mjs     1,287 fixed cases through the budget and investment maths. Fails if any
                                 number changes.
node tools/verify-pages.mjs      Opens the pages in a hidden browser, types fixed inputs, downloads the PDFs,
                                 and compares the results with the saved ones. Takes about 2 minutes.
```

What the page check compares: every piece of text with a number in it, every field value, chart data, the words
inside each PDF, which controls are visible, which stylesheets loaded, and any failed request or script error.
What it does not compare: how the page looks (colours, spacing, layout) and wording without numbers. After a
change to styles or layout, look at the page yourself on a phone and a desktop.

The page check never adds anyone to the mailing list: the calculators' Mailchimp request is faked, and every
request to Mailchimp is also blocked and only recorded.

When a change is meant to alter results (new tax year, new wording, a new field), check the new output by hand,
then save it as the new expected result:

```
node tools/test-formulas.mjs --update
node tools/verify-pages.mjs --update
```

## Deploying (cPanel)

1. Run both checks.
2. Zip the **contents of `steward_well/`** only. Do not include `.git`, `tools/` or anything else from the repo.
   This command makes a clean zip of exactly what is committed, without the hidden files Finder adds:
   `git archive --format=zip -o site.zip HEAD:steward_well`
3. In cPanel File Manager, upload the zip to the site folder and extract it.
4. Extracting never deletes old files. After a deploy that renames or removes files, delete the old ones by hand.

Old files to delete from the server (they were removed or renamed in December 2026).

Delete these straight away:

```
process-form.php
PHPMailer-master.zip
PHPMailer/                              (the whole folder, if it exists)
.DS_Store                               (any, in any folder)
```

Delete these a few days after the deploy. A visitor whose browser still holds the old page will ask for them
until then:

```
js/budget-calculator-script.js
js/networth-calculator.js
js/networth-and-investment-calculator.js
js/pdf-export-nw.js
```

`process-form.php` contained the mailbox password in plain text. Change that password; it is still in the git
history.

## Known limits

- The top bar and footer are copied into every page. Changing them means editing each page.
- Tailwind is loaded from its CDN, unpinned and without an integrity check, and builds its styles in the
  visitor's browser on every page load. Hosting the file in this repo would remove the outside dependency, but
  test it carefully first: the results tab bar on the budget page (`#deductions-nav`) carries both `py-1` and
  `py-2`, and which one wins depends on Tailwind's load timing.
- The home page newsletter form was repaired in December 2026 (its Mailchimp address was two addresses glued
  together, and the names were sent under labels Mailchimp ignores). The page check proves the request is now
  well formed, but only a real sign-up proves Mailchimp accepts it. Test it once with your own email after
  deploying.
- The PDF reports are drawn with jsPDF 2.5.1. Newer versions exist. Upgrading means changing the version and
  the `integrity` value, then comparing the PDFs before and after.
- `saveElementAsPdf` in `js/budget/pdf-report.js` and `handlePrint` in `js/budget/startup-and-email.js` are
  never called. `saveElementAsPdf` needs the html2canvas library, which the pages no longer load.
- The top-bar scripts for the home page and the calculator pages have the same names but behave differently
  (`js/home/menu-links.js` and `js/home/menu-scroll-lock.js` against `js/budget/menu-links.js` and
  `js/shared/menu-scroll-lock.js`). Merging them would change behaviour.
- The budget and net worth stylesheets repeat many of the same rules.
- Some buttons still use `onclick="..."` in the HTML, and some elements carry `style="..."`.
