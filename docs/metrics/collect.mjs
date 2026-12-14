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

/** Responsibilities are documented by hand once; the numbers never are. */
const duties = {
  'src/application/AttributeTarget.ts': '属性处理器可见的冻结视图与唯一写入通道',
    'src/model/Canvas.ts': '画布：查找、归属、顺序与分组解组',
  'src/model/Shape.ts': '图元抽象：属性、样式、几何与多态显示',
  'src/model/ShapeFactory.ts': '图形注册表：按类型名创建与读回',
  'src/model/ShapeProvider.ts': '图形提供者接口',
  'src/model/ShapePluginContext.ts': '图形扩展点的窄注册端口',
  'src/model/Group.ts': '容器：子节点、解组钩子',
  'src/application/Editor.ts': '会话编排、历史边界与保存基线',
  'src/application/EditCommand.ts': '草稿事务与前后快照',
  'src/application/History.ts': '撤销重做双栈与 I/O 屏障',
  'src/application/DocumentView.ts': '结构树渲染、标签合并与 show 描述',
  'src/application/TreeDecorator.ts': '树标签扩展点接口与行键',
  'src/application/TreeOverview.ts': '装饰器可见的结构快照',
  'src/application/TreeLine.ts': '结构快照的一行',
  'src/application/AttributeHandler.ts': '属性语义扩展点接口',
  'src/application/AttributeRuntime.ts': '处理器注册、解析、冲突校验与合并',
  'src/application/DecoratorPluginContext.ts': '树标签扩展点的窄注册端口',
  'src/application/AttributePluginContext.ts': '属性扩展点的窄注册端口',
  'src/commands/SetCommand.ts': 'set 命令：处理器优先、默认规则兜底',
  'src/cli/Main.ts': '组合根与两种装配方式的入口',
  'src/cli/Command.ts': '命令扩展点接口',
  'src/cli/CommandRegistry.ts': '命令注册表与 help',
  'src/host/PluginLoader.ts': '加载器：解析、staged 校验、回滚',
  'src/host/DefaultCommands.ts': '内置命令装配',
  'src/host/DefaultShapes.ts': '内置图形装配',
  'src/plugins/tree-star/ModifiedStar.ts': 'modified-star 树标签',
  'src/plugins/tree-star/TreeStarPlugin.ts': 'tree-star 插件入口',
  'src/plugins/shape-box/BoxPlugin.ts': 'box 插件入口（图形+属性+标签）',
  'src/plugins/shape-box/BoxAttributes.ts': 'box 的 fill/label 语义',
  'src/plugins/shape-box/BoxTypeLabel.ts': 'box 行的 (box) 标签',
  'src/plugins/shape-box/BoxProvider.ts': 'box 创建与读回',
  'src/plugins/stats/StatsCommand.ts': 'stats 命令插件',
  'src/plugins/dir/DirCommand.ts': 'dir 命令插件（适配器 Client）',
  'src/plugins/dir/DirectoryAccess.ts': '目录访问接口（Target）',
  'src/plugins/dir/NodeDirectory.ts': 'Node 文件系统适配器',
  'src/infrastructure/SvgCodec.ts': 'SVG 解码与编码（saxes）',
  'src/infrastructure/FileDocumentStore.ts': 'DocumentStore 的文件系统实现',
  'src/infrastructure/XmlElement.ts': 'XML 元素中间表示',
  'src/model/GeometricShape.ts': '矩形/圆/椭圆共用几何校验与变换',
  'src/model/Rect.ts': '矩形',
  'src/model/Circle.ts': '圆',
  'src/model/Ellipse.ts': '椭圆',
  'src/model/Line.ts': '直线',
  'src/model/Text.ts': '文本元素',
  'src/model/Transform.ts': '不可变平移/等比缩放组合',
  'src/model/Numbers.ts': '数值解析与校验',
  'src/cli/CliSession.ts': '逐行执行与错误格式化',
  'src/cli/Tokenizer.ts': '命令分词（引号、注释）',
  'src/cli/Token.ts': '分词结果',
  'src/cli/Arguments.ts': '参数个数校验与取值',
  'src/cli/CommandPluginContext.ts': '命令扩展点的窄注册端口',
  'src/commands/CreateCommand.ts': 'create',
  'src/commands/DeleteCommand.ts': 'delete',
  'src/commands/MoveCommand.ts': 'move',
  'src/commands/ScaleCommand.ts': 'scale',
  'src/commands/GroupCommand.ts': 'group',
  'src/commands/UngroupCommand.ts': 'ungroup',
  'src/commands/AddToCommand.ts': 'addto',
  'src/commands/FrontCommand.ts': 'front',
  'src/commands/BackCommand.ts': 'back',
  'src/application/DocumentStore.ts': '读写抽象（依赖倒置）',
  'src/plugins/builtin-commands/BuiltinCommands.ts': '19 条基础命令的注册',
  'src/plugins/builtin-commands/BuiltinCommand.ts': '命令接口适配器',
  'src/plugins/builtin-shapes/BuiltinShapes.ts': '六种内置图形注册',
  'src/plugins/builtin-shapes/BuiltinShapeProvider.ts': '内置图形创建与读回',
  'src/plugins/shape-box/Box.ts': '复合容器不变量与框体/标题公开方法',
  'src/plugins/stats/StatsPlugin.ts': 'stats 插件入口',
  'src/plugins/dir/DirPlugin.ts': 'dir 插件入口',
};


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
    .map(row => `| \`${row.file}\` | ${row.category} | ${duties[row.file] ?? '—'} | ${row.lines} | ${row.complexity} | ${row.functions} | ${row.worst} |`);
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

| 文件 | 类别 | 职责 | 行 | 复杂度 | 函数 | 最复杂函数 |
| --- | --- | --- | --- | --- | --- | --- |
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
