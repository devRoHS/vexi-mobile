import { readFileSync } from 'node:fs';

const base = `${process.env.TEMP}/vexi-proto-xlsx/unzipped`;
const ss = [...readFileSync(`${base}/xl/sharedStrings.xml`, 'utf8').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(
  (m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

const xml = readFileSync(`${base}/xl/worksheets/sheet3.xml`, 'utf8');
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
  const line = cells.join(' | ');
  if (/0x00.*0x(30|40|80|34)|상태|반송|수동|제어|메모리|Write|write/i.test(line)) {
    console.log(line);
  }
}
