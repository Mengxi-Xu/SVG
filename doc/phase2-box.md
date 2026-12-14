# box 图形层与协作接口

## 当前范围

本次完成 ShapeProvider 对应的 box 图形层，不代表四个扩展点已经整体集成。
运行代码装配：npm run cli -- --box --stats --dir。
运行配置装配：npm run cli -- --config plugins.box.config.json。
演示脚本：npm run cli -- --config plugins.box.config.json examples/box.commands。
示例会在运行目录生成 flowchart-box.svg，读写文件不改变进程当前目录。

创建：create box n1 120 100 160 60 "开始"。
默认框体 fill=#4a90d9；文字位置 x+20、y+h/2+5。子部件 id 为 n1-rect 和 n1-label。
支持 in、嵌套、整体 move/scale、收编进普通分组、整体 delete 和 undo/redo。

## 扩展点与公开接口

| 代码 | 职责 |
|---|---|
| plugins/shape-box/BoxProvider.ts | create、匹配 g[data-kind=box]、恢复完整子树；读回优先级 10 |
| plugins/shape-box/BoxPlugin.ts | 默认导出插件实例，向公开 ShapePluginContext 注册 box |
| plugins/shape-box/Box.ts | 复合容器、不变量、独立快照、框体和标题公开修改方法 |

Box 在 SVG 与公开容器模型中的 type 为 g；其逻辑类型通过 instanceof Box 或 attributes()['data-kind']==='box' 判断，注册创建名称为 box，命令 label 为 box#<id>。
stats 使用 Group 抽象识别容器，无需新增 box 分支；内部 rect/text 照常计数。

## ADR：读回与不变量

安装插件时，带 data-kind=box 的 g 必须有直接子节点 Rect#<id>-rect 和 Text#<id>-label。
必要部件缺失、类型错误、放在更深层级或其他 SVG 错误均拒绝整个读入。全局重复 id 由编解码器提前拒绝。
允许包含额外子节点和嵌套 box，保留原顺序；读回失败保持原文档和 undo/redo 历史。
未安装 box 插件时沿用内置 g provider 的降级策略，子节点与普通样式保留，领域标记不保留。

通过插件覆盖 remove，拒绝删除、移出、重新分组或重排两个必要部件；允许移入或移出额外子节点。
整体删除 box 由其父容器执行，因此不影响此操作；子部件可以单独修改几何位置，本次不强制标题始终居中。
所有 CLI 编辑在现有草稿事务中执行，拒绝操作不会部分修改文档或污染撤销历史。
clone 返回真正的 Box，保留子树类型、样式和变换。

## 框架前置改动

为在解组开始之前拒绝操作，新增 Group.assertCanUngroup() 通用钩子，并由 Canvas.ungroup() 调用。
默认实现为空，Phase 1 行为不变；Box 覆盖它抛出 cannot ungroup composite shape: <id>。
这是框架前置能力，代码不枚举 box 名称。当前整体差异包含该前置改动，不能直接称为“box 接入提交内核改动为零”。
若要提供正式差异证明，应先单独提交这两个框架文件，再以另一次提交新增插件并只修改顶层 Main 装配；配置方式可用独立演示分支只新增插件与配置。插件本身不需要修改内核或既有插件。

## 与另外两位扩展点负责人的交接

AttributeHandler 命中 Box 的 fill 时调用 box.setFill(value)，命中 label 时调用 box.setLabel(value)。
这两个方法只使用私有 frame/title 字段，不公开可变字段，调用方必须在 SetCommand 的草稿事务内调用，才能保证一次 set 是一个 undo 单元。
测试已用 EditCommand 验证两方法的整体撤销重做和部分修改后抛错回滚。
当前属性处理器注册表尚未实现，所以 CLI 的 set n1 label 会按原规则报 unknown attribute；set n1 fill 仍是继承的 g 样式设置，并不代表要求的内部矩形传播，演示脚本特意不包含这两条，不能据此认定属性验收完成。
TreeDecorator 应识别领域标记或 Box，在容器行追加 (box)，由 modified-star 负责 dirty 状态；当前没有伪造标签或在渲染器增加分支。
当前 tree 通过已有 describe 显示 box#<id>，后续标签负责人应统一 g#<id> (box) 的最终展示契约。

## 验证

npm test：严格编译与 105 项测试全部通过，新增 box 测试 9 项。
覆盖模板和非法参数、嵌套及整体变换、派生 id 全局冲突、结构保护、解组拒绝、普通分组与 box 组合、SVG 往返与降级、损坏读入不改原文档、属性方法事务以及实际进程双装配一致性。
--box、--stats、--dir 的代码装配顺序与 plugins.box.config.json 一致。
默认未启用 box 时仍报 unknown shape type，原有 final 基线输出比较仍通过。
尚未覆盖完整 Phase 1 §6.1 B 的属性及标签效果，需在另外两个扩展点接入后补齐该会话。
