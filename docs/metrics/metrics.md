# CLI 指标（final → 2b821cf）

由 `node docs/metrics/collect.mjs final 2b821cf` 生成，禁止手填。统计范围仅 CLI（`src/`），
不含 VSCode 扩展、依赖包与构建产物。行数 = 非空且非注释行；复杂度 = 每个函数 1 + 判定点之和。

| 类别 | 文件(final) | 文件(2b821cf) | 行(final) | 行(2b821cf) | Δ行 | 复杂度(final) | 复杂度(2b821cf) | Δ复杂度 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 内核 kernel | 35 | 47 | 1084 | 1182 | +98 | 419 | 474 | +55 |
| 装配 assembly | 1 | 4 | 29 | 186 | +157 | 13 | 114 | +101 |
| 插件 plugins | 0 | 17 | 0 | 411 | +411 | 0 | 167 | +167 |
| **合计** | 36 | 68 | 1113 | 1779 | +666 | 432 | 755 | +323 |

## 2b821cf 文件清单与职责

| 文件 | 类别 | 职责 | 行 | 复杂度 | 函数 | 最复杂函数 |
| --- | --- | --- | --- | --- | --- | --- |
| `src/host/PluginLoader.ts` | assembly | 加载器：解析、staged 校验、回滚 | 100 | 78 | 19 | 23 |
| `src/cli/Main.ts` | assembly | 组合根与两种装配方式的入口 | 62 | 32 | 4 | 28 |
| `src/host/DefaultCommands.ts` | assembly | 内置命令装配 | 15 | 2 | 1 | 2 |
| `src/host/DefaultShapes.ts` | assembly | 内置图形装配 | 9 | 2 | 2 | 1 |
| `src/infrastructure/SvgCodec.ts` | kernel | SVG 解码与编码（saxes） | 100 | 57 | 20 | 18 |
| `src/model/Canvas.ts` | kernel | 画布：查找、归属、顺序与分组解组 | 94 | 47 | 26 | 10 |
| `src/model/Shape.ts` | kernel | 图元抽象：属性、样式、几何与多态显示 | 87 | 47 | 23 | 8 |
| `src/application/Editor.ts` | kernel | 会话编排、历史边界与保存基线 | 83 | 20 | 15 | 3 |
| `src/model/Group.ts` | kernel | 容器：子节点、解组钩子 | 65 | 34 | 18 | 9 |
| `src/model/GeometricShape.ts` | kernel | 矩形/圆/椭圆共用几何校验与变换 | 55 | 20 | 14 | 3 |
| `src/application/DocumentView.ts` | kernel | 结构树渲染、标签合并与 show 描述 | 54 | 31 | 14 | 7 |
| `src/model/Transform.ts` | kernel | 不可变平移/等比缩放组合 | 51 | 19 | 8 | 10 |
| `src/application/AttributeRuntime.ts` | kernel | 处理器注册、解析、冲突校验与合并 | 46 | 39 | 12 | 15 |
| `src/application/History.ts` | kernel | 撤销重做双栈与 I/O 屏障 | 42 | 9 | 6 | 2 |
| `src/model/ShapeFactory.ts` | kernel | 图形注册表：按类型名创建与读回 | 40 | 26 | 9 | 11 |
| `src/commands/SetCommand.ts` | kernel | set 命令：处理器优先、默认规则兜底 | 28 | 8 | 6 | 2 |
| `src/cli/CommandRegistry.ts` | kernel | 命令注册表与 help | 27 | 17 | 6 | 9 |
| `src/infrastructure/FileDocumentStore.ts` | kernel | DocumentStore 的文件系统实现 | 27 | 7 | 3 | 4 |
| `src/application/EditCommand.ts` | kernel | 草稿事务与前后快照 | 25 | 7 | 4 | 2 |
| `src/model/Numbers.ts` | kernel | 数值解析与校验 | 25 | 9 | 5 | 2 |
| `src/cli/Tokenizer.ts` | kernel | 命令分词（引号、注释） | 24 | 13 | 1 | 13 |
| `src/model/Text.ts` | kernel | 文本元素 | 24 | 8 | 7 | 2 |
| `src/cli/CliSession.ts` | kernel | 逐行执行与错误格式化 | 19 | 6 | 3 | 3 |
| `src/cli/Arguments.ts` | kernel | 参数个数校验与取值 | 16 | 11 | 8 | 3 |
| `src/commands/CreateCommand.ts` | kernel | create | 16 | 3 | 2 | 2 |
| `src/model/Line.ts` | kernel | 直线 | 16 | 3 | 3 | 1 |
| `src/model/Rect.ts` | kernel | 矩形 | 16 | 3 | 3 | 1 |
| `src/infrastructure/XmlElement.ts` | kernel | XML 元素中间表示 | 14 | 8 | 8 | 1 |
| `src/model/Ellipse.ts` | kernel | 椭圆 | 13 | 2 | 2 | 1 |
| `src/commands/GroupCommand.ts` | kernel | group | 12 | 2 | 2 | 1 |
| `src/model/Circle.ts` | kernel | 圆 | 12 | 2 | 2 | 1 |
| `src/application/TreeDecorator.ts` | kernel | 树标签扩展点接口与行键 | 10 | 1 | 1 | 1 |
| `src/commands/AddToCommand.ts` | kernel | addto | 10 | 2 | 2 | 1 |
| `src/commands/BackCommand.ts` | kernel | back | 10 | 2 | 2 | 1 |
| `src/commands/DeleteCommand.ts` | kernel | delete | 10 | 2 | 2 | 1 |
| `src/commands/FrontCommand.ts` | kernel | front | 10 | 2 | 2 | 1 |
| `src/commands/MoveCommand.ts` | kernel | move | 10 | 2 | 2 | 1 |
| `src/commands/ScaleCommand.ts` | kernel | scale | 10 | 2 | 2 | 1 |
| `src/application/AttributeHandler.ts` | kernel | 属性语义扩展点接口 | 9 | 0 | 0 | 0 |
| `src/commands/UngroupCommand.ts` | kernel | ungroup | 9 | 2 | 2 | 1 |
| `src/model/ShapeProvider.ts` | kernel | 图形提供者接口 | 9 | 0 | 0 | 0 |
| `src/application/AttributeTarget.ts` | kernel | 属性处理器可见的冻结视图与唯一写入通道 | 8 | 0 | 0 | 0 |
| `src/cli/Command.ts` | kernel | 命令扩展点接口 | 8 | 0 | 0 | 0 |
| `src/application/TreeLine.ts` | kernel | 结构快照的一行 | 7 | 0 | 0 | 0 |
| `src/application/TreeOverview.ts` | kernel | 装饰器可见的结构快照 | 7 | 0 | 0 | 0 |
| `src/application/DocumentStore.ts` | kernel | 读写抽象（依赖倒置） | 5 | 0 | 0 | 0 |
| `src/application/AttributePluginContext.ts` | kernel | 属性扩展点的窄注册端口 | 4 | 0 | 0 | 0 |
| `src/application/DecoratorPluginContext.ts` | kernel | 树标签扩展点的窄注册端口 | 4 | 0 | 0 | 0 |
| `src/cli/CommandPluginContext.ts` | kernel | 命令扩展点的窄注册端口 | 4 | 0 | 0 | 0 |
| `src/model/ShapePluginContext.ts` | kernel | 图形扩展点的窄注册端口 | 4 | 0 | 0 | 0 |
| `src/cli/Token.ts` | kernel | 分词结果 | 3 | 1 | 1 | 1 |
| `src/plugins/builtin-commands/BuiltinCommands.ts` | plugins | 17 条基础命令的注册 | 82 | 37 | 21 | 9 |
| `src/plugins/builtin-shapes/BuiltinShapes.ts` | plugins | 六种内置图形注册 | 63 | 16 | 12 | 3 |
| `src/plugins/tree-star/ModifiedStar.ts` | plugins | modified-star 树标签 | 40 | 18 | 6 | 12 |
| `src/plugins/shape-box/Box.ts` | plugins | 复合容器不变量与框体/标题公开方法 | 35 | 19 | 12 | 4 |
| `src/plugins/shape-box/BoxAttributes.ts` | plugins | box 的 fill/label 语义 | 34 | 19 | 8 | 4 |
| `src/plugins/shape-box/BoxProvider.ts` | plugins | box 创建与读回 | 28 | 8 | 4 | 3 |
| `src/plugins/stats/StatsCommand.ts` | plugins | stats 命令插件 | 24 | 11 | 3 | 6 |
| `src/plugins/builtin-shapes/BuiltinShapeProvider.ts` | plugins | 内置图形创建与读回 | 20 | 12 | 4 | 9 |
| `src/plugins/dir/DirCommand.ts` | plugins | dir 命令插件（适配器 Client） | 19 | 14 | 4 | 7 |
| `src/plugins/shape-box/BoxPlugin.ts` | plugins | box 插件入口（图形+属性+标签） | 14 | 1 | 1 | 1 |
| `src/plugins/shape-box/BoxTypeLabel.ts` | plugins | box 行的 (box) 标签 | 14 | 4 | 2 | 3 |
| `src/plugins/dir/NodeDirectory.ts` | plugins | Node 文件系统适配器 | 8 | 3 | 3 | 1 |
| `src/plugins/builtin-commands/BuiltinCommand.ts` | plugins | 命令接口适配器 | 7 | 2 | 2 | 1 |
| `src/plugins/dir/DirPlugin.ts` | plugins | dir 插件入口 | 7 | 1 | 1 | 1 |
| `src/plugins/stats/StatsPlugin.ts` | plugins | stats 插件入口 | 6 | 1 | 1 | 1 |
| `src/plugins/tree-star/TreeStarPlugin.ts` | plugins | tree-star 插件入口 | 6 | 1 | 1 | 1 |
| `src/plugins/dir/DirectoryAccess.ts` | plugins | 目录访问接口（Target） | 4 | 0 | 0 | 0 |

## 相对 final 的逐文件增量

| 文件 | 行(final) | 行(2b821cf) | Δ行 | 复杂度(final) | 复杂度(2b821cf) | Δ复杂度 |
| --- | --- | --- | --- | --- | --- | --- |
| `src/application/AttributeHandler.ts` | — | 9 | +9 | — | 0 | +0 |
| `src/application/AttributePluginContext.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/application/AttributeRuntime.ts` | — | 46 | +46 | — | 39 | +39 |
| `src/application/AttributeTarget.ts` | — | 8 | +8 | — | 0 | +0 |
| `src/application/DecoratorPluginContext.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/application/DocumentView.ts` | 23 | 54 | +31 | 10 | 31 | +21 |
| `src/application/Editor.ts` | 63 | 83 | +20 | 15 | 20 | +5 |
| `src/application/TreeDecorator.ts` | — | 10 | +10 | — | 1 | +1 |
| `src/application/TreeLine.ts` | — | 7 | +7 | — | 0 | +0 |
| `src/application/TreeOverview.ts` | — | 7 | +7 | — | 0 | +0 |
| `src/cli/CliSession.ts` | 18 | 19 | +1 | 5 | 6 | +1 |
| `src/cli/Command.ts` | — | 8 | +8 | — | 0 | +0 |
| `src/cli/CommandPluginContext.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/cli/CommandRegistry.ts` | 94 | 27 | -67 | 43 | 17 | -26 |
| `src/cli/Main.ts` | 29 | 62 | +33 | 13 | 32 | +19 |
| `src/commands/SetCommand.ts` | 10 | 28 | +18 | 2 | 8 | +6 |
| `src/host/DefaultCommands.ts` | — | 15 | +15 | — | 2 | +2 |
| `src/host/DefaultShapes.ts` | — | 9 | +9 | — | 2 | +2 |
| `src/host/PluginLoader.ts` | — | 100 | +100 | — | 78 | +78 |
| `src/infrastructure/FileDocumentStore.ts` | 27 | 27 | +0 | 6 | 7 | +1 |
| `src/infrastructure/SvgCodec.ts` | 107 | 100 | -7 | 59 | 57 | -2 |
| `src/model/Canvas.ts` | 93 | 94 | +1 | 47 | 47 | +0 |
| `src/model/Group.ts` | 64 | 65 | +1 | 33 | 34 | +1 |
| `src/model/ShapeFactory.ts` | 60 | 40 | -20 | 18 | 26 | +8 |
| `src/model/ShapePluginContext.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/model/ShapeProvider.ts` | — | 9 | +9 | — | 0 | +0 |
| `src/plugins/builtin-commands/BuiltinCommand.ts` | — | 7 | +7 | — | 2 | +2 |
| `src/plugins/builtin-commands/BuiltinCommands.ts` | — | 82 | +82 | — | 37 | +37 |
| `src/plugins/builtin-shapes/BuiltinShapeProvider.ts` | — | 20 | +20 | — | 12 | +12 |
| `src/plugins/builtin-shapes/BuiltinShapes.ts` | — | 63 | +63 | — | 16 | +16 |
| `src/plugins/dir/DirCommand.ts` | — | 19 | +19 | — | 14 | +14 |
| `src/plugins/dir/DirPlugin.ts` | — | 7 | +7 | — | 1 | +1 |
| `src/plugins/dir/DirectoryAccess.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/plugins/dir/NodeDirectory.ts` | — | 8 | +8 | — | 3 | +3 |
| `src/plugins/shape-box/Box.ts` | — | 35 | +35 | — | 19 | +19 |
| `src/plugins/shape-box/BoxAttributes.ts` | — | 34 | +34 | — | 19 | +19 |
| `src/plugins/shape-box/BoxPlugin.ts` | — | 14 | +14 | — | 1 | +1 |
| `src/plugins/shape-box/BoxProvider.ts` | — | 28 | +28 | — | 8 | +8 |
| `src/plugins/shape-box/BoxTypeLabel.ts` | — | 14 | +14 | — | 4 | +4 |
| `src/plugins/stats/StatsCommand.ts` | — | 24 | +24 | — | 11 | +11 |
| `src/plugins/stats/StatsPlugin.ts` | — | 6 | +6 | — | 1 | +1 |
| `src/plugins/tree-star/ModifiedStar.ts` | — | 40 | +40 | — | 18 | +18 |
| `src/plugins/tree-star/TreeStarPlugin.ts` | — | 6 | +6 | — | 1 | +1 |
