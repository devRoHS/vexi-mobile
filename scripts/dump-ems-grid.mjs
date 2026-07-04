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

// Full grid dump for first 50 rows, all columns
for (let r = 0; r <= Math.min(60, maxRow); r++) {
  const cols = [];
  for (let c = 0; c <= maxCol; c++) {
    const v = get(grid, r, c);
    if (v) cols.push(`[${c}]${v}`);
  }
  if (cols.length) lines.push(`R${r + 1}: ${cols.join(' | ')}`);
}

// Search for 주행/승강/케이지/장비상태/구간 sections
lines.push('\n=== SECTION MARKERS ===');
for (let r = 0; r <= maxRow; r++) {
  const rowVals = Array.from({ length: maxCol + 1 }, (_, c) => get(grid, r, c)).join(' ');
  if (/^주행$|^승강$|^케이지$|^장비상태$|^구간|^Project|^Group|^Unit|^작업번호|^From|^To Station|^상태1$|^상태2$/i.test(rowVals.trim()) ||
      /주행\s*\||승강\s*\||케이지\s*\|/.test(rowVals)) {
    lines.push(`R${r + 1}: ${rowVals}`);
  }
}

writeFileSync('scripts/ems-0030-grid.txt', lines.join('\n'), 'utf8');
console.log(lines.join('\n'));
