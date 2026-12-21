# StewardWell Capital website and calculators

A plain HTML, CSS and JavaScript site. There is no build step and no server code: every calculation runs in the
visitor's browser. The only data that leaves the browser is the email address a visitor types before downloading
a PDF report, which goes to Mailchimp.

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
    home/                         home page only (slider, menu, smooth scroll, contact form)
    budget/                       the budget calculator, 12 files loaded in order (see below)
    networth/
      networth-calculator.js      assets, liabilities, dropdowns, tabs
      investment-calculator.js    compound growth maths and chart
      pdf-report.js               email capture and PDF report
    end-amount-calculator.js             not loaded by any page yet. Kept for planned calculators.
    additional-contribution-calculator.js   same
    webflow.js                    Webflow's own script. Do not edit.

tools/                            checks to run after a change. Not deployed.
PRODUCT.md, DESIGN.md             what the site is for, and its colours, type and spacing
```

### The budget calculator files

`budget-calculator.html` loads these in this order. They are ordinary scripts that share one global scope, so a
function in one file can be called from any other, but the order must stay the same.

| File | Job |
|---|---|
| `state.js` | The calculator's current values and a few small helpers |
| `formulas.js` | All the maths: tax, CPP, EI, budget split, future value. Touches nothing on the page |
| `elements.js` | Looks up the page elements the other files use |
| `income-and-deductions.js` | Province list, deduction rows, input checks, money formatting |
| `ui-updates.js` | Reads the inputs, runs the maths, redraws the page |
| `events.js` | Connects inputs, buttons and dropdowns to their actions |
| `sections.js` | Opening and closing sections |
| `projection-charts.js` | Savings and investment projection charts |
| `results-panel.js` | Progress bars, expense summary, result tabs |
| `startup-and-email.js` | Starts the calculator, print button, email capture, Mailchimp |
| `pdf-report.js` | Builds the PDF report |
| `deductions-visibility.js` | Show or hide the deductions breakdown |

`menu-links.js` in the same folder belongs to the page's top bar, not the calculator.

## Rules for changing this code (people and AI)

1. **Do not change a formula or a tax rate by accident.** The maths lives in `js/budget/formulas.js`,
   `data/province.js` and `js/networth/investment-calculator.js`. Change them only when the numbers are meant to
   change, and say so.
2. **Run both checks after every change** (see below). If a check fails and you did not mean to change that
   behaviour, the change is wrong.
3. **No build tools.** The site must keep working when the folder is simply copied to a web host.
4. **One job per file.** New page-only code goes in that page's folder; code used by two pages goes in
   `js/shared/`. Do not put new `<style>` or `<script>` blocks inside the HTML.
5. **Paths inside a CSS file start from the `css/` folder**, so images are `../images/...`.
6. **Outside libraries are pinned.** Each `<script>` from a CDN has an exact version and an `integrity` value.
   To upgrade one, change the version and the `integrity` value together, or the browser will refuse to load it.
7. **Never put a password or key in this repo.**

## Checks

Both need Node 22 or newer. The page check also needs Chrome, Brave, Edge or Chromium.

```
node tools/test-formulas.mjs     423 fixed cases through the budget maths. Fails if any number changes.
node tools/verify-pages.mjs      Opens the pages in a hidden browser, types fixed inputs, downloads the PDFs,
                                 and compares everything shown with the saved results. Takes about 2 minutes.
```

The page check fakes the Mailchimp request, so it never adds anyone to the mailing list.

When a change is meant to alter results (new tax year, new wording, a new field), check the new output by hand,
then save it as the new expected result:

```
node tools/test-formulas.mjs --update
node tools/verify-pages.mjs --update
```

## Deploying (cPanel)

1. Run both checks.
2. Zip the **contents of `steward_well/`** only. Do not include `.git`, `tools/` or anything else from the repo.
3. In cPanel File Manager, upload the zip to the site folder and extract it.
4. Extracting never deletes old files. After a deploy that renames or removes files, delete the old ones by hand.

Old files to delete from the server once (they were removed or renamed in December 2026):

```
process-form.php
PHPMailer-master.zip
PHPMailer/                              (the whole folder, if it exists)
js/budget-calculator-script.js
js/networth-calculator.js
js/networth-and-investment-calculator.js
js/pdf-export-nw.js
.DS_Store                               (any, in any folder)
```

`process-form.php` contained the mailbox password in plain text. Change that password; it is still in the git
history.

## Known limits

- The top bar and footer are copied into every page. Changing them means editing each page.
- Tailwind is loaded from its CDN and builds styles in the browser. It cannot be integrity-locked.
- Some buttons still use `onclick="..."` in the HTML, and some elements carry `style="..."`.
