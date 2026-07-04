import { readFileSync } from 'node:fs';

const base = process.env.VEXI_XLSX_DIR ?? `${process.env.TEMP}/vexi-proto-xlsx/unzipped`;
const ssXml = readFileSync(`${base}/xl/sharedStrings.xml`, 'utf8');
const strings = [...ssXml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
  m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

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
      cells.push({ ref, val });
    }
    if (cells.length) rows.push(cells);
  }
  return rows;
}

for (const sheet of ['sheet2.xml', 'sheet105.xml', 'sheet26.xml']) {
  console.log(`\n=== ${sheet} ===`);
  const rows = sheetRows(`${base}/xl/worksheets/${sheet}`);
  for (const row of rows.slice(0, 40)) {
    console.log(row.map((c) => c.val).join(' | '));
  }
}
