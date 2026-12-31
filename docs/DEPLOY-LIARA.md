# استقرار قائم مقام روی لیارا (پلتفرم Next.js)

## خلاصه

| مورد | انتخاب |
|------|--------|
| پلتفرم | **Next.js** (نه Laravel، نه Static) |
| Node | **22** (در `liara.json`) |
| دیتابیس | **SQLite** روی دیسک `shop-data` → پوشه `data/` |
| تصاویر | دیسک `shop-uploads` → `public/uploads/` **یا** [ذخیره‌سازی ابری S3](https://docs.liara.ir/object-storage/about/) |
| استقرار | Liara CLI یا ZIP در کنسول |

---

## مرحله ۱ — حساب و برنامه

1. وارد [console.liara.ir](https://console.liara.ir) شوید.
2. منو **پلتفرم** → **ایجاد برنامه**.
3. نوع برنامه: **Next.js**.
4. یک **شناسه** یکتا بگذارید (مثلاً `ghaim-magham` یا `onlineshop`).
5. شبکه و پلن را انتخاب کنید و برنامه را بسازید.

آدرس پیش‌فرض: `https://شناسه-شما.liara.run`

---

## مرحله ۲ — دیسک‌ها (حتماً قبل از اولین استقرار موفق)

در برنامه → **دیسک‌ها** → **ایجاد دیسک**:

| نام دیسک (در کنسول) | اندازه پیشنهادی | اتصال در `liara.json` |
|----------------------|-----------------|------------------------|
| `shop-data` | ۱ گیگ | `data` |
| `shop-uploads` | ۲–۵ گیگ | `public/uploads` |

نام دیسک‌ها باید **دقیقاً** مثل `liara.json` باشد.

---

## مرحله ۳ — متغیرهای محیطی

برنامه → **تنظیمات** → **متغیرهای محیطی**:

```env
CATALOG_BACKEND=sqlite
SQLITE_PATH=data/catalog.sqlite

# حتماً قبل از build **و runtime** روی Liara ست باشد — وگرنه فروشگاه همان catalog.json زمان build را نشان می‌دهد، نه SQLite ادمین.
# صفحات `/collection/*` و `/product/*` با `force-dynamic` از DB خوانده می‌شوند (خطای DYNAMIC_SERVER_USAGE بدون آن روی محصول رخ می‌دهد).

# ورود مدیر و مشتری: همان /login با OTP (کاوه‌نگار)
ADMIN_PHONE=09xxxxxxxxx
# بدون فاصله بعد از = — مثال اشتباه: ADMIN_PHONE= 0912...
# برای عوض کردن مدیر: فقط این مقدار را در لیارا عوض کنید و اپ را ری‌استارت کنید؛ مایگریت همان شماره را admin می‌کند و بقیهٔ admin‌های قبلی customer می‌شوند. سپس با شمارهٔ جدید در /login OTP بگیرید.

# اختیاری — برای sync مایگریت / legacy؛ روی صفحهٔ login نمایش داده نمی‌شود
# ADMIN_EMAIL=...
# ADMIN_PASSWORD=...

# اختیاری — فقط API آپلود با Bearer؛ ورود روزمره با OTP است
# ADMIN_TOKEN=...

# درگاه زرین‌پال (بدون این‌ها دکمهٔ پرداخت آنلاین در سبد خرید نمایش داده نمی‌شود)
ZARINPAL_MERCHANT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
SITE_URL=https://دامنه-شما.ir
# اختیاری: ZARINPAL_SANDBOX=true برای تست | ZARINPAL_ACCESS_TOKEN=...

# حسابداری محک — رمز را ساده بنویسید؛ برنامه MD5 می‌فرستد.
# شناسه پایگاه، شماره بسته، نام کاربری ویزیتور و رمز ویزیتور در لاگین ارسال نمی‌شوند.
# MAHAK_API=https://mahakacc.mahaksoft.com/API/v3
# MAHAK_USERNAME=
# MAHAK_PASSWORD=
# MAHAK_STORE_ID=   # اختیاری — فیلتر انبار
# MAHAK_BANK_ID=    # اختیاری — بانک دریافت پرداخت آنلاین؛ اگر خالی باشد اولین بانک محک
# MAHAK_CASH_CODE=  # اختیاری — فقط اگر بانک نباشد
# همگام‌سازی موجودی هر ۵ دقیقه: CRON_SECRET در env + کرون لیارا
# GET https://دامنه-شما.ir/api/cron/mahak-sync
# Header: Authorization: Bearer <CRON_SECRET>
# دستی: npm run mahak:sync (شِل اپ)

# اسنپ‌پی (پرداخت اقساطی) — IP خروجی سرور را در portal.snapppay.ir whitelist کنید
# SNAPPPAY_BASE_URL=https://api.snapppay.ir
# SNAPPPAY_CLIENT_ID= ...
# SNAPPPAY_CLIENT_SECRET= ...
# SNAPPPAY_USERNAME= ...
# SNAPPPAY_PASSWORD= ...

# اسنپ‌پی — Site Map URL: https://دامنه-شما.ir/sitemap.xml (تولید پویا در app/sitemap.ts از SQLite)
# SEO — راهنمای کامل: docs/SEO.md (SITE_URL الزامی، Search Console، هم‌ترازی با Google Search Central)

# اینماد — کد HTML را **عیناً** از پنل کپی کنید (داخل گیومهٔ دوتایی):
# ENAMAD_EMBED="<a referrerpolicy='origin' target='_blank' href='...'><img ...></a>"
# rel= روی لینک نگذارید (noreferrer لوگو را خراب می‌کند).

# روی دامنه liara.run base path لازم نیست — NEXT_PUBLIC_BASE_PATH را ست نکنید.

# اعلان سفارش پرداخت‌شده در تلگرام (ربات را ادمین کانال خصوصی کنید)
# TELEGRAM_BOT_TOKEN=
# TELEGRAM_CHAT_ID=-100...
# TELEGRAM_NOTIFY_ENABLED=true

# پیامک مدیر پس از پرداخت موفق (کاوه‌نگار Lookup — الگوی orderpaid در پنل)
# KAVENEGAR_ORDER_TEMPLATE=orderpaid
# KAVENEGAR_ORDER_SMS_ENABLED=true
```

### تصاویر — یکی از دو روش

**الف) ساده (مثل لوکال بدون Docker)** — فقط دیسک `shop-uploads`؛ `S3_*` را ست **نکنید**. فایل‌ها در `/uploads/...` ذخیره می‌شوند و روی لیارا از طریق rewrite به `/api/files/...` سرو می‌شوند (دیسک mount).

**ب) ذخیره‌سازی ابری لیارا (S3)** — از منو **ذخیره‌سازی ابری** باکت بسازید و کلید API بگیرید:

```env
S3_ENDPOINT=...
S3_REGION=...
S3_BUCKET=...
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_PUBLIC_BASE_URL=...
S3_FORCE_PATH_STYLE=true
```

---

## مرحله ۴ — استقرار کد

### روش A: Liara CLI (پیشنهادی)

توکن را فقط از **[console.liara.ir/API](https://console.liara.ir/API)** بگیرید (نه JWT از تب Network مرورگر).

```powershell
npm install -g @liara/cli
$env:LIARA_API_TOKEN = "توکن-از-صفحه-API"
$env:ADMIN_TOKEN = "رمز-مدیر-پروداکشن"
cd onlineshop
.\scripts\deploy-liara.ps1 -AppName "شناسه-برنامه-شما"
```

یا دستی:

```bash
liara login --api-token YOUR_TOKEN
liara deploy --app شناسه-برنامه-شما --port 3000
```

فایل `liara.json` در ریشه پروژه به‌صورت خودکار دیسک‌ها را وصل می‌کند.

### روش B: ZIP در کنسول

1. `node_modules` و `.next` را در ZIP نگذارید.
2. **استقرار جدید** → Drag & Drop ZIP.
3. در مرحله دیسک، `shop-data` → `data` و `shop-uploads` → `public/uploads`.

لیارا خودش `npm install` و `npm run build` و `npm start` را اجرا می‌کند.

---

## مرحله ۵ — یک‌بار بعد از اولین استقرار

در **شل** برنامه (کنسول لیارا) یا SSH:

```bash
npm run db:seed
npm run db:seed-admin
```

(`db:seed-admin` نیاز به `ADMIN_PHONE` در env دارد؛ مایگریت با هر `npm start` خودکار است. بقیهٔ متغیرها — کاوه‌نگار، زرین‌پال، اسنپ‌پی، تلگرام، اینماد — را در **کنسول لیارا → متغیرهای محیطی** کپی کنید.)

**اعلان تلگرام:** `TELEGRAM_BOT_TOKEN` و `TELEGRAM_CHAT_ID` (یا `CHANNEL_ID`) را در env لیارا بگذارید؛ ربات را **ادمین کانال خصوصی** کنید.

**پیامک سفارش به مدیر (کاوه‌نگار):** همان `KAVENEGAR_API_KEY` و `ADMIN_PHONE`. در پنل کاوه‌نگار الگوی Lookup با نام `orderpaid` بسازید و تأیید بگیرید. کاوه‌نگار معمولاً **نام برند/سرویس** را در متن الگو می‌خواهد (شفافیت برای گیرنده).

متن پیشنهادی الگو:

```
فروشگاه پوشاک قائم مقام
سفارش جدید - پرداخت موفق
نام: token%
شماره: token2%
مبلغ: token3% تومان
```

`token` = نام مشتری، `token2` = شماره سفارش، `token3` = مبلغ (تومان، فقط رقم). نام الگو همان `orderpaid` بماند تا با `KAVENEGAR_ORDER_TEMPLATE` هم‌خوان باشد.

**اسنپ‌پی:** پنج متغیر `SNAPPPAY_*` در env لیارا؛ IP خروجی سرور را در portal.snapppay.ir whitelist کنید.

---

## مرحله ۶ — تست

| آدرس | کار |
|------|-----|
| `/` | فروشگاه |
| `/login` | ورود با OTP؛ ادمین = همان شمارهٔ `ADMIN_PHONE` |
| `/api/health` | باید `{"ok":true,"catalog":"sqlite"}` بدهد |

---

## صفحهٔ سفید / فقط متن و لینک آبی (بدون استایل و تصویر)

یعنی **HTML از سرور می‌آید** اما **CSS یا JS** لود نمی‌شود (مثل لیست «محصولات» و «دسته‌بندی‌های مرتبط» بدون تم تیرهٔ فروشگاه).

### ۱) متغیرهای محیطی اشتباه (شایع‌ترین)

در کنسول لیارا → متغیرهای محیطی این‌ها را **حذف کنید** یا خالی بگذارید:

| متغیر | چرا |
|--------|-----|
| `NEXT_PUBLIC_BASE_PATH=/onlinshop` (یا هر مسیر اضافه) | فایل‌های `/_next/static/...` ۴۰۴ می‌شوند — اپ روی ریشهٔ دامنه است |

بعد از تغییر env، **استقرار مجدد** (rebuild) بزنید.

### ۲) کش مرورگر یا CDN بعد از deploy

هر بار build، نام فایل CSS عوض می‌شود. اگر HTML قدیمی کش شده باشد، لینک CSS قبلی **۴۰۴** می‌شود و صفحه خام می‌ماند.

- یک بار **Ctrl+Shift+R** (hard refresh) یا تب ناشناس
- یا دوباره deploy با آخرین commit

### ۳) تست سریع در مرورگر

1. F12 → **Network** → فیلتر **CSS**
2. صفحه را رفرش کنید؛ باید `/_next/static/chunks/....css` با وضعیت **200** باشد
3. اگر **404** است → env بالا را چک کنید یا deploy تازه بزنید

---

## سایت فقط «در حال بارگذاری» یا شبیه JSON / داده

Next با **Suspense + streaming** اول فقط «در حال بارگذاری…» می‌فرستد؛ اگر JS یا `_next/static` لود نشود، فروشگاه کامل دیده نمی‌شود. در نسخهٔ فعلی ریپو صفحات فروشگاه **بدون Suspense** رندر می‌شوند — دوباره `liara deploy` بزنید.

- آدرس فروشگاه: `https://دامنه-شما/collection/men` (نه `/api/products`)
- بعد از اولین deploy موفق: در شل → `npm run db:seed`

## اگر deploy روی Liara fail شد

- **اولین خطا:** `instant` در layout ادمین — در نسخهٔ فعلی ریپو حذف شده.
- **خطای `better_sqlite3.node`:** npm روی Liara اسکریپت نصب native را بدون `allowScripts` در `package.json` اجرا نمی‌کند؛ در build از JSON استفاده می‌شود (`NEXT_PHASE`)، در runtime از SQLite روی دیسک.
- لاگ: `liara app logs -a شناسه-برنامه` یا کنسول → استقرارها.

## مصرف RAM پر شده

روی پلتفرم **Next.js** حافظه معمولاً از چند منبع با هم جمع می‌شود؛ همیشه «باگ اپ» نیست:

| منبع | توضیح |
|------|--------|
| **Node + `next start`** | خود سرور Next (به‌خصوص نسخه ۱۶) معمولاً **~۲۰۰–۴۵۰ مگ** پایه می‌گیرد. |
| **Sharp / `/_next/image`** | اولین بار resize هر سایز تصویر، RAM موقت بالا می‌رود (چند درخواست هم‌زمان = اوج بیشتر). |
| **`force-dynamic`** | صفحات فروشگاه هر بار SSR می‌شوند (برای SQLite زنده لازم است)؛ ترافیک بیشتر = کار بیشتر در همان پروسه. |
| **SQLite** | یک اتصال + کش صفحه؛ با کاتالوگ بزرگ و queryهای سنگین موقت بالا می‌رود. |

**اقدام‌های عملی:**

1. **پلن لیارا:** برای Next.js + تصویر، **حداقل medium-g2 (۵۱۲MB)** اغلب تنگ است؛ **۱ گیگ یا بیشتر** برای اوج ترافیک و تصاویر امن‌تر است.
2. **مانیتور:** کنسول لیارا → نمودار RAM؛ اگر فقط هنگام لود گالری/صفحهٔ محصول اوج می‌زند، Sharp و فایل تصویر مقصر محتمل‌اند.
3. **کد (در ریپو):** queryهای کاتالوگ فیلتر در SQL، کش درخواست با `react` cache، استریم `/api/files` به‌جای خواندن کل فایل در RAM، محدودیت کش SQLite.
4. اگر باز هم پر است و پلن بزرگ‌تر ممکن نیست: آخرین راه، `images.unoptimized = true` در `next.config.ts` (Sharp خاموش؛ کیفیت/سرعت تصویر پایین‌تر، RAM کمتر).

## نکات

- برای دامنه خودتان در لیارا، دامنه را در تنظیمات برنامه اضافه کنید.
- به‌روزرسانی: دوباره `liara deploy` یا ZIP جدید؛ دیتابیس و آپلودها روی دیسک می‌مانند.

مستندات رسمی: [استقرار Next.js](https://docs.liara.ir/paas/nextjs/how-tos/deploy-app/) · [SQLite + دیسک](https://docs.liara.ir/paas/nextjs/how-tos/connect-to-db/sqlite/)
