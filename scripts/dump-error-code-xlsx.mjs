import { readFileSync } from 'node:fs';

const base = process.env.VEXI_ERROR_XLSX_DIR ?? `${process.env.TEMP}/vexi-error-xlsx/unzipped`;
const ssXml = readFileSync(`${base}/xl/sharedStrings.xml`, 'utf8');
const strings = [...ssXml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
  m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

function colIndex(ref) {
  const letters = ref.replace(/[0-9]/g, '');
  let n = 0;
  for (const ch of letters) {
    n = n * 26 + (ch.charCodeAt(0) - 64);
  }
  return n - 1;
}

function sheetRows(sheetPath) {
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
      if (attrs.includes('t="s"')) val = strings[Number(val)] ?? val;
      cells.push({ col: colIndex(ref), val: String(val).trim() });
    }
    if (cells.length) {
      cells.sort((a, b) => a.col - b.col);
      rows.push(cells.map((c) => c.val));
    }
  }
  return rows;
}

const workbook = readFileSync(`${base}/xl/workbook.xml`, 'utf8');
const sheetNames = [...workbook.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)];
const rels = readFileSync(`${base}/xl/_rels/workbook.xml.rels`, 'utf8');
const relMap = Object.fromEntries(
  [...rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((m) => [m[1], m[2].replace('worksheets/', '')]),
);

for (const [, name, rid] of sheetNames) {
  const file = relMap[rid];
  console.log(`\n=== ${name} (${file}) ===`);
  const rows = sheetRows(`${base}/xl/worksheets/${file}`);
  for (const row of rows.slice(0, 15)) {
    console.log(row.join(' | '));
  }
  console.log(`... total ${rows.length} rows`);
}
