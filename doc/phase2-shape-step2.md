# Phase 2 第二次提交：ShapeProvider 与六种内置图形

第一次提交 2195710 已完成 Command 基础与 stats；本次实现图形扩展的框架基础，不代表 box 或 Phase 2 全部验收完成。

## 扩展点清单

| 接口 | 职责 | 调用位置 | 实现 | 缺省行为 | 违反契约 |
|---|---|---|---|---|---|
| src/model/ShapeProvider.ts | 定义创建参数、help 文案、SVG 匹配及子树恢复 | ShapeFactory.create、ShapeFactory.restore；上层 CreateCommand.apply、SvgCodec.restore | builtin-shapes 的六个 BuiltinShapeProvider 实例 | 核心空注册表不认识任何类型；DefaultShapes.create 注册六种内置能力，CLI 默认行为不变 | 非法注册 invalid shape provider registration；重名 duplicate registration: shapes/<type>；无匹配 unknown shape type；读回同优先级冲突 ambiguous shape providers；返回错误对象或 id 为 invalid shape provider result |
| src/model/ShapePluginContext.ts | 暴露 registerShape 注册能力 | BuiltinShapes.activate | DefaultShapes 将端口连接到工厂注册方法 | 不激活就没有相关注册 | 底层注册表拒绝非法或重名 provider |

以上错误经 CliSession 格式化为 error: 开头的信息；失败之后会话可以继续使用。

## 架构与依赖注入

ShapeFactory 只依赖 Shape 和 ShapeProvider，不导入任何具体图形、插件或宿主。
原工厂中的六种构造规则迁移到 src/plugins/builtin-shapes；图形类仍是现有公开领域模型，便于其他插件复用。
BuiltinShapes 默认导出插件实例，activate 仅依赖公开注册端口；package.json 声明 contributes.shapes。
DefaultShapes 是组合根。Main 将同一个工厂注入 SvgCodec 与 DefaultCommands，后者传给内置 create 命令。
create 的图形帮助由工厂汇总 provider.syntax，追加图形时不再修改内置命令的帮助清单。

为了避免内核通过默认构造函数偷偷依赖内置插件，直接 new ShapeFactory() 得到空注册表。
直接使用 CreateCommand、SvgCodec、FileDocumentStore 的调用方需要显式装配依赖；本次同步更新原测试的依赖构造，保留其业务断言。
用户通过原来的 CLI 入口运行，不需要改变操作。

代码装配示例（相对路径以宿主源文件为基准）：

```ts
const factory = DefaultShapes.create();
factory.register(new MyShapeProvider());
const editor = new Editor(new FileDocumentStore(new SvgCodec(factory)));
const registry = DefaultCommands.create(editor, [], factory);
const session = new CliSession(editor, registry);
```

## ADR：读回选择、完整子树与降级

Provider.matches(tag, attributes) 必须只读。候选按 readPriority 降序，最高优先级相同则明确拒绝，避免插件加载顺序隐式决定解释方式。
内置 provider 的优先级为 0；后续 box 可用更高优先级匹配 g[data-kind=box]，完整校验必要子部件后返回复合对象。
SvgCodec 在恢复图形前先完成 XML 全局重复 id 检查，递归恢复子节点，再将完整 children 交给 provider.restore；由 provider 决定如何组装和校验子部件。
普通图形包含子节点时明确报错。处理器抛错不会尝试另一个 provider；失败读入不会替换原文档和历史。
缺少复合插件时，内置 g 恢复器忽略 data-kind 领域标记，保留容器 id、普通属性和所有子节点，降级为普通分组。再次保存不保留这个领域标记，避免把降级后的对象伪装成完整复合图形。
重复 id 始终拒绝；未知元素仍报错，不做任意元素降级。
创建结果经工厂校验 id 和新增子树内部重复 id，再交由 Canvas 的全局 id 检查；CreateCommand 仍在既有事务草稿上运行，失败不提交文档或撤销历史。

## 验证

npm test：严格编译与 87 项测试通过（原 79 项全部保留，新增 8 项）。
新增测试覆盖空注册表、六种内置图形激活、自定义图形创建与动态帮助、undo/redo、SVG 往返、禁用行为、重复注册、读回匹配优先级及冲突、分组降级、创建和读入失败时的历史保持。
自定义 TileProvider 作为测试插件，仅依赖公开模型和接口；不需要修改工厂或编解码器。
上次保存的 final 会话基线仍逐字节通过。git diff --check 应无错误。

## 剩余工作与协作边界

第三次计划完成 dir、文件系统适配器以及配置装配。配置加载器的四类错误、清单校验和激活注册回滚仍未实现。
box 尚未实现；其 fill/label、类型标签与不变量保护需要与 AttributeHandler、TreeDecorator 负责人协作。当前完整子树恢复和优先级机制为其提供接入点。
新增插件不改内核的独立提交演示、全部双装配验收会话、metrics 脚本与最终交付仍须补齐。
本次建议提交标题：feat: add shape provider extension and migrate builtin shapes。

```plantuml
@startuml
package model {
  class ShapeFactory
  interface ShapeProvider
  abstract class Shape
}
package "plugins/builtin-shapes" {
  class BuiltinShapeProvider
  class BuiltinShapes
}
class DefaultShapes
class Main
class SvgCodec
class CreateCommand
ShapeFactory --> ShapeProvider
ShapeProvider --> Shape
BuiltinShapeProvider ..|> ShapeProvider
BuiltinShapes --> BuiltinShapeProvider
DefaultShapes --> BuiltinShapes
DefaultShapes --> ShapeFactory
Main --> DefaultShapes
SvgCodec --> ShapeFactory
CreateCommand --> ShapeFactory
@enduml
```
