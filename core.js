function splitFiles(text) {
  var files = [], cur = { name: 'pasted code', lines: [] };
  String(text || '').split(/\r?\n/).forEach(function (l) { var m = /^\s*(?:#|\/\/)\s*FILE:\s*(.+)$/.exec(l); if (m) { if (cur.lines.join('').trim()) files.push(cur); cur = { name: m[1].trim(), lines: [] }; } else cur.lines.push(l); });
  if (cur.lines.join('').trim()) files.push(cur); return files;
}
var LINE_RULES = [
  { id: 'debug', sev: 'high', title: 'DEBUG is on', re: /^\s*DEBUG\s*=\s*True\b/, fix: 'Read it from the environment and default to False in production.' },
  { id: 'secret', sev: 'high', title: 'Hard-coded SECRET_KEY', re: /^\s*SECRET_KEY\s*=\s*['"][^'"]+['"]/, fix: 'Load it from an environment variable or a secrets manager.' },
  { id: 'hosts', sev: 'medium', title: 'ALLOWED_HOSTS allows everything', re: /ALLOWED_HOSTS\s*=\s*\[\s*['"]\*['"]\s*\]/, fix: 'List the real domain names.' },
  { id: 'fk', sev: 'high', title: 'ForeignKey without on_delete', re: /ForeignKey\((?![^)]*on_delete)[^)]*\)/, fix: 'Add on_delete=models.CASCADE (or PROTECT, SET_NULL) explicitly.' },
  { id: 'csrf', sev: 'medium', title: 'csrf_exempt', re: /@csrf_exempt/, fix: 'Keep CSRF protection unless this endpoint is a verified webhook with its own signature check.' },
  { id: 'sql', sev: 'high', title: 'SQL built from a string', re: /(?:execute|raw)\(\s*(?:f["']|["'][^"']*["']\s*(?:%|\+|\.format))/, fix: 'Use parameters: cursor.execute(sql, [value]).' },
  { id: 'except', sev: 'medium', title: 'Bare except', re: /^\s*except\s*:/, fix: 'Catch a specific exception and log it.' },
  { id: 'print', sev: 'low', title: 'print() left in code', re: /^\s*print\(/, fix: 'Use the logging module.' },
  { id: 'qs-loop', sev: 'medium', title: 'Loop over a queryset without select_related or prefetch_related', re: /^\s*for\s+\w+\s+in\s+[\w.]+\.objects\.(?:all|filter)\([^)]*\)\s*:/, skip: /select_related|prefetch_related|\.only\(|\.values/, fix: 'Add select_related for foreign keys or prefetch_related for reverse and many-to-many relations.' }
];
function indent(l) { return l.match(/^\s*/)[0].length; }
function scan(text) {
  var files = splitFiles(text), out = [];
  files.forEach(function (f) {
    var stack = [];
    f.lines.forEach(function (l, i) {
      if (!l.trim() || /^\s*#/.test(l)) return;
      var ind = indent(l);
      while (stack.length && ind <= stack[stack.length - 1]) stack.pop();
      LINE_RULES.forEach(function (r) { if (r.re.test(l) && !(r.skip && r.skip.test(l))) out.push({ id: r.id, sev: r.sev, title: r.title, file: f.name, line: i + 1, fix: r.fix }); });
      if (stack.length && /\.objects\./.test(l)) out.push({ id: 'query-loop', sev: 'medium', title: 'Database query inside a loop', file: f.name, line: i + 1, fix: 'Fetch once before the loop, or use select_related, prefetch_related or an in_bulk lookup.' });
      if (/^\s*for\s/.test(l)) stack.push(ind);
    });
  });
  var order = { high: 0, medium: 1, low: 2 }; out.sort(function (a, b) { return order[a.sev] - order[b.sev]; });
  return { files: files.length, findings: out };
}
function run(inputs) {
  var r = scan(inputs[0]); if (!r.files) return { error: 'Paste at least one file. Separate several with a line like # FILE: app/views.py' };
  var c = { high: 0, medium: 0, low: 0 }; r.findings.forEach(function (f) { c[f.sev]++; });
  return { stats: [['files', r.files], ['high', c.high], ['medium', c.medium], ['low', c.low]], items: r.findings.length ? r.findings.map(function (f) { return { sev: f.sev, title: f.title + ' (' + f.file + ':' + f.line + ')', text: f.fix }; }) : [{ sev: 'ok', title: 'No common Django mistakes found', text: 'Still run the tests and read the diff.' }] };
}
var SAMPLE_INPUTS = ['# FILE: settings.py\nDEBUG = True\nSECRET_KEY = \'django-insecure-abc123xyz\'\nALLOWED_HOSTS = [\'*\']\n# FILE: models.py\nclass Order(models.Model):\n    user = models.ForeignKey(User)\n    total = models.DecimalField(max_digits=8, decimal_places=2)\n# FILE: views.py\n@csrf_exempt\ndef orders(request):\n    out = []\n    for o in Order.objects.all():\n        out.append(o.user.name)\n    cursor.execute(f"select * from app_order where id = {request.GET[\'id\']}")\n    try:\n        x = 1\n    except:\n        pass\n    print(out)'];
