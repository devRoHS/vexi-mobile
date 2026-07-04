import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = join(process.env.TEMP, 'vexi-proto-xlsx', 'unzipped');
const ss = [...readFileSync(join(base, 'xl/sharedStrings.xml'), 'utf8').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(
  (m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'),
);

function colToIndex(col) {
  let n = 0;
  for (const ch of col) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function parseCellRef(ref) {
  const m = ref.match(/^([A-Z]+)(\d+)$/);
  if (!m) return null;
  return { col: colToIndex(m[1]), row: Number(m[2]) - 1 };
}

function sheetGrid(sheetPath) {
  const xml = readFileSync(sheetPath, 'utf8');
  const grid = new Map();
  let maxRow = 0;
  let maxCol = 0;

  for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    for (const cellMatch of rowMatch[1].matchAll(/<c r="([^"]+)"([^>]*)>([\s\S]*?)<\/c>/g)) {
      const ref = parseCellRef(cellMatch[1]);
      if (!ref) continue;
      const attrs = cellMatch[2];
      const inner = cellMatch[3];
      const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
      if (!vMatch) continue;
      let val = vMatch[1];
      if (attrs.includes('t="s"')) val = ss[Number(val)] ?? val;
      grid.set(`${ref.row},${ref.col}`, String(val).trim());
      maxRow = Math.max(maxRow, ref.row);
      maxCol = Math.max(maxCol, ref.col);
    }
  }
  return { grid, maxRow, maxCol };
}

function get(grid, row, col) {
  return grid.get(`${row},${col}`) ?? '';
}

const { grid, maxRow, maxCol } = sheetGrid(join(base, 'xl/worksheets/sheet26.xml'));

const lines = [];
lines.push(`Sheet26 grid: rows=${maxRow + 1}, cols=${maxCol + 1}`);
lines.push('');

// Dump header rows (first 30 rows, cols A-P)
for (let r = 0; r <= Math.min(35, maxRow); r++) {
  const cols = [];
  for (let c = 0; c <= Math.min(20, maxCol); c++) {
    const v = get(grid, r, c);
    if (v) cols.push(`${String.fromCharCode(65 + c)}:${v}`);
  }
  if (cols.length) lines.push(`R${r + 1}: ${cols.join(' | ')}`);
}

lines.push('\n=== KEY ROWS (요청/응답/헤더) ===');
for (let r = 0; r <= maxRow; r++) {
  const rowText = Array.from({ length: maxCol + 1 }, (_, c) => get(grid, r, c)).join(' ');
  if (/요청|응답|Header|헤더|Command|Length|Bypass|Offset|오프셋|Byte|바이트|예시|0x0030|상태조회|Reserved|Firmware|System|CRC|ETX/i.test(rowText)) {
    const cols = [];
    for (let c = 0; c <= maxCol; c++) {
      const v = get(grid, r, c);
      if (v) cols.push(`C${c}:${v}`);
    }
    lines.push(`R${r + 1}: ${cols.join(' | ')}`);
  }
}

lines.push('\n=== FIELD TABLE (ITEM/SUB/위치/비고) ===');
for (let r = 0; r <= maxRow; r++) {
  const item = get(grid, r, 0);
  const sub = get(grid, r, 1);
  const pos = get(grid, r, 3);
  const note = get(grid, r, 4);
  const size = get(grid, r, 2);
  if (item === 'ITEM' || sub === 'SUB ITEM' || /장비|주행|승강|케이지|구간|Project|Group|Unit|작업번호|From|To Station/i.test(`${item} ${sub} ${note}`)) {
    lines.push(`R${r + 1}: ITEM=${item} | SUB=${sub} | SIZE=${size} | POS=${pos} | NOTE=${note}`);
  }
}

writeFileSync('scripts/ems-0030-structured.txt', lines.join('\n'), 'utf8');
console.log(`Wrote ${lines.length} lines`);
console.log(lines.slice(0, 40).join('\n'));
