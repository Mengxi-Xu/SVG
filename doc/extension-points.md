# 四个扩展点清单（Phase 2 现状）

本文是 `todo.md` 第 1 节判据要求的「扩展点清单」，并与 `doc/README.md` 交叉引用。
四项扩展点均已就位：接口定义在内核一侧，内核只依赖接口；每项的调用点、现有实现、
禁用行为与契约错误都对应到具体代码位置。

启动入口两种方式等价：

```bash
npm run build
npm run cli -- --star --box --stats --dir                 # 方式 A：组合根 src/cli/Main.ts
npm run cli -- --config plugins.all.config.json           # 方式 B：配置装配
```

## 1. 总表

| 扩展点 | 接口（内核一侧） | 注册端口 | 运行时持有者 | 现有实现 | 声明清单 |
|---|---|---|---|---|---|
| `ShapeProvider` | `src/model/ShapeProvider.ts` | `src/model/ShapePluginContext.ts` | `ShapeFactory` | `builtin-shapes/*`（rect/circle/ellipse/line/text/g）、`shape-box/BoxProvider`（`box`） | `contributes.shapes` |
| `Command` | `src/cli/Command.ts` | `src/cli/CommandPluginContext.ts` | `CommandRegistry` | `builtin-commands/BuiltinCommands`（19 条基础命令）、`stats/StatsCommand`、`dir/DirCommand` | `contributes.commands` |
| `TreeDecorator` | `src/application/TreeDecorator.ts` | `src/application/DecoratorPluginContext.ts` | `Editor.decorators` | `tree-star/ModifiedStar`（`modified-star`）、`shape-box/BoxTypeLabel`（`box-type-label`） | `contributes.decorators` |
| `AttributeHandler` | `src/application/AttributeHandler.ts` | `src/application/AttributePluginContext.ts` | `AttributeRuntime` | `shape-box/BoxAttributes`（`box-attributes`） | `contributes.attributes` |

四类注册名共用同一套校验：名字匹配 `^[a-z][a-z0-9-]*$`、同类不得重名、manifest 声明集合与实际
注册集合必须相等。校验全部成功后才提交，失败整插件回滚（见 §6）。四个注册表的唯一入口都是
`PluginLoader` 的 `registerXxx`，注册端点是只含一个方法的窄接口，插件拿不到注册表的读取与替换能力。

## 2. `ShapeProvider` —— 一种图形类型

**职责**：把「一个标签怎么变成图形对象」「一个图形怎么按参数创建」从内核里拿出来。
`ShapeFactory` 只剩一张 `Map<string, ShapeProvider>`，没有 `switch(type)` 也没有类型名常量表。

| 项目 | 内容 |
|---|---|
| 接口 | `ShapeProvider`：`type`、`syntax`（`help` 里那一行）、`readPriority`、`matches(tag, attributes)`、`create(id, args)`、`restore(id, attributes, text, children)` |
| 注册端口 | `ShapePluginContext.registerShape(provider)`（`src/model/ShapePluginContext.ts`），只暴露写入方法 |
| 内核调用点 1 | `src/commands/CreateCommand.ts: apply()` → `factory.create(type, id, args)`；未注册该类型时由 `ShapeFactory.create()` 抛 `unknown shape type: <type> (is the plugin loaded?)` |
| 内核调用点 2 | `src/infrastructure/SvgCodec.ts: decode()` 递归结束后 → `factory.restore(tag, id, attributes, text, children)`，创建与读回共用同一张注册表 |
| 内核调用点 3 | `src/plugins/builtin-commands/BuiltinCommands.ts: register()` 的 `help` → `factory.help()` 把每个 provider 的 `syntax` 拼到帮助尾部（顺序即注册顺序） |
| 内核调用点 4 | `src/host/PluginLoader.ts: activate()` 的 `registerShape` —— 先写 `pendingShapes` 副本，提交阶段才落到 `ShapeFactory` |
| 读回分派 | `ShapeFactory.restore()`：收集 `matches(tag, attrs)` 为真的 provider，按 `readPriority` **降序**；最高分并列 → `ambiguous shape providers: <tag>`；结果校验 `instanceof Shape` 且 `id` 相同 → `invalid shape provider result`；子树 id 重复 → `id already exists: <id>` |
| 现有实现 | `builtin-shapes/BuiltinShapes`（`readPriority=0`，六种图形，`matches` 用 `tag===type`）；`shape-box/BoxProvider`（`readPriority=10`，`tag==='g' && attributes['data-kind']==='box'`） |
| 禁用行为 | 未装 `box` 插件时 `create box …` → `error: unknown shape type: box (is the plugin loaded?)`；`read` 遇到带 `data-kind="box"` 的 `g` 由内置 `g` provider 降级为普通分组，`data-kind` 被丢弃、子树与样式保留（ADR-2） |
| 契约错误 | `error: invalid shape provider registration`（`type` 不匹配 `^[a-z][a-z0-9-]*$`、`syntax` 为空、`readPriority` 非有限数、缺 `create/restore/matches`）；`error: duplicate registration: shapes/<type>`；读回歧义 `error: ambiguous shape providers: <tag>` |

**为什么读回要优先级**：`box` 在 SVG 里就是 `g`，与内置 `g` 的 `matches` 天然重叠。用显式
`readPriority` 表达「更专门的 provider 优先」，比让插件按注册顺序碰运气可靠；最高分并列直接拒绝，
而不是静默取第一个（ADR-5）。

**新增图形零内核改动**：`plugins/shape-box` 只新增一个插件包，`src/cli/Main.ts` 一行
`box.activate(ctx)`，其余改动是清单、配置、测试与文档。排除新插件包后
`git diff 369e211 HEAD~2 -- src/model src/application src/commands src/infrastructure src/host` 为空，
`tests/shape-providers.test.mjs` 另有「内核不 import 内置图形」的静态断言。

## 3. `Command` —— 一条可用命令

**职责**：命令名、参数规则、`help` 文案、是否依赖文档，全部由命令自己声明；注册表只做查表分发，
不出现任何具体命令名。

| 项目 | 内容 |
|---|---|
| 接口 | `Command`：`name`、`syntax`、`requiresDocument`、`execute(args: Arguments, editor: Editor): string` |
| 注册端口 | `CommandPluginContext.registerCommand(command)`（`src/cli/CommandPluginContext.ts`） |
| 内核调用点 1 | `src/cli/CommandRegistry.ts: execute(tokens)` —— 取 `tokens[0]` 查表；未注册 → `unknown command: <name>`；`requiresDocument` 为真时先 `editor.snapshot()`（由此得到 `no document. use 'init' or 'read' first` 的守卫） |
| 内核调用点 2 | `src/cli/CliSession.ts` 逐行分词后交给 `CommandRegistry.execute()`，捕获异常格式化为 `error: <message>` 并继续接受输入 |
| 内核调用点 3 | `src/plugins/builtin-commands/BuiltinCommands.ts: register()` 的 `help` → `registry.help()`，即所有命令 `syntax` 按注册顺序拼接 |
| 内核调用点 4 | `src/host/PluginLoader.ts: activate()` 的 `registerCommand` —— 先写 `pendingCommands` 副本，提交阶段才落到 `CommandRegistry` |
| 现有实现 | `BuiltinCommands` 19 条：`init read save canvas create delete move scale set group ungroup addto front back tree show undo redo help`；`stats/StatsCommand`（`requiresDocument=true`，`snapshot()` 只读、不进 undo 栈）；`dir/DirCommand`（`requiresDocument=false`，依赖 `DirectoryAccess`，完全不碰 `Editor`） |
| 禁用行为 | 未加载 `stats` → `stats` 报 `error: unknown command: stats`，`help` 里没有该行；未加载 `dir` 同理。`--config` 指向空数组或非法配置时 19 条基础命令照常可用 |
| 契约错误 | `error: invalid command registration`（`name` 不匹配 `^[a-z][a-z0-9-]*$`、`syntax` 为空、`requiresDocument` 非布尔、缺 `execute`）；`error: duplicate registration: commands/<name>`（不替换已有命令） |

**撤销边界由借口约定**：写文档的命令必须走 `Editor.execute(...)`（事务 + 前后快照），只读命令用
`editor.snapshot()`；`requiresDocument` 只负责「有没有文档」的守卫，不决定是否入栈。因此对
`stats`/`dir` 的失败调用不会产生 undo 条目（`tests/command-plugins.test.mjs`、`tests/dir-loader.test.mjs`）。

## 4. `TreeDecorator` —— 结构树行尾标签

**职责**：把「某一行要不要显示什么后缀」从渲染器里拿出来。渲染器只做两件事：按文档结构排版、
把每个装饰器给出的标签按规则拼到行尾。它不知道 `*` 和 `(box)` 存在。

| 项目 | 内容 |
|---|---|
| 接口 | `TreeDecorator`：`name`、`order`、`decorate(overview): ReadonlyMap<string,string>`、`reset(overview)` |
| 上下文对象 | `TreeOverview`（`src/application/TreeOverview.ts`）：`width`、`height`、`lines`、`saved`；`TreeLine`（`src/application/TreeLine.ts`）：`key`、`shape?`、`parentKey?`、`isRoot` |
| 行键 | `treeKey(shape)` = `shape.id`；根行键为常量 `ROOT_LINE_KEY = '#'`（`src/application/TreeDecorator.ts`） |
| 内核调用点 1 | `src/application/DocumentView.ts: mergeLabels()` —— 所有装饰器按 `order` 升序、同序按 `name` 升序调用一次，把非空标签用单个空格拼接 |
| 内核调用点 2 | `src/application/DocumentView.ts: DocumentView.tree()` —— 对根行与每个子行取 `mergeLabels(...).get(key)` 生成后缀 |
| 内核调用点 3 | `src/application/DocumentView.ts: render()` —— 构造 `TreeOverview`（每行含 `shape` 引用，供装饰器只读取公开方法） |
| 内核调用点 4 | `src/application/Editor.ts: markSaved()` —— `init/read/save/resize` 成功后调用 `reset(overview)`，`saved=true` |
| 装配点 | `PluginLoader` 的 `registerDecorator` → `Editor.addDecorator`；重名由 `PluginLoader.validateDecorator` 用 `Editor.treeDecorators` 判定 |
| 现有实现 | `ModifiedStar`（`order=10`）：按「内容与上次保存不一致」打 `*`，变更行 + 其祖先 + 根行；`BoxTypeLabel`（`order=5`）：`attributes()['data-kind']==='box'` 的行打 `(box)`，因此同一行渲染为 `g#n1 (box) *` |
| 禁用行为 | 没有任何装饰器时 `mergeLabels` 返回空表，`tree`/`tree <id>` 输出与 Phase 1（`final` 标签）逐字节相同；`doc/transcript/command-step1-baseline.expected.txt` 回归用例守护这一点 |
| 契约错误 | 名字非法或 `decorate/reset` 不是函数 → `error: invalid decorator registration`；重名 → `error: duplicate registration: decorators/<name>`；同一插件内抛错 → `error: plugin failed to activate: <name> (<reason>)`，已注册的装饰器不提交 |

**状态封装**：`ModifiedStar` 的「上次保存的签名表」是实例字段 `baseline`，不是模块级变量；
两个 `Editor` 各自 `addDecorator(new ModifiedStar())` 互不影响（`tests/extension-points.test.mjs`）。

**拼接顺序**：按 `order` 升序、同序按 `name` 升序，用单个空格连接。所以 `(box)`（5）在 `*`（10）之前，
类型标注紧跟名字，dirty 标记留在行尾：

```text
svg (800x600) *
└── g#flowchart *
    └── g#n1 (box) *
        ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=red *
        └── text#n1-label (140,135) "处理数据"
```

**为什么不改渲染器**：新增第三个标签只需一个新的装饰器类 + `package.json` 的
`contributes.decorators`，`DocumentView`、`Editor`、`PluginLoader` 的差异为 0。

## 5. `AttributeHandler` —— 属性的领域语义

**职责**：定义「给这类图形设这个属性，实际改什么」。`fill` 传进矩形本身，传进 `box` 时落到
内部 `rect#<id>-rect`；`label` 是 `box` 新增的便捷属性，内核白名单里从未出现。

| 项目 | 内容 |
|---|---|
| 接口 | `AttributeHandler`：`name`、`order`、`scope`（声明负责的属性名）、`handles(target, attr)`、`apply(target, attr, value)`、`describe(target)` |
| 目标对象 | `AttributeTarget`（`src/application/AttributeTarget.ts`）：`id`、冻结的 `attributes`、只读 `children`、`attributesOf(id)`、`apply(attr, value, id?)`；图形对象本身不外泄 |
| 运行时 | `AttributeRuntime`（`src/application/AttributeRuntime.ts`）：`register`、`resolve`、`set`、`describe`、`entries` |
| 内核调用点 1 | `src/commands/SetCommand.ts: apply()` —— `attributes.set(target, attr, value, () => shape.set(attr, value))`；没有处理器命中时执行原来的 `Shape.set`，即 Phase 1 规则 |
| 内核调用点 2 | `src/commands/SetCommand.ts: target()` —— 构造冻结的 `AttributeTarget`，写入通道走 `document.find(id).set` |
| 内核调用点 3 | `src/plugins/builtin-commands/BuiltinCommands.ts: register()` 的 `show` —— `attributes.describe(...)` 追加 `fill=`、`label=` 行 |
| 内核调用点 4 | `src/host/DefaultCommands.ts: create()` 与 `src/cli/Main.ts` —— 同一个 `AttributeRuntime` 实例同时交给命令侧和 `PluginLoader` |
| 现有实现 | `BoxAttributes`（`order=30`）：`fill` → `apply('fill', v, '<id>-rect')`；`label` → `apply('text', 去引号(v), '<id>-label')`；`x/y/width/height` 并入 `scope` 后由 `apply` 抛结构性提示 |
| 禁用行为 | 没有处理器时 `resolve` 返回 `undefined`，`SetCommand` 走原 `Shape.set`：`set r fill red` 成功，`set b label x` 报 `error: unknown attribute: label`（`final` 行为） |
| 契约错误 | 名字/`order`/`scope` 非法 → `error: invalid attribute handler registration`；重名 → `error: duplicate registration: attributes/<name>`；同 `order` 且 `scope` 相交 → `error: ambiguous attribute handlers: <a> and <b> both own <attr>` |

**为什么结构性属性也进 `scope`**：`x/y/width/height` 若直接落到 `Shape.set`，`box` 会改到容器自己的
坐标而子部件不动，产生「容器移动了但框体还在原处」的坏状态。把它们纳入 `scope` 让处理器**命中后主动抛错**，
错误消息带上替代做法（`use move/scale or edit <id>-rect`），比 `unknown attribute` 更有指导性。

**多处理器规则（ADR-1）**：按 `order` 升序、同序按 `name` 升序取**第一个** `handles()` 返回真的处理器执行，
不叠加。因此同一 `order` 只在 `scope` 不相交时被允许，注册期即可拒绝歧义，
运行期不会出现未定义的覆盖。`describe()` 则按同样顺序合并，键冲突时后写者生效并
`warning: attribute overridden: <id> <key>`，保证 `show` 的展示是确定的。

**一次 `set` 是一个 undo 单元**：处理器只写草稿（`EditCommand.execute` 在 clone 上执行，
成功后才替换 live 文档并记录前后快照），即使一次修改了两个子部件也只产生一条历史。
`BoxAttributes` 的两条命令在演示会话里各占一次 `undo`（`examples/box-attributes.commands`）。

**部分修改后抛错**：`EditCommand` 是 draft-first，草稿被丢弃，live 文档与 undo/redo 双栈不变，
**不会**退回默认属性处理（`SetCommand` 里没有 catch 后重试的分支）。测试用
`name:'broken'` 的处理器验证：先 `apply` 再抛错，`tree` 输出不变、`redo` 分支仍在。

## 6. box 插件如何同时占用三项扩展点

`src/plugins/shape-box/BoxPlugin.ts` 的 `activate(context)` 依次调用
`registerShape(new BoxProvider())`、`registerAttributeHandler(new BoxAttributes())`、
`registerDecorator(new BoxTypeLabel())`，`package.json` 声明三者：

```json
{
  "name": "@svgframe/plugin-shape-box",
  "contributes": {
    "shapes": ["box"],
    "attributes": ["box-attributes"],
    "decorators": ["box-type-label"]
  }
}
```

插件只依赖公开抽象：`ShapeProvider`、`ShapePluginContext`、`AttributePluginContext`、
`DecoratorPluginContext`、`AttributeTarget`、`TreeOverview`，不 import `host/`、`cli/` 或内核内部实现
（`tests/architecture.test.mjs` 校验依赖方向与一类一文件）。图形类自己也有 `setFill`/`setLabel`
公开方法（供不使用处理器时的调用者），`BoxAttributes` 选择走 `AttributeTarget.apply` 的写入通道，
这样多个子部件的修改仍落在同一份草稿里。

## 7. 加载器的四类失败与回滚

`src/host/PluginLoader.ts: activate()` 的 staged 流程：先在 `pending*` 副本里记录注册意图
（命令、图形、属性），装饰器立即校验并记入 `decorators`，`Object.freeze(context)` 交给插件；
`active=false` 关闭注册。随后比对 manifest 四类集合，全部一致才提交到
`CommandRegistry`、`ShapeFactory`、`AttributeRuntime` 与 `Editor.addDecorator`。

| 失败 | 输出（继续启动，主程序不退出） |
|---|---|
| 模块找不到 | `error: plugin not found: <module>` |
| 没有默认导出 | `error: plugin has no default export: <module>` |
| `contributes` 与实际注册不一致 | `error: plugin manifest mismatch: <name> (declared: …, registered: …)` |
| `activate` 抛错 | `error: plugin failed to activate: <name> (<reason>)` |
| 重名 | `error: duplicate registration: <category>/<name>` |
| 名字或对象非法 | `error: invalid <category> registration` |
| 属性处理器同序冲突 | `error: ambiguous attribute handlers: <a> and <b> both own <attr>` |

`error: duplicate registration:` / `ambiguous attribute handlers:` / `invalid … registration`
三类是「插件被拒绝」而不是「运行崩溃」，因此前缀为 `error: ` 而不是
`plugin failed to activate`；已成功加载的插件保留，后续插件继续加载。

一个实现细节：`config()` 先向上找插件的 `package.json`（`contributes` 来源），再 `import` 模块。
因此插件目录没有任何祖先 `package.json` 时，报的是
`error: plugin failed to activate: <module> (plugin manifest not found)`，
而不是「没有默认导出」；「没有默认导出」只在清单可用后判定。

## 8. 双装配一致性与基线

| 验证 | 命令 | 期望 |
|---|---|---|
| 禁用新增插件 | `node dist/cli/Main.js < doc/transcript/command-step1-baseline.txt` | 与 `command-step1-baseline.expected.txt` 逐字节相同（`tests/command-plugins.test.mjs`） |
| 代码装配 | `node dist/cli/Main.js --star --box --stats --dir < examples/box-attributes.commands` | 与下一行输出逐字节相同 |
| 配置装配 | `node dist/cli/Main.js --config plugins.all.config.json < examples/box-attributes.commands` | 同上（`tests/extension-points.test.mjs` 用子进程比较） |
| 现有 box 双装配 | `--box --stats --dir` vs `--config plugins.box.config.json` | 同上（`tests/box.test.mjs`） |
| 基础会话双装配 | `plugins.config.json`（`stats`+`dir`） | `tests/dir-loader.test.mjs` |

`plugins.config.json` / `plugins.box.config.json` 只含前三次提交的插件，用于保持既有双装配对照；
`plugins.all.config.json` 是四个扩展点全部装配的配置。

## 9. 未完成项

- 第一部分（VSCode 扩展）不属于本文范围，其说明与截图由该部分的交付文档承担；
  本文与 `docs/metrics/` 只覆盖 CLI。
