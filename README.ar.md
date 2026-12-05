# جسر مهام الذكاء الاصطناعي

[![حالة الاختبارات](https://github.com/basilhalil/ai-task-bridge/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/basilhalil/ai-task-bridge/actions/workflows/ci.yml)

سير عمل مشترك بملفات Markdown للتخطيط في Claude Code والتنفيذ في Codex. يحتفظ كل ملف مهمة بالخطة والحالة وآخر نقطة متابعة داخل `.ai/` كي يتمكن أي من المساعدين من استئناف العمل.

[English](README.md)

## البداية السريعة

1. استخدم Node.js 22 أو أحدث وشغّل `npx ai-task-bridge init --lang ar` من مجلد مشروعك. راجع الخطة وأكّد التثبيت.
2. قل لـ Claude Code «خطط: <الميزة>». عند أول مهمة، اطلب منه أيضًا تعبئة `.ai/PROJECT.md` من المستودع.
3. قل لـ Codex «نفذ <رقم المهمة>» مستخدمًا الرقم الذي أعطاك إياه Claude.

أو اترك الخطوة 1 لـ Claude Code. الصق هذه الرسالة في جلسة Claude Code داخل مشروعك:

```text
ثبّت AI Task Bridge في هذا المشروع. شغّل `npx ai-task-bridge init --lang ar --dry-run` واعرض عليّ الخطة. بعد موافقتي أعد تشغيله مع `--yes`. ثم شغّل `npx ai-task-bridge doctor`، واقرأ `.ai/PROTOCOL.md`، وأخبرني أنك جاهز.
```

لـ[التشغيل التلقائي الاختياري](docs/auto-run.md)، قل «خطط وشغّل: <الميزة>» أو استخدم `npx ai-task-bridge run <ID>` لمهمة موجودة.

يعرض التشغيل التلقائي نشاط الوكلاء وتحديثات نقاط التحقق وإشارات استمرار العمل. استخدم `--quiet` لعرض نتائج الخطوات فقط.

يتطلب التشغيل التلقائي مستودع Git، وتثبيت أداتَي Codex CLI وClaude Code وتسجيل الدخول إليهما، وطرفية عادية خارج تطبيق Codex.

على Windows، إذا منعت سياسة تنفيذ PowerShell تشغيل `npx`، فاستخدم `npx.cmd ai-task-bridge init --lang ar`.

يتاح أمر npm بعد النشر. من نسخة محلية للمصدر، شغّل `node /path/to/ai-task-bridge/bin/atb.js init --dir /path/to/project --lang ar`.

## الأوامر

| الأمر | الغرض |
| --- | --- |
| `atb init` | التثبيت مع خيارات `--dir` و`--prefix` و`--lang`. |
| `atb update` | تحديث الكتل المدارة وملفات البروتوكول التي لم تُعدّل محليًا. |
| `atb doctor --budget` | فحص التثبيت وبيانات المهام وحد السياق البالغ 8 KiB. |
| `atb status --write` | إعادة توليد فهرس المهام. احذف `--write` للمعاينة. |
| `npx ai-task-bridge run <ID>` | [تشغيل اختياري](docs/auto-run.md) للتنفيذ والمراجعة والإصلاح. استخدم `--dry-run` للمعاينة. |

استخدم `--dry-run` لمعاينة التثبيت أو التحديث. تتطلب الكتابة في جلسة غير تفاعلية الخيار `--yes`. تعمل الأداة محليًا بلا تبعيات تشغيل.

راجع [البدء والأسئلة الشائعة](docs/quickstart.md)، و[البروتوكول](docs/protocol.md)، و[الترحيل من v2.0](docs/migration.md).
