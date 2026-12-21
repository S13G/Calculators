# Product

register: brand (home page), product (calculator pages)

## Purpose
StewardWell Capital is a Canadian financial-literacy and wealth-coaching firm. The site explains the service and
offers two free calculators that turn a visitor's own numbers into a clear picture, then invite them to talk to
an expert.

## Users
Adults in Canada who are starting to budget, save or invest, often on a phone, often with no finance background.
They arrive curious or anxious about money and need plain language and quick, trustworthy answers.

## Surfaces
- `steward_well/index.html`: marketing home page (Webflow export).
- `steward_well/budget-calculator.html`: Budget and Cashflow Calculator (Canadian tax by province).
- `steward_well/networth-and-investment.html`: Net Worth and Investment Calculator.
- Both calculators collect an email (Mailchimp) before the PDF report downloads.

## Tone
Calm, encouraging, plain-spoken. A coach, not a bank. No jargon without a tooltip.

## Principles
- The numbers must be right; formulas change only on the owner's instruction.
- Everything works on a phone first.
- Calculations run in the visitor's browser and the amounts typed are never sent anywhere. Mailchimp receives the email
  typed before a PDF download (plus a Healthy/Cautious/Critical label on the budget page) and the home page newsletter form.

## Deployment
The `steward_well/` folder is zipped and extracted on cPanel (Apache). Only that folder ships.
