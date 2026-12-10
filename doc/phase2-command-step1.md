# Phase 2 第一次提交：Command 扩展点与 stats

本次只交付命令扩展点的第一阶段，不代表第二部分整体完成。

## 三次提交安排

1. Command 接口、注册分发、内置命令迁移及 stats 插件（本次）。
2. ShapeProvider 接口、六种图形注册、创建及 SVG 读回接入。
3. dir、文件系统适配器、代码和配置双装配及验收证据。

box 同时依赖 AttributeHandler 和 TreeDecorator，需要与其他负责人协作。双装配的完整清单校验、激活事务回滚和 metrics 尚未完成，不能据此认定 Phase 2 已全部验收。

## 扩展点清单（当前范围）

| 接口 | 职责与调用位置 | 实现 | 禁用行为 | 契约错误 |
|---|---|---|---|---|
| src/cli/Command.ts: Command | CommandRegistry.execute 分发，插件提供名称、参数校验、help 文案、文档前置条件 | BuiltinCommand、StatsCommand | 不注册 stats 时 help 不列出，执行返回 error: unknown command: stats；默认保留 Phase 1 命令 | 重名拒绝：error: duplicate registration: commands/<name>；非法对象拒绝：error: invalid command registration；执行错误由 CliSession 格式化 |

CommandPluginContext 是插件公开注册端口；StatsPlugin 默认导出实例，通过 activate 注册命令，不依赖宿主或内置命令表。package.json 提供 contributes.commands，后续配置加载器再接入清单验证。

## 使用与验证

安装：npm ci；测试：npm test。

默认兼容入口：npm run cli。

代码装配演示：npm run cli -- --stats。依次输入 init、stats、help。

也可在组合根调用 DefaultCommands.create(editor, [new StatsCommand()])。
stats 插件可独立测试：构建后运行 node --test tests/command-plugins.test.mjs。
不传 --stats 时沿用 Phase 1 的 help 和输出；当前尚未提供 --config。

## ADR：命令分发与历史

命令接口与撤销用的 EditCommand 分开：前者是 CLI 入口，后者是文档编辑事务。
注册表仅依赖 Command，不导入具体实现；是否需要文档由 requiresDocument 声明，避免内核按命令名称维护例外名单。
内置命令通过 BuiltinCommand 实例适配原有逻辑，顺序和语法不变。
DefaultCommands 为宿主组合根；CliSession 保留默认构造方式以兼容既有调用，也支持注入空注册表或定制注册表；Main 是 CLI 启动装配处。
stats 使用 Editor.snapshot 的隔离视图，不调用 execute、undo、redo 或文档边界操作，不进入撤销历史。
遍历按子节点顺序深度优先，Map 保留类型首次出现顺序；Group（包括其复合容器子类）计为容器，根 Canvas 不计入。
后续 box 应沿用当前 Canvas.container 所要求的 Group 容器抽象；若改变容器公开协议，需同步协商，不得靠在 stats 中硬编码 box 名称补丁。
处理器执行期间抛错只由会话统一报错，不进行默认重试；编辑插件必须调用 Editor.execute 获得现有事务保护。

## 本次验证结果

- TypeScript 严格编译及完整测试通过：79 项（Phase 1 原有 71 项，新增 8 项）。
- 从 final 标签提取源代码并单独编译，与本次默认 CLI 执行同一份 25 条命令输入，输出 2499 字节逐字节相同。
- 输入及基线输出保存在 doc/transcript/command-step1-baseline.txt 和 command-step1-baseline.expected.txt，回归测试直接比较字节。
- 此会话覆盖 help、六类图形、嵌套、修改、撤销重做及错误输出；不是作业要求的全部 Phase 1 和 box 双装配验收会话。
- 建议提交标题：feat: add command extension point and standalone stats plugin。

## 当前依赖关系

下图描述本次 Command 相关模块；ShapeFactory 与其他扩展点仍保持 Phase 1 状态。

```plantuml
@startuml
package "cli (Command / Arguments / Registry)" as cli
package "application (Editor / EditCommand)" as application
package "model" as model
package "plugins/builtin-commands" as builtin
package "plugins/stats" as stats
package "host/DefaultCommands" as host
package "CliSession / Main (entry assembly)" as entry
cli --> application
cli --> model
builtin --> cli
builtin --> application
builtin --> model
stats --> cli
stats --> application
stats --> model
host --> cli
host --> builtin
entry --> host
entry --> stats : Main --stats
application --> model
@enduml
```
