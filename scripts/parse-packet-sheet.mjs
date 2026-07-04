import { readFileSync } from 'node:fs';

const base = `${process.env.TEMP}/vexi-proto-xlsx/unzipped`;
const ss = [...readFileSync(`${base}/xl/sharedStrings.xml`, 'utf8').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(
  (m) => m[1],
);

function cellVal(cellXml) {
  const t = cellXml.match(/ t="([^"]+)"/)?.[1];
  const v = cellXml.match(/<v>([\s\S]*?)<\/v>/)?.[1];
  if (!v) return '';
  return t === 's' ? ss[Number(v)] : v;
}

const xml = readFileSync(`${base}/xl/worksheets/sheet2.xml`, 'utf8');
const rows = [...xml.matchAll(/<row r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)];

for (const [, rnum, body] of rows.slice(0, 8)) {
  const cells = [...body.matchAll(/<c r="([A-Z]+)\d+"[^>]*(?:\/>|[\s\S]*?<\/c>)/g)].map((m) => {
    const col = m[1];
    const chunk = m[0];
    return `${col}:${cellVal(chunk)}`;
  });
  console.log(`R${rnum}`, cells.join(' | '));
}
