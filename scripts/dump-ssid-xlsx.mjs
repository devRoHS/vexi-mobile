import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const src = process.argv[2] ?? 'C:/Users/SAMSUNG/Desktop/설비 SSID 정리.xlsx';
const base = join(tmpdir(), 'vexi-ssid-xlsx');
const zip = join(tmpdir(), 'ssid.zip');

copyFileSync(src, zip);
rmSync(base, { recursive: true, force: true });
mkdirSync(base, { recursive: true });

execFileSync('powershell', [
  '-NoProfile',
  '-Command',
  `Expand-Archive -Path '${zip.replace(/'/g, "''")}' -DestinationPath '${base.replace(/'/g, "''")}' -Force`,
]);

const ssXml = readFileSync(join(base, 'xl/sharedStrings.xml'), 'utf8');
const strings = [...ssXml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
  m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

const wb = readFileSync(join(base, 'xl/workbook.xml'), 'utf8');
const sheetNames = [...wb.matchAll(/name="([^"]+)"/g)].map((m) => m[1]);
console.log('Sheets:', sheetNames.join(', '));

const sheetsDir = join(base, 'xl/worksheets');
for (const file of readdirSync(sheetsDir).filter((f) => f.endsWith('.xml')).sort()) {
  const xml = readFileSync(join(sheetsDir, file), 'utf8');
  const rows = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c r="([^"]+)"([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cellMatch[2];
      const inner = cellMatch[3];
      const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
      if (!vMatch) continue;
      let val = vMatch[1];
      if (attrs.includes('t="s"')) val = strings[Number(val)] ?? val;
      cells.push(val);
    }
    if (cells.length) rows.push(cells);
  }
  console.log(`\n=== ${file} (${rows.length} rows) ===`);
  rows.forEach((row, index) => console.log(`${index + 1}|${row.join('\t')}`));
}
