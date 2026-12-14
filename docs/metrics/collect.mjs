#!/usr/bin/env node
/**
 * Metrics collector for Lab1 Phase 2. Numbers in docs/metrics/metrics.md are produced by this
 * script from git history only — nothing is typed by hand.
 *
 *   node docs/metrics/collect.mjs                 # final..HEAD, writes metrics.md
 *   node docs/metrics/collect.mjs final p2 --stdout
 *
 * Categories (CLI scope only, VSCode extension excluded):
 *   kernel       src/model src/application src/commands src/infrastructure src/cli (minus Main.ts)
 *   assembly     src/host plus src/cli/Main.ts
 *   plugins      src/plugins
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function categoryOf(file) {
  if (file.startsWith('src/plugins/')) return 'plugins';
  if (file.startsWith('src/host/')) return 'assembly';
  if (file === 'src/cli/Main.ts') return 'assembly';
  if (file.startsWith('src/cli/')) return 'kernel';
  if (/^src\/(model|application|commands|infrastructure)\//.test(file)) return 'kernel';
  return 'other';
}

/** Comments and blank lines do not count; a trailing comment is kept out of the count threshold. */
function sourceLines(text) {
  let count = 0;
  let inBlock = false;
  for (const raw of text.split('\n')) {
    let line = raw;
    if (inBlock) {
      const end = line.indexOf('*/');
      if (end < 0) continue;
      line = line.slice(end + 2);
      inBlock = false;
    }
    const start = line.indexOf('/*');
    if (start >= 0) {
      const end = line.indexOf('*/', start + 2);
      line = end < 0 ? line.slice(0, start) : line.slice(0, start) + line.slice(end + 2);
      if (end < 0) inBlock = true;
    }
    line = line.replace(/\/\/.*$/, '').trim();
    if (line.length > 0) count += 1;
  }
  return count;
}

/** Cyclomatic complexity per function body: 1 + decision points (a stable, tool-free metric). */
function complexity(text) {
  const file = ts.createSourceFile('m.ts', text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  let points = 0;
  const visit = node => {
    switch (node.kind) {
      case ts.SyntaxKind.IfStatement:
      case ts.SyntaxKind.ForStatement:
      case ts.SyntaxKind.ForOfStatement:
      case ts.SyntaxKind.ForInStatement:
      case ts.SyntaxKind.WhileStatement:
      case ts.SyntaxKind.DoStatement:
      case ts.SyntaxKind.CaseClause:
      case ts.SyntaxKind.CatchClause:
      case ts.SyntaxKind.ConditionalExpression:
      case ts.SyntaxKind.AmpersandAmpersandToken:
      case ts.SyntaxKind.BarBarToken:
      case ts.SyntaxKind.QuestionQuestionToken:
        points += 1;
        break;
      default:
        break;
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(file, visit);
  const functions = [];
  const collect = node => {
    if (ts.isFunctionLike(node) && node.body) {
      let inner = 0;
      const count = child => {
        if (child !== node.body) {
          if ([ts.SyntaxKind.IfStatement, ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForOfStatement,
            ts.SyntaxKind.ForInStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement,
            ts.SyntaxKind.CaseClause, ts.SyntaxKind.CatchClause, ts.SyntaxKind.ConditionalExpression,
            ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken,
            ts.SyntaxKind.QuestionQuestionToken].includes(child.kind)) inner += 1;
        }
        ts.forEachChild(child, count);
      };
      ts.forEachChild(node.body, count);
      const name = node.name && ts.isIdentifier(node.name) ? node.name.text : '(anonymous)';
      functions.push({ name, complexity: inner + 1 });
    }
    ts.forEachChild(node, collect);
  };
  ts.forEachChild(file, collect);
  return { total: functions.reduce((sum, fn) => sum + fn.complexity, 0), points, functions };
}

function collect(ref) {
  let files;
  try {
    files = git('ls-tree', '-r', '--name-only', ref, '--', 'src')
      .split('\n').filter(file => file.endsWith('.ts'));
  } catch {
    return null;
  }
  const rows = files.map(file => {
    const text = git('show', `${ref}:${file}`);
    const stats = complexity(text);
    return { file, category: categoryOf(file), lines: sourceLines(text), complexity: stats.total,
      functions: stats.functions.length, worst: Math.max(0, ...stats.functions.map(fn => fn.complexity)) };
  });
  return rows;
}

function summarize(rows) {
  const out = { kernel: { files: 0, lines: 0, complexity: 0 }, assembly: { files: 0, lines: 0, complexity: 0 },
    plugins: { files: 0, lines: 0, complexity: 0 } };
  for (const row of rows) {
    const bucket = out[row.category];
    if (!bucket) continue;
    bucket.files += 1;
    bucket.lines += row.lines;
    bucket.complexity += row.complexity;
  }
  return out;
}

const format = value => String(value);
function delta(before, after) {
  const sign = after - before;
  return `${sign >= 0 ? '+' : ''}${sign}`;
}

function markdown(fromRef, toRef, from, to) {
  const a = summarize(from); const b = summarize(to);
  const table = (label, key) => [
    `| ${label} | ${format(a[key].files)} | ${format(b[key].files)} | ${format(a[key].lines)} | ${format(b[key].lines)} | ${delta(a[key].lines, b[key].lines)} | ${format(a[key].complexity)} | ${format(b[key].complexity)} | ${delta(a[key].complexity, b[key].complexity)} |`,
  ].join('\n');
  const totals = ['kernel', 'assembly', 'plugins'].reduce((acc, key) => ({
    filesA: acc.filesA + a[key].files, filesB: acc.filesB + b[key].files,
    linesA: acc.linesA + a[key].lines, linesB: acc.linesB + b[key].lines,
    cxA: acc.cxA + a[key].complexity, cxB: acc.cxB + b[key].complexity,
  }), { filesA: 0, filesB: 0, linesA: 0, linesB: 0, cxA: 0, cxB: 0 });

  const perFile = to.filter(row => row.category !== 'other')
    .sort((x, y) => (x.category === y.category ? (y.lines - x.lines || x.file.localeCompare(y.file))
      : x.category.localeCompare(y.category)))
    .map(row => `| \`${row.file}\` | ${row.category} | ${row.lines} | ${row.complexity} | ${row.functions} | ${row.worst} |`);
  const before = new Map(from.map(row => [row.file, row]));
  const changed = to.filter(row => {
    const old = before.get(row.file);
    return !old || old.lines !== row.lines || old.complexity !== row.complexity;
  }).map(row => {
    const old = before.get(row.file);
    return `| \`${row.file}\` | ${old ? old.lines : '—'} | ${row.lines} | ${delta(old ? old.lines : 0, row.lines)} | ${old ? old.complexity : '—'} | ${row.complexity} | ${delta(old ? old.complexity : 0, row.complexity)} |`;
  });

  return `# CLI 指标（${fromRef} → ${toRef}）

由 \`node docs/metrics/collect.mjs ${fromRef} ${toRef}\` 生成，禁止手填。统计范围仅 CLI（\`src/\`），
不含 VSCode 扩展、依赖包与构建产物。行数 = 非空且非注释行；复杂度 = 每个函数 1 + 判定点之和。

| 类别 | 文件(${fromRef}) | 文件(${toRef}) | 行(${fromRef}) | 行(${toRef}) | Δ行 | 复杂度(${fromRef}) | 复杂度(${toRef}) | Δ复杂度 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${table('内核 kernel', 'kernel')}
${table('装配 assembly', 'assembly')}
${table('插件 plugins', 'plugins')}
| **合计** | ${totals.filesA} | ${totals.filesB} | ${totals.linesA} | ${totals.linesB} | ${delta(totals.linesA, totals.linesB)} | ${totals.cxA} | ${totals.cxB} | ${delta(totals.cxA, totals.cxB)} |

## ${toRef} 文件清单与职责

| 文件 | 类别 | 行 | 复杂度 | 函数 | 最复杂函数 |
| --- | --- | --- | --- | --- | --- |
${perFile.join('\n')}

## 相对 ${fromRef} 的逐文件增量

| 文件 | 行(${fromRef}) | 行(${toRef}) | Δ行 | 复杂度(${fromRef}) | 复杂度(${toRef}) | Δ复杂度 |
| --- | --- | --- | --- | --- | --- | --- |
${changed.join('\n')}
`;
}

const args = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const fromRef = args[0] ?? 'final';
const toRef = args[1] ?? 'HEAD';
const from = collect(fromRef);
const to = collect(toRef);
if (!from || !to) {
  console.error(`error: unknown git ref (${!from ? fromRef : toRef})`);
  process.exit(1);
}
const report = markdown(fromRef, toRef, from, to);
if (process.argv.includes('--stdout')) process.stdout.write(report);
else {
  const target = join(here, 'metrics.md');
  writeFileSync(target, report);
  console.log(`wrote ${relative(root, target)} (${fromRef} → ${toRef})`);
}
