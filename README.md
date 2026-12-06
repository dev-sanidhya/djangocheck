# djangocheck

DjangoCheck - catch common Django mistakes before review

Paste Django files. DjangoCheck flags DEBUG on, hard-coded secrets, open hosts, foreign keys without on_delete, queries inside loops, raw SQL built from strings, bare excepts and csrf_exempt, with line numbers.

Most Django review comments are the same dozen mistakes. Paste your files (separate them with a line like # FILE: app/views.py) and DjangoCheck scans for the ones that cause outages and breaches: DEBUG = True, a hard-coded SECRET_KEY, ALLOWED_HOSTS set to everything, ForeignKey without on_delete, database queries inside loops, raw SQL assembled with f-strings or string formatting, bare except blocks, csrf_exempt and leftover prints. Each finding has the file, line and the fix. Runs in your browser.

## Run it

Open `index.html` in a browser. No build step, no server, no dependencies.

## Test it

```
node test.js
```
