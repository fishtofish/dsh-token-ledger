# 发布与上架清单

本文记录把 `dsh-token-ledger` 发布到 GitHub、npm 和 DSH 插件市场的步骤。当前公开仓库已经创建，**本地代码已提交到 `main` 但尚未推送，npm 包尚未发布，市场条目尚未提交**。

## 当前发布信息

| 项目 | 值 |
|---|---|
| npm 包名 | `dsh-token-ledger` |
| 当前版本 | `1.5.0` |
| GitHub 仓库 | `https://github.com/fishtofish/dsh-token-ledger` |
| 默认分支 | `main` |
| 许可证 | MIT |
| 市场分类 | `usage` |
| 市场投稿文件 | `docs/awesome-dsh-plugin-entry.yml` |
| 目标投稿路径 | `data/plugins/fishtofish__dsh-token-ledger.yml` |
| 仓库创建时间 | 2026-12-29 02:28（北京时间） |

## 一、发布前检查

在 `E:\DSH\插件\dsh-token-ledger` 下执行：

```powershell
npm test
npm run check
npm pack --dry-run
```

`package.json` 的 `repository.url`、`homepage`、`bugs` 必须继续指向 `fishtofish/dsh-token-ledger`。如果以后改了仓库地址，发布新版本前必须同步更新这三项并重新打包，否则目录站无法正确关联 npm 包。

## 二、首次推送本地代码

本地仓库已初始化，首次提交的作者为 `fishtofish`，并已添加 `origin` 远端。现在只需要登录 GitHub 后推送：

```powershell
cd "E:\DSH\插件\dsh-token-ledger"

git remote -v
git push -u origin main
```

如果 Git 弹出 GitHub 登录窗口，按提示完成登录即可。推送前可以用 `git status --short` 再确认一次文件清单：不应包含 `node_modules`、`.tgz`、`.zip` 或任何本机账本数据。`token-ledger/history.json` 位于 DSH 的 `DSH_HOME` 下，本来就不在仓库目录里。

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
npm view dsh-token-ledger version
npm view dsh-token-ledger repository.url
```

预期版本为 `1.5.0`，仓库地址应指向 `fishtofish/dsh-token-ledger`。

> 如果 `npm view` 第一次有短时缓存延迟，稍等片刻再查；不要为了刷新缓存反复改版本号。

## 四、设置 GitHub 仓库信息

打开仓库首页，在右侧 **About** 中填写：

- **Description**：`Token ledger for DeepSeek Harness: tracks token usage and estimated CNY spend across workspaces and chats, with persistent history and session-panel summaries. All data stays local.`
- **Website**：发布 npm 后填写 `https://www.npmjs.com/package/dsh-token-ledger`
- **Topics**：`dsh-plugin`、`deepseek-harness`、`dsh`、`deepseek`、`token-usage`、`token-ledger`、`api-pricing`

`dsh-plugin` topic 对多个社区索引和自动发现很重要，建议创建仓库后就加上。

## 五、打 tag 并创建 GitHub Release

```powershell
cd "E:\DSH\插件\dsh-token-ledger"

git tag -a v1.5.0 -m "dsh-token-ledger 1.5.0"
git push origin v1.5.0
```

打开仓库的 **Releases → Draft a new release**，选择 tag `v1.5.0`，标题填 `dsh-token-ledger 1.5.0`，粘贴下面的说明：

```markdown
## dsh-token-ledger 1.5.0

### Highlights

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

- `E:\DSH\插件\dsh-token-ledger-1.5.0.tgz`
- `E:\DSH\插件\dsh-token-ledger-1.5.0-portable.zip`

## 六、向 awesome-dsh-plugin 提交收录 PR

市场规则要求仓库创建满 1 天；当前仓库创建于 2026-12-29 02:28（北京时间），最早可在 2026-12-30 02:28 之后提交，实际以市场 CI 校验为准。

1. 打开 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)，先 Fork 到 `fishtofish/awesome-dsh-plugin`。
2. 在 fork 的 `main` 分支新增文件 `data/plugins/fishtofish__dsh-token-ledger.yml`，内容复制 `docs/awesome-dsh-plugin-entry.yml`。
3. 只提交这一条 YAML 改动，**不要修改 `README.md` 或 `README.zh.md`**，它们会在合并后由工作流重新生成。
4. 向上游提交 PR，标题可用 `Add dsh-token-ledger`，说明里写明分类 `usage` 和 npm 包名即可。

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
