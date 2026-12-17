# qsystore-admin · 商家管理后台（独立网站）

独立运行的纯静态管理后台网站，通过 GitHub API 直连你的客户端仓库（`public/data/catalog.json` 与 `public/uploads/`），实现商品名称/图标/价格/多图修改、多级品类管理以及网站名称/图标/私人联系方式配置。

## GitHub 免费上架步骤（推荐设为私有仓库，或只在本机使用）
1. 在 GitHub 上新建仓库 `qsystore-admin`（如果使用 GitHub 免费版且想托管 Pages，公开仓库可直接开启 Pages；或直接在本机运行 `npm run dev` 打开，无需公网暴露后台页面）。
2. 将本目录上传到仓库 `main` 分支（含 `.github/workflows/deploy.yml`），在 **Settings → Pages** 中选择 **GitHub Actions** 即可发布到 `https://你的用户名.github.io/qsystore-admin/`。

## 申请 GitHub 登录令牌（Token）
1. 登录 GitHub，进入 **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**。
2. **Repository access** 选择 **Only select repositories** → 选中你的客户端仓库（如 `qsystore`）。
3. **Permissions → Repository permissions → Contents** 设为 **Read and write**。
4. 生成并复制 Token，在后台登录页输入 `用户名/qsystore`、分支 `main` 与该 Token 即可登录管理。每次点击「保存」都会自动提交到客户端仓库并在约 30 秒内刷新线上展示页。

## 本地运行
```bash
npm install
npm run dev
```
