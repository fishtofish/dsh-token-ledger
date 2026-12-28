# 发布与上架清单

本文记录把 `@fishtofish/dsh-token-ledger` 发布到 GitHub、npm 和 DSH 插件市场的步骤与当前发布信息。

## 当前发布信息

| 项目 | 值 |
|---|---|
| npm 包名 | `@fishtofish/dsh-token-ledger` |
| 当前版本 | `1.5.0` |
| GitHub 仓库 | `https://github.com/fishtofish/dsh-token-ledger` |
| 默认分支 | `main` |
| 许可证 | MIT |
| 市场分类 | `usage` |
| 市场投稿文件 | `docs/awesome-dsh-plugin-entry.yml` |
| 目标投稿路径 | `data/plugins/fishtofish__dsh-token-ledger.yml` |
| 仓库创建时间 | 2026-12-29 02:28（北京时间） |

> npm 不接受未加 scope 的 `dsh-token-ledger`（与已有包 `dsh-tokenledger` 过于相似），所以 npm 包使用 `@fishtofish/dsh-token-ledger`。GitHub 仓库名仍是 `dsh-token-ledger`；市场投稿的 `name` 使用仓库链接文字 `fishtofish/dsh-token-ledger`。

## 一、发布前检查

在 `E:\DSH\插件\dsh-token-ledger` 下执行：

```powershell
npm test
npm run check
npm pack --dry-run
```

`package.json` 的 `repository.url`、`homepage`、`bugs` 必须继续指向 `fishtofish/dsh-token-ledger`。如果以后改了仓库地址，发布新版本前必须同步更新这三项并重新打包，否则目录站无法正确关联 npm 包。

npm 包名是 scoped 名 `@fishtofish/dsh-token-ledger`，以下两处必须与 `package.json#name` 完全一致，否则 DSH 会无法加载：

- `cordis.patch.yml` 里的模块 `name`；
- `client.js` 里 `window.__ModuleLoader__.load({ id, ... })` 的 `id`。

## 二、推送代码到 GitHub

本地仓库已初始化，提交作者为 `fishtofish`，并已添加 `origin` 远端。当前 `main` 和 `v1.5.0` tag 已推送到 GitHub。后续发布新版本时：

```powershell
cd "E:\DSH\插件\dsh-token-ledger"

git remote -v
git status --short
git add .
git commit -m "release: dsh-token-ledger <version>"
git push origin main
```

如果 Git 提示登录，按窗口提示完成 GitHub 授权即可。提交前用 `git status --short` 再确认一次文件清单：不应包含 `node_modules`、`.tgz`、`.zip` 或任何本机账本数据。`token-ledger/history.json` 位于 DSH 的 `DSH_HOME` 下，本来就不在仓库目录里。

## 三、发布 npm 包

登录和发布需要你本人操作，不要把密码或一次性验证码发到对话里：

```powershell
cd "E:\DSH\插件\dsh-token-ledger"

npm login
npm whoami
npm publish --access public
```

`prepack` 会自动再跑一遍测试。如果账号开启了两步验证，`npm publish` 会要求输入 OTP。发布完成后验证：

```powershell
npm view @fishtofish/dsh-token-ledger version
npm view @fishtofish/dsh-token-ledger repository.url
```

预期版本为 `1.5.0`，仓库地址应指向 `fishtofish/dsh-token-ledger`。

发布完成后可以用指定版本安装到 DSH 测试（刚发布 24 小时内的版本需要写明确版本号）：

```powershell
dsh plugin --profile desktop add @fishtofish/dsh-token-ledger@1.5.0
```

> 如果 `npm view` 第一次有短时缓存延迟，稍等片刻再查；不要为了刷新缓存反复改版本号。

## 四、设置 GitHub 仓库信息

打开仓库首页，在右侧 **About** 中填写：

- **Description**：`Token ledger for DeepSeek Harness: tracks token usage and estimated CNY spend across workspaces and chats, with persistent history and session-panel summaries. All data stays local.`
- **Website**：发布 npm 后填写 `https://www.npmjs.com/package/@fishtofish/dsh-token-ledger`
- **Topics**：`dsh-plugin`、`deepseek-harness`、`dsh`、`deepseek`、`token-usage`、`token-ledger`、`api-pricing`

`dsh-plugin` topic 对多个社区索引和自动发现很重要，建议创建仓库后就加上。

## 五、打 tag 并创建 GitHub Release

当前版本的 `v1.5.0` tag 已经推送。后续发布新版本时：

```powershell
cd "E:\DSH\插件\dsh-token-ledger"

git tag -a "v<version>" -m "dsh-token-ledger <version>"
git push origin "v<version>"
```

然后打开仓库的 **Releases → Draft a new release**，选择对应 tag；`v1.5.0` 的标题填 `dsh-token-ledger 1.5.0`，粘贴下面的说明：

```markdown
## dsh-token-ledger 1.5.0

### Highlights

- Published as the scoped npm package `@fishtofish/dsh-token-ledger`.
- Added a plugin-owned persistent history ledger at `<DSH_HOME>/token-ledger/history.json`; total spend, token totals, calls, trends, model breakdown, and workspace/session lists now come from it.
- Deleting a chat in DSH (including permanent deletion with session-manager) marks its history entry as source-deleted and keeps its cost, tokens, calls, title, and workspace name in all totals and trends.
- Added the **History** page to the full ledger, with source-deleted / still-active groups, workspace and session names, and a two-step delete confirmation.
- Deleting a history record inside the plugin removes it from totals and writes a tombstone so an existing or reappearing DSH log cannot re-import it.
- Corrupt history files are backed up as `history.json.corrupt-<timestamp>` and rebuilt; temporarily unreadable logs are not mistaken for deleted sources.

### Compatibility

- DSH `^0.4.0-rc.1`
- Node.js `>=22.19`

See [CHANGELOG.md](CHANGELOG.md) for the full list of changes.
```

发布后可以在 Release 附件中上传两个构建产物（它们位于仓库目录之外）：

- `E:\DSH\插件\fishtofish-dsh-token-ledger-1.5.0.tgz`
- `E:\DSH\插件\fishtofish-dsh-token-ledger-1.5.0-portable.zip`

## 六、向 awesome-dsh-plugin 提交收录 PR

市场规则要求仓库创建满 1 天；当前仓库创建于 2026-12-29 02:28（北京时间），最早可在 2026-12-30 02:28 之后提交，实际以市场 CI 校验为准。

1. 打开 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)，先 Fork 到 `fishtofish/awesome-dsh-plugin`。
2. 在 fork 的 `main` 分支新增文件 `data/plugins/fishtofish__dsh-token-ledger.yml`，内容复制 `docs/awesome-dsh-plugin-entry.yml`。
3. 只提交这一条 YAML 改动，**不要修改 `README.md` 或 `README.zh.md`**，它们会在合并后由工作流重新生成。
4. 向上游提交 PR，标题可用 `Add fishtofish/dsh-token-ledger`，说明里写明分类 `usage` 和 npm 包名 `@fishtofish/dsh-token-ledger` 即可。

投稿 YAML 不要写注释；`name` 是列表里的链接文字，写 `fishtofish/dsh-token-ledger`，不是 npm 包名。npm 包由目录根据 `package.json` 的 `repository` 自动探测关联。

合并后目录站、`dshmarket` 和发现索引通常会在一天内同步；之后安装来源会由目录的自动化探测根据 npm 包的 `repository` 反向关联到 GitHub 仓库。

## 后续版本发布

1. 更新 `package.json` 版本号、`CHANGELOG.md` 顶部条目和 README 的当前版本。
2. 运行 `npm test`、`npm run check` 并重新 `npm pack --pack-destination ..`。
3. 提交并推送代码，打新 tag，创建新的 GitHub Release。
4. 执行 `npm publish --access public`。
5. 市场条目不需要重复提交；npm 新版本发布并由目录同步后会自动更新。

## 参考

- [如何打包、发布并向 Awesome DSH Plugin 提交插件](https://awesome-dsh-plugin.com/zh/guides/how-to-publish-dsh-plugin/)
- [多插件 Monorepo 与子目录条目发布规范](https://awesome-dsh-plugin.com/zh/guides/dsh-plugin-monorepo-and-subpaths/)
- [awesome-dsh-plugin 仓库](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
