import { readFileSync } from 'node:fs';

const base = `${process.env.TEMP}/vexi-proto-xlsx/unzipped`;
const ss = [...readFileSync(`${base}/xl/sharedStrings.xml`, 'utf8').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(
  (m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

function sheetRows(sheetPath, max = 50) {
  const xml = readFileSync(sheetPath, 'utf8');
  const rows = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c r="([^"]+)"([^>]*)>([\s\S]*?)<\/c>/g)) {
      const ref = cellMatch[1];
      const attrs = cellMatch[2];
      const inner = cellMatch[3];
      const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
      if (!vMatch) continue;
      let val = vMatch[1];
      if (attrs.includes('t="s"')) val = ss[Number(val)] ?? val;
      cells.push({ ref, val });
    }
    if (cells.length) rows.push(cells);
  }
  return rows.slice(0, max);
}

for (const [name, file] of [
  ['Command Table', 'sheet3.xml'],
  ['EMS 0030', 'sheet26.xml'],
  ['Packet', 'sheet2.xml'],
]) {
  console.log(`\n=== ${name} ===`);
  for (const row of sheetRows(`${base}/xl/worksheets/${file}`, 25)) {
    console.log(row.map((c) => c.val).join(' | '));
  }
}
