# SVG 编辑器设计与开发记录

## 架构方案

### 模块划分

| 模块 | 职责 |
| --- | --- |
| `src/model` | 图形对象、组合树、画布及几何与结构约束 |
| `src/application` | 编辑会话、命令历史、事务边界与存储接口 |
| `src/commands` | 封装各条命令，验证参数并调用模型行为 |
| `src/infrastructure` | SVG 编解码和文件系统读写 |
| `src/cli` | 命令分词、分发、交互循环及入口组装 |
| `tests` | 模型、命令、文件往返及依赖规则测试 |

```plantuml
@startuml
package cli
package commands
package application
package model
package infrastructure
cli --> commands
cli --> application
cli --> model : 数值参数校验
cli --> infrastructure : 入口组装
commands --> application
commands --> model
application --> model
infrastructure --> application : 实现存储接口
infrastructure --> model
@enduml
```

### 设计模式的选择

- **Command**：`EditCommand` 定义执行、撤销和重做，`src/commands` 中十个具体命令类实现各自操作；`History` 管理两条历史栈，`Editor` 编排会话。每条编辑命令是一个撤销单元，失败命令不进入历史。新建画布、读取、保存和修改尺寸成功后设置历史屏障。
- **Composite**：`Shape` 是统一抽象，五种叶子通过 `GeometricShape` 复用几何行为，`Group` 递归处理子节点，调用方无需按图形类型分派。移动和缩放先递归生成已校验的变更，再统一写入，避免重复复制子树。`Canvas` 管理整棵树的查找、归属与顺序。
- **Memento**：`Canvas.clone()` 深拷贝画布、图形、文字内容和分组。`EditCommand` 在副本上执行，成功后保存前后快照并替换当前文档；撤销重做从快照恢复。对外查询也返回副本，避免查询者绕过历史修改当前状态。
- **Factory**：`ShapeFactory` 集中实现六种类型名到图形类的映射，创建和 SVG 读入共用该映射；CLI 的命令名映射集中于 `CommandRegistry`。这两处是允许的按名字分派位置，插件化时需重构为外部注册入口。
- **依赖倒置**：应用层定义抽象存储接口 `DocumentStore`，基础设施层的 `FileDocumentStore` 实现读写，`Main` 完成注入。模型和命令不直接访问文件系统。

### 依赖方向规则

| 模块 | 允许依赖 | 理由 |
| --- | --- | --- |
| model | 同模块模型类 | 保持几何和树结构逻辑独立于交互及 I/O |
| application | model | 编排模型操作，不绑定具体存储实现 |
| commands | application、model | 封装用例，复用模型约束 |
| infrastructure | application、model、文件系统/XML 库 | 实现应用定义的接口并转换模型 |
| cli | commands、application、model；入口可引用 infrastructure | 处理输入输出，复用数值校验并组装具体实现 |
| tests | 所有被测模块 | 验证行为和模块边界 |

业务模块不得反向依赖 cli。违反上述规则的依赖应列为待处理项。

### 变化点假设

1. **增加图形类型**：保留 `Shape` 抽象及工厂扩展点；先实现要求中的六种图形，不提前加入后续插件类型 `box`。
2. **增加交互入口**：将命令和模型与终端输入输出分离，便于以后接入图形界面。
3. **替换存储方式**：通过存储接口隔离文件系统，后续可替换具体适配器。
4. **大文档撤销性能**：先采用全量快照保证正确性；如文档规模增大，再考虑增量历史，暂不引入复杂的变更协议。
5. **扩大 SVG 支持范围**：编解码集中在基础设施层；对不支持且影响图形语义的内容明确报错，避免静默丢失。

## 过程记录

### 工程与模型基础

- 建立 TypeScript 工程，开启严格编译检查，采用一类一文件的组织方式。
- 实现 `Shape`、`Rect`、`Group` 与 `Numbers`，将几何操作和约束放入模型，避免把图形做成公共数据袋。
- 为避免外部绕过约束修改结构，属性和子节点集合返回冻结副本，通过 `set`、`add`、`remove` 修改内部状态。
- 检查浮点运算时发现，仅校验输入有限还不足以防止结果溢出。最初采用矩形计算后写入、分组副本预检的方案，测试覆盖后一个节点失败时前面节点不变。随后在边界复查中测量并修正了重复预检的复制成本，见下节。
- Windows 下 `node --test tests/*.test.mjs` 未能展开通配符，改用 `node --test` 自动发现测试，重新验证通过。
- 评审确定三项原则：优先实现规定功能；保持封装及失败原子性；每次实现后验证并分步提交，最终验收后再打 `final` 标签。

### 图形扩展、命令与撤销重做

- 补充圆、椭圆、线和文字。将矩形原有的几何校验、移动与缩放抽入 `GeometricShape`，各子类只定义坐标、尺寸及自身行为，避免多份重复校验逻辑。
- 数值解析改为十进制及科学计数法校验，拒绝空字符串、十六进制和非有限值，防止 JavaScript 的隐式转换把不合法输入当作坐标。
- 引入 `Canvas`，统一管理全局 ID、父子关系和层级顺序。内部根容器不占用可寻址 ID，测试验证同名普通图形仍可创建。
- 分组按原文档顺序收编，不依赖参数排列。同父级分组占据首个选中节点的位置；跨父级分组追加到画布根；解组将子节点插回原容器的位置。根级容器按要求禁止解组。
- 实现十个编辑命令及 `Editor`、`History`。先执行副本，成功后再更新文档和历史；测试验证失败编辑不会清除重做记录，成功的新编辑会清除重做记录。
- 验证删除子树、分组和解组的撤销粒度：一次撤销恢复全部图形、归属及顺序。画布操作成功后建立历史屏障，下一条成功编辑开启新历史。
- 添加模块依赖与一类一文件检查，与行为测试一起运行。

### 命令行与 SVG 读写

- 接入 `npm run cli`，提供 `svg>` 提示符，支持逐行输入、双引号参数、空文本、整行注释和 UTF-8 脚本回放。分词保留引号标记，区分文本中的 `"in"` 和创建命令的归属子句。
- `tree` 和 `show` 通过图形多态方法显示几何、样式及文字，不另外建立图形类型分派表。显示命令不进入历史。
- 采用 saxes 严格解析 XML，先构造临时文档，全部成功后才更新当前文档及读入路径。错误统一输出为一行 `error:`，交互继续接受下一条命令。
- 自动 ID 分配先扫描全文件显式 ID，再按标签加序号补全，避免与后出现的 ID 冲突。解析失败时不输出未生效的补名警告。
- 保存先完成 XML 转义和内容校验，再写入同目录临时文件并替换目标；写入失败保留文档及历史。无参数 `save` 按要求使用最近一次成功 `read` 的路径，显式另存不会改变该路径；`init` 清除读入路径。
- 将 CLI 对 model 的依赖明确加入方案：参数解析复用 `Numbers`，避免维护两套数值规则；架构测试同步检查该规则。
- 加入两节点流程图命令脚本和外部 SVG 示例。实际启动进程回放脚本后，保存并读回 8 个元素，验证中文文本、层级和撤销后的坐标。

### 兼容性与边界复查

- 对照背景示例发现，嵌套的 `translate`、`scale` 以及文字的 `font-size`、`text-anchor` 尚不能读入。新增不可变的 `Transform` 值对象，按 SVG 顺序组合平移与正数等比缩放，并在保存和快照中保留变换，避免将变换直接展开后丢失文字外观。
- 导入属性与 CLI 的 `set` 分开处理：外部文件允许上述显示属性及 px 长度，但 `set` 仍严格使用作业规定的白名单。新增 `examples/transforms.svg`，保留背景示例中的缺失 ID，用测试确认补名、文字样式和变换后位置。
- 明确变换下的编辑语义：`move` 的增量以目标父级坐标系为准，递归时换算到子节点局部坐标；`scale` 同时缩放几何值及变换平移量，保留原变换的缩放因子。树和属性显示包含 transform，显示的几何值为局部坐标。
- 解组前将被移除容器的变换及继承样式传给子节点，保留子节点显式设置的样式，使解组前后位置和外观一致；撤销仍恢复原始树。
- 用 12 层分组复现一次移动导致 4095 次叶子复制的问题。改为先生成全部变更、验证通过后统一写入；100 层回归用例确认移动和缩放均不复制叶子，且保持原对象引用。深拷贝也直接复制已校验结构，不再逐层重新扫描全树 ID。
- 修正 `ungroup` 找不到目标时的错误信息，统一为 `no such shape`；补充完整典型会话回放，核对分组错误、撤销重做、保存后的历史屏障和外部文件读入。

当前 SVG 读写范围：六类图形、规定的几何属性及 fill/stroke/stroke-width；文字作为元素内容。支持 XML 声明、注释、CDATA 和命名空间，支持无单位及 px 长度、嵌套平移和正数等比缩放，保留 font-size/text-anchor。viewBox 需与画布尺寸一致。旋转、斜切、非等比缩放、路径、其他扩展属性及百分比尺寸明确报错，不静默删除。读入嵌套深度上限为 128。

### 最终验收（2026-10-31）

- 按命令表补充集中验收：六类图形均可直接创建到容器中，创建可单步撤销和重做；逐类型验证几何属性、公共样式和文字内容的 set 白名单。
- 对照错误约定核对重复 ID、缺失元素、无效容器、未知类型、祖孙同时分组、根级解组、非正缩放及未知属性的完整错误文本；每次失败后确认文档不变，失败命令不进入历史。
- 在独立干净目录仅复制源文件、测试、示例和工程配置，按 package-lock.json 执行 `npm ci`，重新编译并通过全部 71 项测试，再运行流程图脚本生成 SVG。验证不依赖原工程中的 node_modules 或 dist。
- 使用真实交互终端检查 `svg>` 提示符、中文文本、结构树、撤销重做和 EOF 退出。脚本回放与完整典型会话由自动化用例覆盖。

## 一致性自查

1. **模块划分**：实际源码分为 `src/model`、`src/application`、`src/commands`、`src/infrastructure`、`src/cli`，与方案一致。测试位于 `tests`，可回放命令和 SVG 位于 `examples`，文档位于 `doc`。全部源码类按同名文件组织。几何基类与变换值对象均放在 model，未引入职责不明的公共工具模块。
2. **依赖方向**：架构测试扫描五个源码模块的 import，未发现违反规则的依赖。抽样核对 `Rect → GeometricShape → Shape`、`MoveCommand → EditCommand/Canvas`、`Editor → History/DocumentStore/Canvas`、`FileDocumentStore → DocumentStore/SvgCodec`；`Main` 负责存储实现的注入，其他 CLI 类不依赖 infrastructure。CLI 复用 model 中 Numbers 的规则调整已在过程记录和组件图中同步说明。

按图形类型名选择类的逻辑集中在 ShapeFactory，按命令名选择行为的逻辑集中在 CommandRegistry；图形操作、树形显示及序列化通过多态完成，没有 switch(tag) 分派。两处内置注册表是已记录的后续插件化重构项；当前未发现需要处理的依赖违规。

## 质量保证手段

最终在干净目录执行 `npm ci`、`npm test`，结果为 **TypeScript 严格编译通过，71 项测试通过，0 项失败**。测试覆盖模型、命令、CLI、SVG 读写、回归用例与架构检查。

| 验收范围 | 验证依据 | 结果 |
| --- | --- | --- |
| 六种图形、浮点坐标、可选样式省略、创建时归属 | shapes、acceptance 测试 | 通过 |
| 创建、删除、移动、缩放、set、容器统一操作 | model、editor、acceptance 测试 | 通过 |
| 分组、解组、addto、同级 front/back 和顺序恢复 | editor、cli、regressions 测试 | 通过 |
| 一条编辑一个撤销单元、redo 分支及文档操作屏障 | editor、svg、acceptance 测试 | 通过 |
| ID 唯一且区分大小写、缺失 ID 补全及警告 | model、editor、svg 测试 | 通过 |
| 错误信息、失败原子性、失败后继续交互 | acceptance、cli、svg 测试 | 通过 |
| tree/show/help、引号、注释、空文本、中文与脚本入口 | cli、acceptance 测试及交互终端检查 | 通过 |
| SVG 读写、默认读入路径、实体转义、文件失败保护 | svg、regressions 测试 | 通过 |
| 背景变换示例、完整典型会话、两节点流程图 | regressions、cli 测试及脚本回放 | 通过 |
| 面向对象、一类一文件、依赖方向和 I/O 隔离 | architecture 测试及源码抽查 | 通过 |

box 在任务中明确属于后续插件化阶段；当前 create box 按未知类型报错，复合图形插件特有的解组错误不适用于内置六种图形。交付范围是本任务定义的 SVG 子集，未支持的扩展语法按前述范围明确报错。

测试覆盖浮点坐标、默认样式省略、增量移动、位置与尺寸同步缩放、属性白名单、非法数值、嵌套分组、深拷贝隔离、大小写敏感 ID、重新归属、循环检测、只读集合及溢出时的失败原子性。

命令测试覆盖创建时指定容器、删除子树、分组顺序、解组位置、前后层级调整、撤销重做分支、画布历史屏障，以及失败操作对文档和历史的保护。架构检查覆盖五个源码模块的依赖方向和类名与文件名对应关系，文件 I/O 的组装限定在 Main。

CLI 和读写测试覆盖全部命令分发、带空格参数、错误后继续执行、缺失 ID 补全、重复 ID、特殊字符往返、畸形 XML、文件失败原子性、保存/读取后的历史屏障，并通过子进程验证脚本入口。另执行 `npm run cli -- examples/flowchart.commands`，确认启动命令可用。

本轮新增回归测试核对变换组合顺序、背景示例的已知画布坐标、解组后样式与位置、100 层分组复制次数、变换溢出的原子性，以及完整典型会话。测试不仅检查编解码结果相同，也用示例的已知坐标独立核对变换结果。

## Phase 2 增量记录

[第一次提交：Command 扩展点与 stats](phase2-command-step1.md)，包含当前扩展点清单、分工边界、ADR、运行方式和验证证据。上文为 Phase 1 基线架构记录；本次依赖图见增量记录。

[第二次提交：ShapeProvider 与六种内置图形](phase2-shape-step2.md)，包括扩展点清单、依赖注入变化、读回 ADR 和验证结果。

[第三部分：dir 与双装配基础](phase2-dir-step3.md)，包括适配器角色、配置约定、注册回滚和验收边界。

[box 图形层与协作接口](phase2-box.md)：创建、读回、不变量、双装配及属性与标签的交接约定。

### 四扩展点集成：属性语义与树标签

[扩展点清单](extension-points.md)已覆盖全部四项（`ShapeProvider`、`Command`、`TreeDecorator`、
`AttributeHandler`）：接口名、内核调用点（文件 + 函数）、现有实现、禁用行为、契约错误，
以及加载器四类失败与回滚、双装配一致性与基线比较。本文件「扩展点清单」一节是该文的一页式摘要。

本文与 `docs/metrics/` 只覆盖第二部分的 CLI 重构；第一部分（VSCode 文件标记与大纲）的说明、
截图与复用分析由该部分自己的交付文档承担，不混入这里的指标与依赖图。

[box 属性与树标签](phase2-attributes-step5.md)：属性语义、`(box)` 标签、`modified-star`、双装配演示与验收证据。

### 测试与验收状态（Phase 2）

`npm run build` 通过；`node --test` 共 **117 项全部通过**（Phase 1 基线 105 项 + 本阶段新增 12 项）。
新增用例分布在 `tests/shape-providers.test.mjs`（图形注册、读回优先级与歧义、降级、失败原子性）、
`tests/command-plugins.test.mjs`（命令独立装卸、`stats` 遍历与历史保护、CLI 开关、内核无具体命令依赖）、
`tests/dir-loader.test.mjs`（替身与真实目录、配置装配、四类加载失败、重复注册与四类注册一起回滚）、
`tests/extension-points.test.mjs`（无装饰器基线、`modified-star` 状态机、标签排序与实例隔离、
属性处理器驱动的 `set`、结构性/未知属性诊断、抛错回滚、解析冲突、loader 两类新注册、
禁用插件逐字节基线、双装配逐字节一致）。

Phase 2 的四项扩展点各有「禁用后行为不变」的守护：`doc/transcript/command-step1-baseline.txt`
在无插件、`--config` 空配置两种情况下都必须与 `command-step1-baseline.expected.txt` 逐字节相同。

## 扩展点清单

本文件给出一页式清单，逐项细节（内核调用点的文件 + 函数、禁用行为、契约错误、验收证据）见
[extension-points.md](extension-points.md)。四项扩展点的接口、注册端口、运行时持有者与现有实现：

| 扩展点 | 接口 | 注册端口 | 持有者 | 现有实现 | 声明清单 |
| --- | --- | --- | --- | --- | --- |
| `ShapeProvider` | `model/ShapeProvider.ts` | `ShapePluginContext` | `ShapeFactory` | 六种内置图形、`box` | `contributes.shapes` |
| `Command` | `cli/Command.ts` | `CommandPluginContext` | `CommandRegistry` | 19 条基础命令、`stats`、`dir` | `contributes.commands` |
| `TreeDecorator` | `application/TreeDecorator.ts` | `DecoratorPluginContext` | `Editor.decorators` | `modified-star`、`box-type-label` | `contributes.decorators` |
| `AttributeHandler` | `application/AttributeHandler.ts` | `AttributePluginContext` | `AttributeRuntime` | `box-attributes` | `contributes.attributes` |

内核按接口调用，不按名字枚举：`DocumentView.mergeLabels()` 遍历装饰器、`AttributeRuntime.resolve()`
遍历处理器、`ShapeFactory` 与 `CommandRegistry` 只持有注册表。插件只依赖公开抽象与窄注册端口，
`tests/architecture.test.mjs` 校验「一类一文件」「模块依赖方向」「cli 之外不 import 插件」。

各扩展点的一句话职责与唯一扩展方式：

| 扩展点 | 一句话职责 | 新增一项要做什么 | 内核改动 |
| --- | --- | --- | --- |
| `ShapeProvider` | 标签 ↔ 图形对象的双向映射 | 实现 `create`/`restore`/`matches` 并 `registerShape` | 0 |
| `Command` | 一条命令的名字、参数、`help` 与执行 | 实现 `execute` 并 `registerCommand` | 0 |
| `TreeDecorator` | 结构树某一行行尾的后缀 | 实现 `decorate`/`reset` 并 `registerDecorator` | 0 |
| `AttributeHandler` | 某属性在某类图形上的领域语义 | 实现 `handles`/`apply`/`describe` 并 `registerAttributeHandler` | 0 |

## 两种装配方式

同一套扩展点接口与同一条注册路径（`PluginLoader.activate`），差别只在最外层由谁实例化插件。

```bash
npm run cli -- --star --box --stats --dir                  # 方式 A：组合根 src/cli/Main.ts
npm run cli -- --config plugins.all.config.json            # 方式 B：配置文件
```

方式 A 的类型检查完整、调试直接，代价是新增插件必须改 `src/cli/Main.ts` 这一处并重新构建。
方式 B 只改仓库根的 JSON，既有运行源码一行不动。两种入口不能混用（`--config` 与
`--star/--box/--stats/--dir` 同时出现会报 usage）。

### 配置文件格式

```json
{
  "plugins": [
    { "module": "./dist/plugins/tree-star" },
    { "module": "./dist/plugins/shape-box" },
    { "module": "@svgframe/plugin-shape-diamond", "options": { "fill": "#f5a623" } },
    { "module": "@svgframe/plugin-export-png", "enabled": false }
  ]
}
```

- `module`：相对路径以**配置文件所在目录**为基准；包名按 Node 的 `createRequire().resolve` 规则解析。
- `enabled: false`：完全跳过，不解析、不求值。
- `options`：原样作为 `activate(context, options)` 的第二个参数。
- 按数组顺序加载；单个插件失败只影响它自己。
- 语法/结构不合法（非法 JSON、`plugins` 不是数组、缺少 `module`）→ `error: invalid plugin config`，
  以默认内置能力启动。
- 插件清单来自插件目录向上找到的 `package.json` 的 `contributes`，四类名称列表缺省为空。

```json
{ "name": "@svgframe/plugin-shape-box",
  "contributes": { "shapes": ["box"], "attributes": ["box-attributes"], "decorators": ["box-type-label"] } }
```

### 加载失败与回滚

`PluginLoader.activate` 是 staged 的：注册先写入暂存区，manifest 比对与全部校验通过才提交，
任何一步失败都丢弃该插件的全部暂存注册，已成功插件保留，后续插件继续加载，主程序不退出。

| 失败 | 输出 |
| --- | --- |
| 模块找不到 | `error: plugin not found: <module>` |
| 没有默认导出 | `error: plugin has no default export: <module>` |
| 声明与实际注册不一致 | `error: plugin manifest mismatch: <name> (declared: …, registered: …)` |
| `activate` 抛错 | `error: plugin failed to activate: <name> (<reason>)` |
| 同类重名 | `error: duplicate registration: <category>/<name>` |

加载器不硬编码任何插件名或导入：它只认 `module` 字符串。接入新插件不需要修改加载器。

## 重构前后的模块依赖

Phase 1（`final`）——命令名与图形类型名各有一处集中分派：

```plantuml
@startuml
package "cli" as cli
package "commands" as commands
package "application" as app
package "model" as model
package "infrastructure" as infra
cli --> commands
cli --> app
cli --> model
cli --> infra : 入口组装
commands --> app
commands --> model
app --> model
infra --> app
infra --> model
note right of commands : CommandRegistry 内置全部命令名
note right of model : ShapeFactory 内置六种类型名
@enduml
```

Phase 2（`p2`）——分派表被注册表取代，插件只依赖接口；`host` 是装配处，不属于内核：

```plantuml
@startuml
package "cli" as cli
package "application (Editor / DocumentView / AttributeRuntime)" as app
package "commands" as commands
package "model" as model
package "infrastructure" as infra
package "host (PluginLoader / Defaults)" as host
package "plugins (builtin-* / stats / dir / shape-box / tree-star)" as plugins
cli --> commands
cli --> app
cli --> model
cli --> infra
cli --> host : 组合根装配
commands --> app
commands --> model
app --> model
infra --> app
infra --> model
host --> app
host --> commands
host --> model
plugins --> app : 扩展点接口
plugins --> model : 领域抽象
@enduml
```

内核与既有插件里不再出现任何具体插件名；`--star`/`--box`/`--stats`/`--dir` 只是组合根把
实例交给加载器的开关，配置装配则把同样的字符串交给同一个加载器。

## ADR

### ADR-1 属性扩展点契约

- **上下文**：`box` 的 `fill` 要落到内部矩形、`label` 是新属性；内核不能为此扩张白名单或加类型分支。
- **决定**：`AttributeHandler` 分两段——`handles(target, attr)` 是纯谓词，`apply(...)` 才写文档；
  处理器只拿到 `AttributeTarget` 这个冻结视图（`attributes` 副本 + `attributesOf(id)` + `apply(attr, value, id?)`），
  图形对象与文档不外泄。解析按 `order` 升序、同序按 `name` 取第一个命中者；同 `order` 且
  `scope` 相交的注册直接拒绝。没有处理器命中才回退 `Shape.set`（Phase 1 白名单）。
- **后果**：一次 `set` 是一个 undo 单元，因为处理器只写 `EditCommand` 的草稿；处理器抛错时草稿丢弃，
  不退回默认处理，避免「半改 + 再按默认规则改一次」的双重写入。新增属性语义不必改内核。

### ADR-2 读回降级

- **上下文**：`box` 是复合图形，SVG 里只是带 `data-kind="box"` 的 `g`。
- **决定**：装了插件时，带标记的 `g` 必须有直接子节点 `rect#<id>-rect` 与 `text#<id>-label`，
  缺失或类型错误则**拒绝整个读入**（不生成不完整对象，原文档与历史不变）；重复 id 由编解码器先行拒绝。
  未装插件时沿用内置 `g` provider，降级为普通分组，保留子节点与样式、不保留领域语义。
- **后果**：文件在两种环境下的解释不同，但都不会丢数据；`(box)` 标签由文档里的 `data-kind` 推导，
  而不是猜实例类型，所以降级读入再装插件也不会凭空出现标签。

### ADR-3 dirty 语义与祖先传播

- **上下文**：`modified-star` 的 `*` 既可以按「发生过编辑」也可以按「与上次保存内容不一致」。
- **决定**：按**内容与上次保存不一致**。`Editor` 在 `init/read/save/resize` 成功后调用
  `decorator.reset(overview)` 把当前签名表设为基线；`ModifiedStar` 比较每行
  `signature([attributes, text])`，变更行、其祖先与根行都标 `*`（祖先只负责「子树里有变化」，
  不重复标自己改了什么）。`undo` 回到保存点时 `*` 消失；`redo` 重新出现。
- **拼接顺序**：标签按 `order` 升序、同序按 `name` 升序、单个空格连接。`box-type-label` 取 5、
  `modified-star` 取 10，因此同一行是 `g#n1 (box) *`——类型标注紧跟名字，dirty 标记在行尾。
- **后果**：`*` 表示「磁盘上的文件与屏幕不同」，与编辑器里常见的 dirty 语义一致；装饰器只在保存
  边界重设基线，`undo/redo` 不做 rebase，因此实现是纯比较、不写历史。
  注意保存本身是 I/O 屏障（`undo not allowed after io command`），所以「`undo` 回到保存点」
  实际发生在 `init`/`read` 之后的编辑回退上，测试覆盖的正是这条路径。

### ADR-4 配置清单校验时机

- **上下文**：`contributes` 可能写错，插件也可能在 `activate` 中途抛错。
- **决定**：比较发生在 `activate` **返回之后、提交之前**，与注册一起放在同一次 staged 事务里。
  这时能用真实的注册结果和声明集合比对，失败即整插件回滚，不需要第二遍加载。
- **后果**：清单不一致被当作插件级错误（`plugin manifest mismatch`），不影响其它插件，
  也不会留下半个插件。清单只声明类别与名称，不声明顺序，因此插件内部新增/删除私有辅助类不需要改清单。

### ADR-5 读回选择读优先级而非注册顺序

- **上下文**：`box` 序列化后就是带 `data-kind="box"` 的 `<g>`，与内置 `g` provider 的 `matches` 天然重叠。
- **决定**：`ShapeProvider` 增加显式 `readPriority`，`ShapeFactory.restore()` 按降序取第一个；
  最高分并列直接 `error: ambiguous shape providers: <tag>`，不静默取第一个。内置图形统一为 0，
  `box` 为 10。
- **后果**：读回结果与插件装载顺序无关，只与「谁更专门」有关；新增一个比 `box` 更专门的 provider
  只需给更大优先级。代价是每个 provider 多一个字段，且并列时是显式失败而非兜底——这是刻意的：
  静默选择会让「装卸插件改变文件解释」变成难以复现的问题。

### ADR-6 命令的文档依赖与撤销边界分开声明

- **上下文**：`stats` 需要文档但只读，`dir` 既不读文档也不修改它；Phase 1 的写命令都要入 undo 栈。
- **决定**：`Command.requiresDocument` 只表示「执行前必须存在文档」（为真时注册表先
  `editor.snapshot()`，由此产生 `error: no document. use 'init' or 'read' first`），
  是否入栈由实现自己决定——写命令走 `Editor.execute(...)`，只读命令用 `editor.snapshot()`。
- **后果**：`stats`/`dir` 的参数错误、读取失败都不留下 undo 条目，也不会被 Phase 1 的
  「文档类命令撤销限制」牵连；`dir` 因此能在未 `init` 时使用。风险是「只读命令误用了
  `execute`」不会被框架阻止，由测试守卫（`tests/command-plugins.test.mjs` 检查 `stats` 前后
  `redo` 分支不变）。

## `dir` 的目录访问接口与适配器模式

| 角色 | 代码 | 职责 |
| --- | --- | --- |
| Client | `plugins/dir/DirCommand.ts` | 校验无参数、排序并格式化输出 |
| Target | `plugins/dir/DirectoryAccess.ts` | `currentPath()` 与 `list()`，不出现 Node 文件系统类型 |
| Adapter | `plugins/dir/NodeDirectory.ts` | 把 Node `Dirent` 转成 `{name, directory}` 记录 |
| Adaptee | `node:fs.readdirSync`、`process.cwd()` | 真实的进程目录与直接子项 |

`DirCommand` 只依赖 `DirectoryAccess`，因此测试可以用替身覆盖混合目录、空目录、隐藏项、读取失败
和排序稳定性；另有一条测试用真实临时目录与 `NodeDirectory` 组合运行。排序在命令里做（目录组在前、
组内按名字升序、`[DIR]`/`[FILE]` 后接两个空格），空目录输出 `(empty directory)`，
读取异常统一转成 `error: cannot read directory: <path>`。

**符号链接等特殊项**：`NodeDirectory` 用 `entry.isDirectory()` 判定，符号链接本身既不是目录也不是
普通文件，因此按 `[FILE]` 显示、不跟随其目标；`entries` 顺序取自 `readdirSync`，由命令排序后输出，
故同一目录内容下输出稳定。`dir` 不读 SVG、不调用
`Editor`，未 `init` 也可用，执行成功或失败都不改文档、dirty 状态与 undo/redo 历史，也不改变进程当前目录。

## 指标

`docs/metrics/` 覆盖 `todo.md` 第 7 节交付物第 4 项（指标按 CLI 范围计算，VSCode 扩展单独列出、
不混入 CLI 重构增量；依赖包与构建产物排除）。`docs/metrics/collect.mjs` 从 git 历史生成 `docs/metrics/metrics.md`（行数按内核/装配处/插件三类拆分，
圈复杂度为「每函数 1 + 判定点」），数字由脚本产出而非手填：

```bash
node docs/metrics/collect.mjs final HEAD        # 写 docs/metrics/metrics.md
node docs/metrics/collect.mjs final HEAD --stdout
```

当前结果（`final → HEAD`）：内核 35→47 文件、1084→1182 行、复杂度 419→474；
装配处 1→4 文件、29→186 行；插件 0→17 文件、0→411 行；合计 1113→1779 行、复杂度 432→755。
内核行数增加主要来自两个扩展点接口与 `AttributeRuntime`/`DocumentView` 的实现，
而不是按名字枚举；逐文件增量见 `docs/metrics/metrics.md`。
