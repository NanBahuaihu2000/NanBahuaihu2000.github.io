import fs from 'fs';
import path from 'path';

const DIR = '/Users/Geoffrey/github/NanBahuaihu2000.github.io/workbuddy/B/cg-approval-20261203-200856';
const engine = fs.readFileSync(path.join(DIR, 'src/engine.js'), 'utf8');

function build(tpl, out) {
  let html = fs.readFileSync(path.join(DIR, 'src', tpl), 'utf8');
  if (!html.includes('<!--ENGINE-->')) throw new Error('missing ENGINE marker in ' + tpl);
  html = html.replace('<!--ENGINE-->', '<script>\n' + engine + '\n</script>');
  fs.writeFileSync(path.join(DIR, out), html);
  console.log('wrote ' + out + ' (' + html.length + ' bytes)');
}

const jobs = [
  ['dir-1.tpl.html', 'design-demos/dir-1.html'],
  ['dir-2.tpl.html', 'design-demos/dir-2.html'],
  ['dir-3.tpl.html', 'design-demos/dir-3.html'],
  ['final.tpl.html', 'index.html']
];
for (const [t, o] of jobs) {
  if (fs.existsSync(path.join(DIR, 'src', t))) build(t, o);
}
