# ورقة ودبوس (v0.4.0 – Tauri)

كانفس لا نهائي بأوراق لاصقة ودبابيس. الواجهة TypeScript (تتجمّع بـ esbuild)، والغلاف Rust + Tauri 2.

## الهيكل
- `src/` كود الواجهة (TypeScript) ← يتجمّع في `renderer/bundle.js`
- `renderer/` ملفات الواجهة (HTML/CSS)
- `src-tauri/` الغلاف: أوامر Rust لحفظ البيانات وفتح المجلد وتصدير/استيراد الملفات
- `src/platform.ts` الطبقة الوحيدة اللي بتكلّم Tauri، وفيها وضع احتياطي للمتصفح (للتجارب السريعة)

## البناء على GitHub Actions
1. ارفع المشروع على ريبو GitHub.
2. Actions ← **Build desktop app** ← Run workflow.
3. نزّل artifact `waraqa-dabbous-windows`: فيه `waraqa-dabbous.exe` (نسخة محمولة تشتغل مباشرة) ومثبّت NSIS.
4. بعد أول بناء ناجح، حط ملف `src-tauri/Cargo.lock` اللي اتولّد في الريبو عشان البناءات اللي بعده تبقى ثابتة وأسرع.

خطوة `typecheck` أخطاءها **لا توقف** البناء.

لو البناء فشل: ابعت آخر 40 سطر من لوج الخطوة اللي فشلت.

## ملاحظات
- النسخة المحمولة تحتاج WebView2 (موجود في ويندوز 11 وويندوز 10 المحدّث). المثبّت بيحمّله لو ناقص.
- البيانات في `%APPDATA%\pinvas` (`boards.json` و`settings.json`)، نفس مكان نسخ Electron، فلوحاتك القديمة بتتحمّل.
- شريط العنوان مرسوم داخل التطبيق (زراير التصغير والتكبير والإغلاق في الهيدر).

## لو حبيت تشغّله على جهازك
محتاج Node.js 18+ وRust وأدوات C++ من Visual Studio Build Tools:
```bash
npm install
npm run dev
```
