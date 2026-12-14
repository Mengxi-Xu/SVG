# box 属性语义与树标签（TreeDecorator / AttributeHandler）

本次把两个此前只有图形层的扩展点接进内核：`AttributeHandler` 赋予 `box` 的 `fill`/`label` 语义，
`TreeDecorator` 让 `modified-star` 与 `(box)` 两个标签并存。完整清单见
[extension-points.md](extension-points.md)。

## 运行

```bash
npm ci && npm test                       # 严格编译 + 117 项测试
npm run cli -- --star --box --stats --dir                       # 方式 A：组合根装配
npm run cli -- --config plugins.all.config.json                 # 方式 B：配置装配
npm run cli -- --star --box < examples/box-attributes.commands  # 演示会话
npm run cli                                     # 不装任何可选插件：Phase 1 行为
```

`plugins.config.json` / `plugins.box.config.json` 保留前三次提交的最小插件集，用于对照既有双装配；
`plugins.all.config.json` 装配四个扩展点全部实现。

## 属性语义

| 命令 | 含义 | 实际修改 |
| --- | --- | --- |
| `set n1 fill red` | 框体填充 | `rect#n1-rect` 的 `fill` |
| `set n1 label "处理数据 v2"` | 框体标题 | `text#n1-label` 的文本；引号可选，去一层成对双引号 |
| `set n1 x 5` | 结构性 | 拒绝：`error: box n1: 'x' is structural, use move/scale or edit n1-rect` |
| `set n1 opacity 0.5` | 未定义 | `error: unknown attribute: opacity`（与 Phase 1 一致） |
| `set r1 fill red` | 普通矩形 | 原规则，不经过处理器 |

`show n1` 追加处理器的展示行：`fill=<框体填充>`、`label=<JSON 文本>`，值取自内部子部件，
因此重新读入的 box 也能直接看到真实状态。

## 树标签

```text
svg (800x600) *
└── g#flowchart *
    ├── g#n1 (box) *
    │   ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9 *
    │   └── text#n1-label (140,135) "开始处理" *
    └── line#arrow1 (280,130) -> (520,130) *
```

- `(box)` 由 `data-kind="box"` 推导，标签实例无状态；未装 `shape-box` 时不会出现。
- `modified-star` 的基线是「上次 `init/read/save/resize` 时的内容签名」，状态存放在实例字段；
  祖先容器行与根行只表示「子树里有未保存变化」。
- 同一行的多个标签按 `order` 升序、同序按 `name` 升序，用一个空格连接。`box-type-label`
  取 `order=5`、`modified-star` 取 `order=10`，所以类型标注紧跟名字、dirty 星在行尾：`g#n1 (box) *`。

## 验证证据

| 验收项 | 证据 |
| --- | --- |
| 一条 `set` 一个 undo 单元 | `tests/extension-points.test.mjs`：两次 `set` 两次独立 `undo`，互不连带 |
| `undo`/`redo` 恢复前后值 | 同上，以及 `examples/box-attributes.commands` 的两次 `undo` + 两次 `redo` |
| 无处理器时原有行为 | 同文件：`set r fill red` 成功、`set r opacity` 报 unknown attribute |
| 处理器部分修改后抛错 | 同文件：先 `apply` 再抛错，`tree` 不变且 `redo` 分支仍在 |
| 多处理器冲突 | 同文件：同 `order` 相交 `scope` 被 `ambiguous attribute handlers` 拒绝；不同 `order` 按序命中 |
| 注册/调用/reset | 同文件：`editor.treeDecorators` 顺序、`save` 后 `*` 消失、`undo` 回到保存点 |
| 清单不一致与回滚 | 同文件：`plugin manifest mismatch`、`plugin failed to activate`、`duplicate registration: decorators/...` 后均无残留 |
| 禁用时 Phase 1 基线 | `tests/command-plugins.test.mjs` 逐字节比对 `doc/transcript/command-step1-baseline.expected.txt` |
| 双装配一致 | `tests/extension-points.test.mjs` 用子进程比较方式 A 与方式 B 的整段输出 |

实际运行（`--star --box --stats --dir` 与 `--config plugins.all.config.json` 输出 diff 为空）：

```text
svg (800x600) *
└── g#n2 * (box)
    ├── rect#n2-rect x=520 y=100 w=160 h=60 fill=#f5a623 *
    └── text#n2-label (540,135) "处理数据 v2" *
box#n2  parent=g#flowchart
  data-kind=box
  fill=#f5a623
  label="处理数据 v2"
rect: 2  text: 2  line: 1  (total 5, containers 3)
```

## 尚未完成

- VSCode 扩展（`todo.md` 第一部分）未开始；本文与指标只覆盖 CLI。
- `box` 的 `scale` 后标题不自动居中（沿用图形层决定），本次未改。
- 方式 B 中 `contributes` 的校验时机是 `activate` 返回后、提交前（ADR-4）；插件内部新增私有辅助类
  但未新增注册名时不需要改清单。
