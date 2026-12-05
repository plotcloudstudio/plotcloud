# 法律文本草稿（2027-01，计划第 18 项）— 未发布，等你确认

**状态：草稿。** 网站上的 `mvp/legal-content.json`（更新日期 2026-10-31）没有改动。这里不是法律意见。开启卡支付前，请你本人（最好再请一位律师）确认。

**怎么用：**
1. 确认下面每一段。
2. 把确认过的段落替换或加到 `mvp/legal-content.json` 对应的位置。
3. 把 `updated` 改成发布日期，再把 `mvp/js/pages/legal.js` 里的 `?v=` 版本号改一下。

**依据（2026-12-05 核对过的代码）：**
- `supabase/functions/stripe-billing/index.ts`：Stripe Checkout `mode: 'subscription'`，一个价格（`STRIPE_PRICE_ID`），不收优惠码，`billing_address_collection: 'auto'`。管理订阅用 Stripe Billing Portal；webhook 根据 `invoice.paid` / `invoice.payment_failed` 等事件更新会员到期日。
- `mvp/js/backend-config.js`：`CARD_CHECKOUT = false`，卡支付现在是关的。
- `mvp/js/store.js` 和 `export-list.js`、`project-climate.js`：项目、网格、导出清单和气候数据存在浏览器的 localStorage 和 IndexedDB 里。
- `docs/launch-setup.md` 第 4 步：注册和重置密码的邮件计划用 Resend 发送，还没配置。
- Rendering 已于 2026-11-24 移除。现行 Terms 第 5 节和 Privacy 里“外部渲染服务”的说法已经过时。

**需要你决定的地方**用【待定】标出。

---

## A. Terms of use：改动

### A1. 替换第 3 节（卡支付开启后适用；e-transfer 段落保留为第二种方式）

> ## 3. Price and how to pay
> The current price is CAD 16.99 per month, plus applicable taxes shown before you pay. It buys repeated use of the included browser tools for the paid period, not a single run.
>
> **By card (monthly subscription).** You subscribe from the Pricing page while signed in with a confirmed email. Payment is processed by Stripe; SimuSite does not see or store your card number. The subscription renews automatically each month at the price shown when you subscribed, and is charged to your card on each renewal date, until you cancel. We will tell you before any price change takes effect for your subscription, and you can cancel before it applies. You can cancel at any time from Pricing › Manage card subscription (Stripe's billing page); cancellation stops future renewals and your access continues to the end of the period already paid. If a renewal payment fails, access ends at the end of the paid period unless the payment succeeds on a retry.
>
> **By e-transfer (one month, no renewal).** [现行第 3 节的 e-transfer 段落原样保留。]

【待定】Stripe Tax 开不开。代码里没有 `automatic_tax`。如果要收 GST/HST/PST，需要在 Stripe 后台设置，并在价格里说明是否含税。

### A2. 第 4 节标题和首句

> ## 4. Verification, activation and expiry
> Card subscriptions activate when Stripe confirms the payment; the paid period and next renewal date appear on your Account page. E-transfer payments are reviewed manually. [其余照旧。]

### A3. 第 5 节：删掉渲染服务那一句（Rendering 已移除），改为：

> Some tools use third-party data services (for example weather files or map tiles); their terms apply to that data. Membership does not include third-party charges you incur yourself.

### A4. 第 8 节：取消和退款

> ## 8. Refunds and cancellation
> The Refund Policy forms part of these Terms. A card subscription can be cancelled at any time and stops renewing at the end of the paid period. E-transfer months do not renew. Statutory cancellation, refund and consumer-protection rights apply and are not replaced or limited by our commercial policy.

### A5. 适用法律（现行文字已有 BC 省和加拿大联邦法，保留）

【待定】确认经营主体：个人还是公司、在哪个省。现行文字写的是 British Columbia。

---

## B. Privacy policy：改动

### B1. 新增“Card payments”一节

> ## Card payments
> If you subscribe by card, Stripe processes your payment as an independent controller under its own privacy policy (stripe.com/privacy). We receive from Stripe your customer and subscription identifiers, subscription status, the paid period, the amount, the currency and the billing country or postal code where Stripe collects them; we do not receive or store your full card number. We use these to grant and end access, answer billing questions and keep accounting records.

### B2. 替换“Projects and accounts”第一句，写清浏览器存储

> Projects, models, results, export lists and settings are stored in your browser (localStorage and IndexedDB) on your device by default. They are not sent to SimuSite unless you sign in and use a cloud feature that says so. Clearing site data in your browser deletes them; keep backups (Account › Backup & data).

并删掉“Using an external rendering … service”这一句。

### B3. “Providers and technical data”：补上邮件服务和托管

> Account emails (confirmation and password reset) are sent through [Resend]【待定：配置后确认服务商】. Our website host is currently GitHub Pages【待定：若迁到 Cloudflare Pages，改为 Cloudflare】. Payments by card are processed by Stripe. These providers may process information outside Canada.

### B4. 统计（只有在开启统计后才加）

> We use [Cloudflare Web Analytics]【待定】 to count page views. It does not use cookies or build a profile of you; it records the page, referrer, country and browser type.

【待定】选用的服务和它的实际行为。开启以前不要加这一段。

---

## C. Refund policy：卡订阅部分（新增，放在“No automatic renewal”之前，并改那一节的标题）

> ## Card subscriptions
> You can cancel a card subscription at any time from Pricing › Manage card subscription. Cancelling stops the next renewal; access continues until the end of the period already paid, and that period is not refunded pro rata except where required by law or where the service was unavailable or materially misdescribed. If you were charged for a renewal you did not intend, contact us within [14]【待定】 days of the charge and we will refund that renewal if the new period has not been used.
>
> ## E-transfer months: no automatic renewal
> [现行“No automatic renewal”一节照旧。]

---

## D. 发布前检查清单
- [ ] 你确认了 A–C 每一段，以及所有【待定】。
- [ ] Stripe 后台：产品价格 CAD 16.99/月；税务设置；Customer portal 开启“取消订阅”；客户邮件收据开启。
- [ ] 第 17 项完成后，核对“Manage subscription”按钮最终放在哪里（现在是 Pricing 页 `#cardPortal`，只在 `CARD_CHECKOUT` 开启时显示），同步改 A1 和 C 里的路径。
- [ ] Pricing 页的文字与 Terms 第 3 节一致：自动续费，可随时取消。
- [ ] 改 `mvp/legal-content.json`，更新 `updated` 和 `legal.js` 里的版本号；改完跑 `tests/` 里的法律/定价相关测试。
- [ ] 开启 `CARD_CHECKOUT` 和法律文本更新放在同一个 PR 里上线。
