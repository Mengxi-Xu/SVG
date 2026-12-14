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
| `TreeDecorator` | `src/application/TreeDecorator.ts` | `src/application/DecoratorPluginContext.ts` | `Editor.decorators` | `tree-star/ModifiedStar`（`modified-star`）、`shape-box/BoxTypeLabel`（`box-type-label`） | `contributes.decorators` |
| `AttributeHandler` | `src/application/AttributeHandler.ts` | `src/application/AttributePluginContext.ts` | `AttributeRuntime` | `shape-box/BoxAttributes`（`box-attributes`） | `contributes.attributes` |
| `ShapeProvider` | `src/model/ShapeProvider.ts` | `src/model/ShapePluginContext.ts` | `ShapeFactory` | `builtin-shapes/*`（rect/circle/ellipse/line/text/g）、`shape-box/BoxProvider`（`box`） | `contributes.shapes` |
| `Command` | `src/cli/Command.ts` | `src/application/CommandPluginContext.ts` | `CommandRegistry` | `builtin-commands/BuiltinCommands`（17 条基础命令）、`stats/StatsCommand`、`dir/DirCommand` | `contributes.commands` |

四类注册名共用同一套校验：名字匹配 `^[a-z][a-z0-9-]*$`、同类不得重名、manifest 声明集合与实际
注册集合必须相等。校验全部成功后才提交，失败整插件回滚（见 §6）。

## 2. `TreeDecorator` —— 结构树行尾标签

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
| 装配点 | `PluginLoader` 的 `registerDecorator` → `Editor.addDecorator`；重名由 `PluginLoader` 用 `Editor.treeDecorators` 判定 |
| 现有实现 | `ModifiedStar`（`order=10`）：按「内容与上次保存不一致」打 `*`，变更行 + 其祖先 + 根行；`BoxTypeLabel`（`order=20`）：`attributes()['data-kind']==='box'` 的行打 `(box)` |
| 禁用行为 | 没有任何装饰器时 `mergeLabels` 返回空表，`tree`/`tree <id>` 输出与 Phase 1（`final` 标签）逐字节相同；`doc/transcript/command-step1-baseline.expected.txt` 回归用例守护这一点 |
| 契约错误 | 名字非法或 `decorate/reset` 不是函数 → `error: invalid decorator registration`；重名 → `error: duplicate registration: decorators/<name>`；同一插件内抛错 → `error: plugin failed to activate: <name> (<reason>)`，已注册的装饰器不提交 |

**状态封装**：`ModifiedStar` 的「上次保存的签名表」是实例字段 `baseline`，不是模块级变量；
两个 `Editor` 各自 `addDecorator(new ModifiedStar())` 互不影响（`tests/extension-points.test.mjs`）。

**为什么不改渲染器**：新增第三个标签只需一个新的装饰器类 + `package.json` 的
`contributes.decorators`，`DocumentView`、`Editor`、`PluginLoader` 的差异为 0。

## 3. `AttributeHandler` —— 属性的领域语义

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
| 现有实现 | `BoxAttributes`（`order=30`）：`fill` → `apply('fill', v, '<id>-rect')`；`label` → `apply('text', 去引号(v), '<id>-label')`；`x/y/width/height` 视为结构性，抛错提示用 `move/scale` |
| 禁用行为 | 没有处理器时 `resolve` 返回 `undefined`，`SetCommand` 走原 `Shape.set`：`set r fill red` 成功，`set b label x` 报 `error: unknown attribute: label`（`final` 行为） |
| 契约错误 | 名字/`order`/`scope` 非法 → `error: invalid attribute handler registration`；重名 → `error: duplicate registration: attributes/<name>`；同 `order` 且 `scope` 相交 → `error: ambiguous attribute handlers: <a> and <b> both own <attr>` |

**多处理器规则（ADR）**：按 `order` 升序、同序按 `name` 升序取**第一个** `handles()` 返回真的处理器执行，
不叠加。因此同一 `order` 只在 `scope` 不相交时被允许，注册期即可拒绝歧义，
运行期不会出现未定义的覆盖。`describe()` 则按同样顺序合并，键冲突时后写者生效并 `warn`，
保证 `show` 的展示是确定的。

**一次 `set` 是一个 undo 单元**：处理器只写草稿（`EditCommand.execute` 在 clone 上执行，
成功后才替换 live 文档并记录前后快照），即使一次修改了两个子部件也只产生一条历史。
`BoxAttributes` 的两条命令在演示会话里各占一次 `undo`（`examples/box-attributes.commands`）。

**部分修改后抛错**：`EditCommand` 是 draft-first，草稿被丢弃，live 文档与 undo/redo 双栈不变，
**不会**退回默认属性处理（`SetCommand` 里没有 catch 后重试的分支）。测试用
`name:'broken'` 的处理器验证：先 `apply` 再抛错，`tree` 输出不变、`redo` 分支仍在。

## 4. `ShapeProvider` 与 `Command`（前三次提交已完成，此处仅登记）

| 项目 | `ShapeProvider` | `Command` |
|---|---|---|
| 接口 | `src/model/ShapeProvider.ts`（`type`、`syntax`、`readPriority`、`matches`、`create`、`restore`） | `src/cli/Command.ts`（`name`、`syntax`、`requiresDocument`、`run`） |
| 内核调用点 | `ShapeFactory.create/restore`（创建与读回共用同一注册表） | `CommandRegistry.execute`、`CliSession.run` |
| 禁用行为 | 未注册 `box` 时 `create box …` 报 `error: unknown shape type: box (is the plugin loaded?)`；读回带 `data-kind=box` 的 `g` 按普通分组降级 | 未加载 `stats` 时 `stats` 报 `error: unknown command: stats`，`help` 不列出 |
| 契约错误 | `error: duplicate registration: shapes/<type>`、`error: invalid shape provider registration` | `error: duplicate registration: commands/<name>`、`error: invalid command registration` |

## 5. box 插件如何同时占用三项扩展点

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
（`tests/architecture.test.mjs` 校验依赖方向与一类一文件）。

## 6. 加载器的四类失败与回滚

`src/host/PluginLoader.ts: activate()` 的 staged 流程：先在 `pending*` 副本里记录注册意图
（命令、图形、属性），装饰器在 `pendingDecorators` 里逐个校验，`Object.freeze(context)` 交给插件；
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

## 7. 双装配一致性与基线

| 验证 | 命令 | 期望 |
|---|---|---|
| 禁用新增插件 | `node dist/cli/Main.js < doc/transcript/command-step1-baseline.txt` | 与 `command-step1-baseline.expected.txt` 逐字节相同（`tests/command-plugins.test.mjs`） |
| 代码装配 | `node dist/cli/Main.js --star --box --stats --dir < examples/box-attributes.commands` | 与下一行输出逐字节相同 |
| 配置装配 | `node dist/cli/Main.js --config plugins.all.config.json < examples/box-attributes.commands` | 同上（`tests/extension-points.test.mjs` 用子进程比较） |
| 现有 box 双装配 | `--box --stats --dir` vs `--config plugins.box.config.json` | 同上（`tests/box.test.mjs`） |

`plugins.config.json` / `plugins.box.config.json` 只含前三次提交的插件，用于保持既有双装配对照；
`plugins.all.config.json` 是四个扩展点全部装配的配置。

## 8. 未完成项

- VSCode 扩展部分（`todo.md` 第一部分）尚未开始，本文与 `docs/metrics/` 只覆盖 CLI。
- `docs/metrics/metrics.md` 的「文件职责」列当前只给出文件名，职责说明在本文件与 `doc/README.md`。
