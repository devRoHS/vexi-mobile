import { readFileSync } from 'node:fs';

const base = `${process.env.TEMP}/vexi-proto-xlsx/unzipped`;
const ss = [...readFileSync(`${base}/xl/sharedStrings.xml`, 'utf8').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(
  (m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

function sheetRows(sheetPath, max = 80, start = 0) {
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
  return rows.slice(start, start + max);
}

console.log('=== EMS 0030 request/response header rows ===');
for (const row of sheetRows(`${base}/xl/worksheets/sheet26.xml`, 120)) {
  const line = row.join(' | ');
  if (/요청|응답|Command|Bypass|Length|Header|0x00|0x80|상태요구|예시|Hex/i.test(line)) {
    console.log(line);
  }
}

console.log('\n=== sheet37 EMS job command ===');
for (const row of sheetRows(`${base}/xl/worksheets/sheet37.xml`, 40)) {
  console.log(row.join(' | '));
}
