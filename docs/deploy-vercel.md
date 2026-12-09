# 部署到 Vercel（根路径）

GitHub Pages 继续用 `SITE_BASE=/tupu/`。Vercel 用根路径，不要把 `/tupu/` 配进这个项目，否则页面和资源都会 404。

## 你需要自己做的登录

本仓库没有 Vercel 令牌。在项目根目录：

```bash
npx vercel login
npx vercel link
```

浏览器里确认授权。不要把 token 写进仓库。

## 环境变量

在 Vercel 项目的 Production 环境设置：

- `SITE_ORIGIN` = 你的正式地址，只有协议和主机，例如 `https://tupu.example.com`
- `SITE_BASE` = `/`

预览部署如果域名每次都变，canonical 会指向生产的 `SITE_ORIGIN`。这是有意的，避免预览地址被收成正式站。

## 第一次部署

```bash
SITE_ORIGIN=https://你的正式域名 SITE_BASE=/ npm run build
npx vercel --prod
```

部署后打开 `/privacy/`、`/contact/`、`/guides/`，以及首页源代码，确认 `#root` 之外有一段「途谱·学习路线」介绍。

## 自定义域名与 Cloudflare

1. 域名放在 Cloudflare（免费账号即可）。
2. Vercel 项目里添加该域名，按提示把 DNS 指过去。记录在 Cloudflare 用 DNS only（灰云），等 Vercel 签发证书后再决定要不要代理。
3. 开通 Cloudflare Email Routing，把一个转发地址接到你能收信的邮箱。
4. 把 `content/site.config.ts` 里的 `CONTACT_EMAIL` 改成这个转发地址，重新部署。上线前不要留着 `hello@tupu.local`。

## 现在不要做

不要申请 AdSense，不要粘贴广告代码。联系邮箱还是占位地址时申请会被退回。
