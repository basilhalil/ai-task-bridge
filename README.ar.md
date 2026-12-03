# جسر مهام الذكاء الاصطناعي

[![حالة الاختبارات](https://github.com/basilhalil/ai-task-bridge/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/basilhalil/ai-task-bridge/actions/workflows/ci.yml)

سير عمل مشترك بملفات Markdown للتخطيط في Claude Code والتنفيذ في Codex. يحتفظ كل ملف مهمة بالخطة والحالة وآخر نقطة متابعة داخل `.ai/` كي يتمكن أي من المساعدين من استئناف العمل.

[English](README.md)

## البداية السريعة

1. استخدم Node.js 22 أو أحدث وشغّل `npx ai-task-bridge init --lang ar` من مجلد مشروعك. راجع الخطة وأكّد التثبيت.
2. قل لـ Claude Code «خطط: <الميزة>». عند أول مهمة، اطلب منه أيضًا تعبئة `.ai/PROJECT.md` من المستودع.
3. قل لـ Codex «نفذ <رقم المهمة>» مستخدمًا الرقم الذي أعطاك إياه Claude.

يتاح أمر npm بعد النشر. من نسخة محلية للمصدر، شغّل `node /path/to/ai-task-bridge/bin/atb.js init --dir /path/to/project --lang ar`.

## الأوامر

| الأمر | الغرض |
| --- | --- |
| `atb init` | التثبيت مع خيارات `--dir` و`--prefix` و`--lang`. |
| `atb update` | تحديث الكتل المدارة وملفات البروتوكول التي لم تُعدّل محليًا. |
| `atb doctor --budget` | فحص التثبيت وبيانات المهام وحد السياق البالغ 8 KiB. |
| `atb status --write` | إعادة توليد فهرس المهام. احذف `--write` للمعاينة. |

استخدم `--dry-run` لمعاينة التثبيت أو التحديث. تتطلب الكتابة في جلسة غير تفاعلية الخيار `--yes`. تعمل الأداة محليًا بلا تبعيات تشغيل.

## التشغيل التلقائي (اختياري)

بعد تثبيت أداتَي Codex وClaude Code وتسجيل الدخول إليهما، عاين خطوات مهمة موجودة باستخدام `atb run ATB-0004 --dry-run`، ثم نفّذ `atb run ATB-0004`. ينتقل الأمر من التنفيذ إلى المراجعة ويتابع الإصلاحات المطلوبة. راجع [دليل التشغيل التلقائي](docs/auto-run.md).

راجع [البدء والأسئلة الشائعة](docs/quickstart.md)، و[البروتوكول](docs/protocol.md)، و[الترحيل من v2.0](docs/migration.md).
