# Phase 2 第三部分：dir 与双装配基础

## 使用

安装并验证：npm ci、npm test。

代码装配入口：npm run cli -- --stats --dir。

配置装配入口：npm run cli -- --config plugins.config.json。

两者均启用 stats、dir，注册顺序相同。默认 npm run cli 不加载这两个可选插件，仍保留 Phase 1 行为。
--stats 与 --dir 可分别使用；--config 不能和它们混用，避免不明确的重复装配。两种入口均可在选项之后接命令脚本路径。
配置文件路径相对于进程当前目录；配置内的相对模块路径相对于配置文件目录。包名通过 Node createRequire.resolve 解析。
构建脚本将插件 package.json 复制到 dist 对应目录，main 指向编译后的插件默认导出。插件 options 原样传给 activate(context, options)。

## dir 接口与适配器模式

| 角色 | 代码 | 职责 |
|---|---|---|
| Client | plugins/dir/DirCommand.ts | 验证无参数、排序并格式化目录结果 |
| Target | plugins/dir/DirectoryAccess.ts | currentPath 与 list，不依赖 Node 文件系统类型 |
| Adapter | plugins/dir/NodeDirectory.ts | 将 Node Dirent 转成 name/directory 记录 |
| Adaptee | node:fs.readdirSync、process.cwd | 提供真实进程目录与直接子项 |

DirPlugin 为独立插件包，默认导出类实例。DirCommand 只依赖 DirectoryAccess，不读取 SVG，不调用 Editor，未初始化文档也可执行。
目录优先，各组按 JavaScript 字符串码元升序排列，不依赖 locale；隐藏项保留，不递归，不跟随符号链接。符号链接和其他非目录条目显示为 FILE（不表示其目标是普通文件）。
空目录输出 (empty directory)，读取失败统一输出 error: cannot read directory: <path>，会话仍可继续。参数错误输出 error: usage: dir。

## ADR：暂存注册与清单验证

宿主 PluginLoader.activate 是代码和配置装配的共同路径。先将已有注册复制到验证用注册表，插件注册仅进入暂存表；activate 完成后比较 contributes 的类别和名称集合，全部通过才提交。
失败时不提交该插件的任何命令或图形，保留此前成功的插件，继续加载后面的插件。重复注册立刻拒绝；关闭注册窗口后再调用上下文也会报错。
此事务只保证注册表回滚，不撤销第三方插件自行执行的外部副作用；插件应在 activate 中仅完成注册准备。
清单比较包含 shapes、commands、decorators、attributes 四类，缺省为空。当前宿主只实现 registerCommand 和 registerShape，因此非空 decorators/attributes 声明会被判为不匹配，不能视为已经实现另外两个扩展点。
顶层模块解析失败输出 plugin not found；模块存在但动态求值或依赖失败输出 plugin failed to activate，避免误报顶层模块不存在。
配置语法或结构错误输出 error: invalid plugin config，继续以默认能力启动；enabled:false 完全跳过。

## 验证结果

严格编译与 96 项测试通过；本次新增 9 项。
dir 包含混合目录文件、隐藏项、空目录、读取失败、参数错误、稳定排序、文档前置条件及 undo/redo 保持验证，并与真实文件系统适配器组合测试。
真实目录固定不变，代码和配置两种进程入口输出以字节比较，日志仅保存在父进程内存，不在被列举目录产生输出文件。
加载器覆盖四类失败路径、重复注册、命令与图形联合回滚、options 传递、相对路径和配置错误；失败后仍保留默认能力并继续加载。
此前 final 基线输出对比仍通过。

## 当前交付边界

本次完成 dir 和你负责的两类扩展的双装配基础。尚不代表整个第二部分验收完成：box、AttributeHandler、TreeDecorator、四类注册的完整宿主集成、完整作业会话、自动 metrics 及最终 p2 交付仍需完成。
本次包含加载器基础建设及注册表 entries API，因此不能拿本次整体差异声称“新增 dir 时内核零改动”。应在框架稳定后另做仅新增插件的独立演示提交，提供要求的差异证据。
第二次 ShapeProvider 改动已作为独立提交 088b322 保存；本次仅包含第三部分增量，保留三次独立提交记录。
建议本次提交标题：feat: add dir adapter and transactional plugin loading。
