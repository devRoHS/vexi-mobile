import { readFileSync } from 'node:fs';

const base = `${process.env.TEMP}/vexi-proto-xlsx/unzipped`;
const wb = readFileSync(`${base}/xl/workbook.xml`, 'utf8');
const rels = readFileSync(`${base}/xl/_rels/workbook.xml.rels`, 'utf8');
const relMap = Object.fromEntries(
  [...rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((m) => [m[1], m[2]]),
);

for (const m of wb.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*sheetId="(\d+)"[^>]*r:id="([^"]+)"/g)) {
  const [, name, id, rid] = m;
  if (/0030|EMS|패킷|Command/i.test(name)) {
    console.log(name, id, relMap[rid]);
  }
}
