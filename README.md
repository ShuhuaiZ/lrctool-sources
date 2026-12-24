# 逐字词匠 · 音源接口热更新仓库模板

把本压缩包解压后的 5 个文件（`manifest.json` 和 4 个 `source_*.js`）直接上传到你自己的 GitHub 公开仓库根目录（例如 `lrctool-sources`）。

## 在 App 里怎么用

1. 打开「逐字词匠 v2.6.0」→ 底部「设置」→ **音源与接口热更新**。
2. 点击 **「配置地址 / 还原」**，粘贴你的 `manifest.json` 原始链接，格式如下：
   `https://raw.githubusercontent.com/你的GitHub用户名/lrctool-sources/main/manifest.json`
3. 点击 **「检查接口更新」**，App 会自动下载并校验 SHA-256，校验通过后即时生效，无需重新编译安装 APK。

## 以后某个平台接口失效怎么办

只需修改对应的 `source_*.js` 文件，把 `manifest.json` 里该音源的 `version` 往上加一位并更新 `sha256`，App 里点一下「检查接口更新」就能修好。
