import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = join(process.env.TEMP, 'vexi-proto-xlsx', 'unzipped');
const ss = [...readFileSync(join(base, 'xl/sharedStrings.xml'), 'utf8').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(
  (m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

function sheetRows(sheetPath) {
  const xml = readFileSync(sheetPath, 'utf8');
  const rows = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c r="([^"]+)"([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cellMatch[2];
      const inner = cellMatch[3];
      const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
      if (!vMatch) continue;
      let val = vMatch[1];
      if (attrs.includes('t="s"')) val = ss[Number(val)] ?? val;
      cells.push(val);
    }
    if (cells.length) rows.push(cells);
  }
  return rows;
}

const rows = sheetRows(join(base, 'xl/worksheets/sheet26.xml'));
const out = rows.map((row, i) => `${String(i + 1).padStart(3)} | ${row.join(' | ')}`).join('\n');
writeFileSync('scripts/ems-0030-sheet-dump.txt', out, 'utf8');
console.log(`Wrote ${rows.length} rows to scripts/ems-0030-sheet-dump.txt`);

for (const row of rows) {
  const line = row.join(' | ');
  if (/요청|응답|Offset|오프셋|Byte|바이트|Length|Command|Bypass|Header|Time|CRC|0x0030|예시/i.test(line)) {
    console.log(line);
  }
}
