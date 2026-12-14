# CLI 指标（final → HEAD）

由 `node docs/metrics/collect.mjs final HEAD` 生成，禁止手填。统计范围仅 CLI（`src/`），
不含 VSCode 扩展、依赖包与构建产物。行数 = 非空且非注释行；复杂度 = 每个函数 1 + 判定点之和。

| 类别 | 文件(final) | 文件(HEAD) | 行(final) | 行(HEAD) | Δ行 | 复杂度(final) | 复杂度(HEAD) | Δ复杂度 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 内核 kernel | 35 | 39 | 1084 | 1018 | -66 | 419 | 402 | -17 |
| 装配 assembly | 1 | 4 | 29 | 148 | +119 | 13 | 88 | +75 |
| 插件 plugins | 0 | 13 | 0 | 306 | +306 | 0 | 125 | +125 |
| **合计** | 36 | 56 | 1113 | 1472 | +359 | 432 | 615 | +183 |

## HEAD 文件清单与职责

| 文件 | 类别 | 行 | 复杂度 | 函数 | 最复杂函数 |
| --- | --- | --- | --- | --- | --- |
| `src/host/PluginLoader.ts` | assembly | 70 | 56 | 13 | 20 |
| `src/cli/Main.ts` | assembly | 56 | 28 | 3 | 25 |
| `src/host/DefaultCommands.ts` | assembly | 13 | 2 | 1 | 2 |
| `src/host/DefaultShapes.ts` | assembly | 9 | 2 | 2 | 1 |
| `src/infrastructure/SvgCodec.ts` | kernel | 100 | 57 | 20 | 18 |
| `src/model/Canvas.ts` | kernel | 94 | 47 | 26 | 10 |
| `src/model/Shape.ts` | kernel | 87 | 47 | 23 | 8 |
| `src/model/Group.ts` | kernel | 65 | 34 | 18 | 9 |
| `src/application/Editor.ts` | kernel | 63 | 15 | 11 | 3 |
| `src/model/GeometricShape.ts` | kernel | 55 | 20 | 14 | 3 |
| `src/model/Transform.ts` | kernel | 51 | 19 | 8 | 10 |
| `src/application/History.ts` | kernel | 42 | 9 | 6 | 2 |
| `src/model/ShapeFactory.ts` | kernel | 40 | 26 | 9 | 11 |
| `src/cli/CommandRegistry.ts` | kernel | 27 | 17 | 6 | 9 |
| `src/infrastructure/FileDocumentStore.ts` | kernel | 27 | 7 | 3 | 4 |
| `src/application/EditCommand.ts` | kernel | 25 | 7 | 4 | 2 |
| `src/model/Numbers.ts` | kernel | 25 | 9 | 5 | 2 |
| `src/cli/Tokenizer.ts` | kernel | 24 | 13 | 1 | 13 |
| `src/model/Text.ts` | kernel | 24 | 8 | 7 | 2 |
| `src/application/DocumentView.ts` | kernel | 23 | 10 | 5 | 3 |
| `src/cli/CliSession.ts` | kernel | 19 | 6 | 3 | 3 |
| `src/cli/Arguments.ts` | kernel | 16 | 11 | 8 | 3 |
| `src/commands/CreateCommand.ts` | kernel | 16 | 3 | 2 | 2 |
| `src/model/Line.ts` | kernel | 16 | 3 | 3 | 1 |
| `src/model/Rect.ts` | kernel | 16 | 3 | 3 | 1 |
| `src/infrastructure/XmlElement.ts` | kernel | 14 | 8 | 8 | 1 |
| `src/model/Ellipse.ts` | kernel | 13 | 2 | 2 | 1 |
| `src/commands/GroupCommand.ts` | kernel | 12 | 2 | 2 | 1 |
| `src/model/Circle.ts` | kernel | 12 | 2 | 2 | 1 |
| `src/commands/AddToCommand.ts` | kernel | 10 | 2 | 2 | 1 |
| `src/commands/BackCommand.ts` | kernel | 10 | 2 | 2 | 1 |
| `src/commands/DeleteCommand.ts` | kernel | 10 | 2 | 2 | 1 |
| `src/commands/FrontCommand.ts` | kernel | 10 | 2 | 2 | 1 |
| `src/commands/MoveCommand.ts` | kernel | 10 | 2 | 2 | 1 |
| `src/commands/ScaleCommand.ts` | kernel | 10 | 2 | 2 | 1 |
| `src/commands/SetCommand.ts` | kernel | 10 | 2 | 2 | 1 |
| `src/commands/UngroupCommand.ts` | kernel | 9 | 2 | 2 | 1 |
| `src/model/ShapeProvider.ts` | kernel | 9 | 0 | 0 | 0 |
| `src/cli/Command.ts` | kernel | 8 | 0 | 0 | 0 |
| `src/application/DocumentStore.ts` | kernel | 5 | 0 | 0 | 0 |
| `src/cli/CommandPluginContext.ts` | kernel | 4 | 0 | 0 | 0 |
| `src/model/ShapePluginContext.ts` | kernel | 4 | 0 | 0 | 0 |
| `src/cli/Token.ts` | kernel | 3 | 1 | 1 | 1 |
| `src/plugins/builtin-commands/BuiltinCommands.ts` | plugins | 79 | 37 | 21 | 9 |
| `src/plugins/builtin-shapes/BuiltinShapes.ts` | plugins | 63 | 16 | 12 | 3 |
| `src/plugins/shape-box/Box.ts` | plugins | 35 | 19 | 12 | 4 |
| `src/plugins/shape-box/BoxProvider.ts` | plugins | 28 | 8 | 4 | 3 |
| `src/plugins/stats/StatsCommand.ts` | plugins | 24 | 11 | 3 | 6 |
| `src/plugins/builtin-shapes/BuiltinShapeProvider.ts` | plugins | 20 | 12 | 4 | 9 |
| `src/plugins/dir/DirCommand.ts` | plugins | 19 | 14 | 4 | 7 |
| `src/plugins/dir/NodeDirectory.ts` | plugins | 8 | 3 | 3 | 1 |
| `src/plugins/builtin-commands/BuiltinCommand.ts` | plugins | 7 | 2 | 2 | 1 |
| `src/plugins/dir/DirPlugin.ts` | plugins | 7 | 1 | 1 | 1 |
| `src/plugins/shape-box/BoxPlugin.ts` | plugins | 6 | 1 | 1 | 1 |
| `src/plugins/stats/StatsPlugin.ts` | plugins | 6 | 1 | 1 | 1 |
| `src/plugins/dir/DirectoryAccess.ts` | plugins | 4 | 0 | 0 | 0 |

## 相对 final 的逐文件增量

| 文件 | 行(final) | 行(HEAD) | Δ行 | 复杂度(final) | 复杂度(HEAD) | Δ复杂度 |
| --- | --- | --- | --- | --- | --- | --- |
| `src/cli/CliSession.ts` | 18 | 19 | +1 | 5 | 6 | +1 |
| `src/cli/Command.ts` | — | 8 | +8 | — | 0 | +0 |
| `src/cli/CommandPluginContext.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/cli/CommandRegistry.ts` | 94 | 27 | -67 | 43 | 17 | -26 |
| `src/cli/Main.ts` | 29 | 56 | +27 | 13 | 28 | +15 |
| `src/host/DefaultCommands.ts` | — | 13 | +13 | — | 2 | +2 |
| `src/host/DefaultShapes.ts` | — | 9 | +9 | — | 2 | +2 |
| `src/host/PluginLoader.ts` | — | 70 | +70 | — | 56 | +56 |
| `src/infrastructure/FileDocumentStore.ts` | 27 | 27 | +0 | 6 | 7 | +1 |
| `src/infrastructure/SvgCodec.ts` | 107 | 100 | -7 | 59 | 57 | -2 |
| `src/model/Canvas.ts` | 93 | 94 | +1 | 47 | 47 | +0 |
| `src/model/Group.ts` | 64 | 65 | +1 | 33 | 34 | +1 |
| `src/model/ShapeFactory.ts` | 60 | 40 | -20 | 18 | 26 | +8 |
| `src/model/ShapePluginContext.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/model/ShapeProvider.ts` | — | 9 | +9 | — | 0 | +0 |
| `src/plugins/builtin-commands/BuiltinCommand.ts` | — | 7 | +7 | — | 2 | +2 |
| `src/plugins/builtin-commands/BuiltinCommands.ts` | — | 79 | +79 | — | 37 | +37 |
| `src/plugins/builtin-shapes/BuiltinShapeProvider.ts` | — | 20 | +20 | — | 12 | +12 |
| `src/plugins/builtin-shapes/BuiltinShapes.ts` | — | 63 | +63 | — | 16 | +16 |
| `src/plugins/dir/DirCommand.ts` | — | 19 | +19 | — | 14 | +14 |
| `src/plugins/dir/DirPlugin.ts` | — | 7 | +7 | — | 1 | +1 |
| `src/plugins/dir/DirectoryAccess.ts` | — | 4 | +4 | — | 0 | +0 |
| `src/plugins/dir/NodeDirectory.ts` | — | 8 | +8 | — | 3 | +3 |
| `src/plugins/shape-box/Box.ts` | — | 35 | +35 | — | 19 | +19 |
| `src/plugins/shape-box/BoxPlugin.ts` | — | 6 | +6 | — | 1 | +1 |
| `src/plugins/shape-box/BoxProvider.ts` | — | 28 | +28 | — | 8 | +8 |
| `src/plugins/stats/StatsCommand.ts` | — | 24 | +24 | — | 11 | +11 |
| `src/plugins/stats/StatsPlugin.ts` | — | 6 | +6 | — | 1 | +1 |
