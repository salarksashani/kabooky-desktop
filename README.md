# کابوکی دسکتاپ — ویندوز و مک

برنامهٔ دسکتاپ کابوکی (ویندوز و مک): رابط اصلی همان وب‌سایت کابوکی است و یک دستیار هوش مصنوعی محلی با اجازهٔ صاحب کامپیوتر به آن وصل می‌شود. این برنامه می‌تواند با تأیید شما فایل بخواند و ذخیره کند، Word و Excel بسازد یا ویرایش کند، برنامه باز کند، صفحه را ببیند و ماوس/کیبورد را کنترل کند.

این مخزن فقط دو چیز عمومی را نگه می‌دارد:

1. **صفحهٔ وب دستیار کامپیوتر** (در پوشهٔ `docs/`): <https://salarksashani.github.io/kabooky-desktop/>
2. **فایل‌های نصبی ویندوز و مک** در بخش [Releases](https://github.com/salarksashani/kabooky-desktop/releases)

کد منبع برنامه و کد کابوکی خصوصی است و در این مخزن قرار ندارد. هیچ کلید API، رمز یا دادهٔ مشتری در این مخزن ذخیره نمی‌شود.

## نسخهٔ بومی (پیش‌نمایش)

نسخهٔ بازنویسی‌شده با پوستهٔ کاملاً بومی: **C# + WinUI 3** برای ویندوز و **Swift + SwiftUI** برای مک.
پنل کابوکی داخل WebView2/WKWebView بارگذاری می‌شود و چت، تنظیمات عامل و مجوزها بومی هستند.

- **ویندوز ۱۰/۱۱ (x64، قابل حمل):** [`Kabooky-Desktop-Native-win-x64.zip`](https://github.com/salarksashani/kabooky-desktop/releases/download/native-v0.1.0/Kabooky-Desktop-Native-win-x64.zip) — ZIP را باز کنید و `Kabooky.Desktop.exe` را اجرا کنید (WebView2 Runtime لازم است).
- **مک Intel (x86_64):** [`Kabooky-Desktop-Native-macos-x86_64.zip`](https://github.com/salarksashani/kabooky-desktop/releases/download/native-v0.1.0/Kabooky-Desktop-Native-macos-x86_64.zip)
- **مک Apple Silicon (arm64):** به‌زودی به همین Release اضافه می‌شود.
- **Release:** <https://github.com/salarksashani/kabooky-desktop/releases/tag/native-v0.1.0> · `SHA256SUMS.txt`

این پیش‌نمایش ابزارهای فایل، برنامه‌ها، system info و shell اختیاری را دارد؛ ابزارهای Word/Excel و کنترل صفحه (فاز ۲)، پل WebView و نصب‌کنندهٔ Setup هنوز اضافه نشده‌اند. فایل‌ها امضای رسمی ندارند.

## دریافت نسخهٔ Electron

آخرین نسخهٔ Electron: <https://github.com/salarksashani/kabooky-desktop/releases/latest>

**ویندوز**

- **نصب‌کننده (توصیه‌شده):** [`Kabooky-Desktop-Setup-0.1.0-x64.exe`](https://github.com/salarksashani/kabooky-desktop/releases/download/desktop-v0.1.0/Kabooky-Desktop-Setup-0.1.0-x64.exe)
- **نسخهٔ قابل حمل (ZIP):** [`Kabooky-Desktop-Portable-0.1.0-x64.zip`](https://github.com/salarksashani/kabooky-desktop/releases/download/desktop-v0.1.0/Kabooky-Desktop-Portable-0.1.0-x64.zip)

**مک (macOS 13 یا بالاتر)**

- **Intel (x64):** [`Kabooky-Desktop-0.1.0-x64.zip`](https://github.com/salarksashani/kabooky-desktop/releases/download/desktop-v0.1.0/Kabooky-Desktop-0.1.0-x64.zip)
- **Apple Silicon (arm64):** [`Kabooky-Desktop-0.1.0-arm64.zip`](https://github.com/salarksashani/kabooky-desktop/releases/download/desktop-v0.1.0/Kabooky-Desktop-0.1.0-arm64.zip)
- فایل‌های مک ZIP هستند و برنامهٔ `Kabooky Desktop.app` را در خود دارند؛ پس از باز کردن ZIP، برنامه را به Applications بکشید.
- **اثر انگشت SHA-256:** `SHA256SUMS.txt` در همان Release

فایل‌ها امضای دیجیتال ندارند؛ ویندوز SmartScreen و macOS Gatekeeper ممکن است هشدار بدهند. فایل‌ها را فقط از همین مخزن دریافت کنید و اثر انگشت آن‌ها را با `SHA256SUMS.txt` بررسی کنید. برای مک، چون برنامه Notarized نیست، اولین اجرا را با راست‌کلیک → Open انجام دهید؛ اگر پیام «damaged» دیدید: `xattr -dr com.apple.quarantine "/Applications/Kabooky Desktop.app"`.

## صفحهٔ وب دستیار

صفحهٔ <https://salarksashani.github.io/kabooky-desktop/> وقتی داخل برنامهٔ دسکتاپ باز می‌شود، از طریق پل امن برنامه با دستیار محلی گفتگو می‌کند. خارج از برنامه، این صفحه هیچ دسترسی‌ای به کامپیوتر ندارد و فقط پیام «فقط داخل کابوکی دسکتاپ کار می‌کند» را نشان می‌دهد.

این صفحه از هیچ منبع خارجی (فونت، اسکریپت یا تصویر) بارگذاری نمی‌کند و CSP سخت‌گیرانه دارد. تغییرات این صفحه از طریق GitHub Pages فوراً در برنامه اعمال می‌شود؛ نیازی به انتشار نسخه جدید برنامه نیست.

## امنیت در یک نگاه

- دسترسی اصلی به کامپیوتر به‌طور پیش‌فرض **خاموش** است و فقط از پنجرهٔ محلی «مرکز دسترسی سیستم» روشن می‌شود.
- فایل‌ها فقط داخل پوشه‌هایی که خودتان مجاز کرده‌اید در دسترس‌اند؛ پوشه‌ها و فایل‌های حساس (کلیدها، رمزها، پروفایل مرورگر، داده‌های برنامه) همیشه مسدودند.
- نوشتن فایل، Word/Excel، اجرای برنامه و فرمان سیستم به‌طور پیش‌فرض **نیاز به تأیید شما** دارند. دکمهٔ تأیید فقط در پنجرهٔ محلی است، نه در وب.
- کنترل صفحه با نشست کوتاه (۱۰ دقیقه) و با نوار «در حال کنترل» و دکمهٔ توقف انجام می‌شود.
- اجرای فرمان سیستم به‌طور پیش‌فرض خاموش است.
- کلید API در ویندوز با Windows DPAPI و در مک با Keychain رمز می‌شود و به صفحه‌های وب فرستاده نمی‌شود.
- برنامه با دسترسی معمولی کاربر اجرا می‌شود و UAC (ویندوز) یا دسترسی Administrator (مک) را دور نمی‌زند.
- در مک، macOS برای دیدن صفحه «Screen Recording» و برای کنترل ماوس/کیبورد «Accessibility» می‌خواهد؛ این مجوزها فقط از System Settings داده می‌شوند.

راهنمای کامل استفاده، ساخت، محدودیت‌ها و عیب‌یابی در مستندات بستهٔ تحویلی (ریپوی خصوصی) قرار دارد. خلاصهٔ فنی معماری در همین بسته تحویل داده شده است.

## فایل‌های این مخزن

| مسیر | توضیح |
|---|---|
| `docs/index.html` | ساختار صفحه گفتگو |
| `docs/app.js` | منطق گفتگو، نمایش پیشرفت ابزارها و پیام‌های تأیید |
| `docs/app.css` | ظاهر راست‌به‌چپ |
| `docs/logo.png` | نشان کابوکی |
