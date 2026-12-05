# 迁到 Cloudflare Pages：切换与回退指南（计划第 19 项；已准备，未切换）

**为什么要迁移：** GitHub Pages 的条款不适合把它用作商业 SaaS 的主要托管（见 `docs/public-launch-review-2026-10-31.md`）。Cloudflare Pages 免费版允许商业网站，你的域名也已经在 Cloudflare 上。

**现状（2026-12-05）：**
- 网站仍由 GitHub Pages 提供。DNS 在 Cloudflare，4 条 A 记录指向 GitHub，全部是 DNS only（`docs/launch-setup.md`）。
- 之前“Cloudflare Pages 连接 GitHub”失败过，所以这次改用 **Direct Upload**：由 GitHub Actions 打包后上传，Cloudflare 不需要读取你的 GitHub 仓库。

**我已经准备好的（都在仓库里，不会自动运行）：**

| 文件 | 作用 |
|---|---|
| `tools/build-pages-dist.sh` | 把网站文件打包进 `dist/`，不带 tests、docs、tools、服务器函数和 workflow |
| `tools/cloudflare/_headers` | 安全响应头和缓存规则：页面每次重新检查，脚本和图片缓存一天 |
| `.github/workflows/cloudflare-pages.yml` | **只能手动运行**：打包 → 检查 → 上传到 Cloudflare Pages 项目 `simusite` |
| `tests/pages-dist.test.mjs` | 检查包内有网站需要的全部文件，不该带的都不在里面 |

---

## 第 1 步：建 Cloudflare Pages 项目（约 5 分钟，不影响现在的网站）
1. Cloudflare 后台 → **Workers & Pages** → **Create** → **Pages** → **Upload assets**（不要选 Connect to Git）。
2. 项目名填 `simusite`，随便上传一个文件夹完成创建。下一步会被 workflow 覆盖。
3. 右上角头像 → **My Profile** → **API Tokens** → **Create Token** → 模板 **Edit Cloudflare Workers**；或者自定义一个 token，只给 *Account › Cloudflare Pages › Edit* 权限。复制 token。
4. 在 Cloudflare 首页右侧找到 **Account ID**，复制。
5. GitHub 仓库 → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**，加两个：
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`

   （也可以在会话里让我用 `request_credential` 帮你存。**不要把 token 发在聊天里。**）

## 第 2 步：先发一个预览版并检查（不影响现在的网站）
1. GitHub → **Actions** → **Cloudflare Pages** → **Run workflow**，branch 保持 `preview` → Run。
2. 运行完成后，日志最后有一个 `https://preview.simusite.pages.dev` 之类的地址。打开它检查：
   - 首页、`/mvp/#/pricing`、`/simulations/`、`/guides/bring-your-model/` 都能打开；
   - 打开一个示例项目，跑一次 Sun hours；
   - 打开一个不存在的地址，例如 `/abc`，应显示 404 页。
3. 有问题就停在这一步，网站不受影响。

## 第 3 步：发正式版
Run workflow，branch 填 `main`。项目的正式地址是 `https://simusite.pages.dev`，这时 simusites.com 还没有指向它。

## 第 4 步：切换域名（这一步才真正切换）
1. Cloudflare → Workers & Pages → `simusite` → **Custom domains** → **Set up a custom domain** → 填 `simusites.com`。
2. Cloudflare 会提示用 Pages 的记录替换现有 DNS 记录。按提示确认，它会把 4 条指向 GitHub 的 A 记录换成 Pages 的记录。
3. 同样加上 `www.simusites.com`。然后到 **Rules** → **Redirect Rules**，加一条规则：`www.simusites.com/*` 301 到 `https://simusites.com/$1`。
4. 等 1–5 分钟，打开 https://simusites.com，确认页面正常、证书有效。
5. 从这以后，**每次更新都要手动 Run workflow（branch = main）**，合并到 main 不会再自动上线。
   - 如果想合并后自动上线，可以让我把 workflow 改成在 push 到 main 时运行。这是单独一个 PR，需要你同意。

## 回退（任何时候，约 5 分钟）
1. Cloudflare → `simusite` → Custom domains → 删除 `simusites.com` 和 `www`。
2. Cloudflare → simusites.com → **DNS** → 加回原来的记录，全部选 **DNS only**：
   - `A  simusites.com  185.199.108.153`
   - `A  simusites.com  185.199.109.153`
   - `A  simusites.com  185.199.110.153`
   - `A  simusites.com  185.199.111.153`
   - `CNAME  www  plotcloudstudio.github.io`
3. GitHub 仓库 → Settings → Pages：确认 Custom domain 仍是 `simusites.com`，Enforce HTTPS 已打开。GitHub Pages 在整个过程中一直在运行，所以回退后马上恢复。

## 切换后要同步改的
- Privacy 里的托管商改为 Cloudflare（见 `docs/legal-drafts-2027-01.md` 的 B3）。
- Supabase → Authentication → URL Configuration：Site URL 不变（域名没变），不用改。
- Stripe webhook 地址在 Supabase 上，不受影响。
