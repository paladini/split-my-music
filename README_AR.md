<div align="center" dir="rtl">

# Split My Music

**تطبيق ذاتي الاستضافة لفصل الصوت بالذكاء الاصطناعي — افصل الأصوات والموسيقى والطبل والباس والغيتار والبيانو من أي أغنية عبر واجهة ويب نظيفة وخاصة.**

[![CI](https://github.com/paladini/split-my-music/actions/workflows/ci.yml/badge.svg)](https://github.com/paladini/split-my-music/actions/workflows/ci.yml)
[![Release](https://github.com/paladini/split-my-music/actions/workflows/release.yml/badge.svg)](https://github.com/paladini/split-my-music/actions/workflows/release.yml)
[![Docker Hub](https://img.shields.io/docker/pulls/paladini/split-my-music?logo=docker&label=Docker%20Hub)](https://hub.docker.com/r/paladini/split-my-music)
[![GitHub Release](https://img.shields.io/github/v/release/paladini/split-my-music)](https://github.com/paladini/split-my-music/releases)
[![Python 3.12](https://img.shields.io/badge/python-3.12-3776ab?logo=python&logoColor=white)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](LICENSE)

[English](README.md) · [Português (Brasil)](README_PT-BR.md) · [Docker Hub](https://hub.docker.com/r/paladini/split-my-music) · [سجل التغييرات](CHANGELOG.md) · [الأمان](SECURITY.md)

</div>

---

<div dir="rtl">

![واجهة Split My Music الرئيسية](docs/screenshots/main-interface.png)

Split My Music تطبيق ويب خفيف ذاتي الاستضافة، يعتمد على [`python-audio-separator`](https://github.com/nomadkaraoke/python-audio-separator). اسحب ملفًا صوتيًا، واختر هدف الفصل، واستمع إلى كل مسار منفصل مباشرة في المتصفح، ثم حمّل المسارات فرديًا أو داخل ملف `.zip` واحد.

تعمل جميع المعالجة محليًا على جهازك أو خادمك أو NAS — **ولا تغادر ملفاتك الصوتية الخادم أبدا**.

## لماذا Split My Music؟

استخدام نماذج فصل مصادر الموسيقى مفتوحة المصدر يتطلب عادة حفظ خيارات سطر الأوامر، والتعامل مع إصدارات PyTorch وCUDA وONNX، وتخمين أسماء نماذج غامضة. يبسط Split My Music المهمة إلى ثلاث خطوات:

1. **اختر أغنية** — يدعم MP3 وWAV وFLAC وM4A وAAC وOGG وOPUS.
2. **اختر ما تريد فصله** — الصوت والموسيقى؛ الصوت والطبل والباس والباقي؛ أو الفرقة الكاملة بستة مسارات.
3. **استمع وحمّل** — استمع إلى كل مسار في المتصفح، ثم صدّره بصيغة WAV أو FLAC أو MP3.

![نتائج الفصل مع مشغلات الصوت](docs/screenshots/results-player.png)

## المزايا الرئيسية

- واجهة بسيطة بلا مصطلحات مع لوحة متقدمة اختيارية لاختيار النموذج.
- معالجة مجمعة للمجلدات: اختر مجلدًا لمعالجة ملفات الصوت المدعومة واحدًا تلو الآخر، مع عرض نتيجة كل ملف وأخطائه بشكل مستقل.
- يعرض فقط المسارات التي يستطيع النموذج المختار إنتاجها فعليًا.
- متابعة حقيقية لمراحل المعالجة، من رفع الملف إلى حفظ المسارات.
- حفظ نماذج الذكاء الاصطناعي في ذاكرة تخزين مستمرة حتى لا تُحمّل إلا مرة واحدة.
- حفظ القنوات ونسب العينة قدر الإمكان، مع تحويل مصادر الصوت متعددة القنوات إلى استريو بأمان.
- قائمة أعمال محدودة مع حماية من نفاد الذاكرة والمساحة وتنظيف النتائج القديمة.
- واجهة Next.js متجاوبة ومُصيّرة على الخادم، مع مسارات قابلة لإعادة الفتح للصفحة الرئيسية والمهام.

---

## البدء السريع — Docker على المعالج CPU

### الخيار الأول: صور جاهزة من Docker Hub

```bash
docker network create split-my-music
docker run -d \
  --name split-my-music-api \
  --network split-my-music \
  --network-alias api \
  -v split-models:/data/models \
  -v split-jobs:/data/jobs \
  --restart unless-stopped \
  paladini/split-my-music-api:latest
docker run -d \
  --name split-my-music \
  --network split-my-music \
  -p 7860:3000 \
  --restart unless-stopped \
  paladini/split-my-music:latest
```

### الخيار الثاني: Docker Compose

```bash
git clone https://github.com/paladini/split-my-music.git
cd split-my-music
docker compose up -d
```

افتح <http://localhost:7860>. تعرض واجهة Next.js الصفحات وتُمرّر طلبات API إلى خدمة FastAPI الداخلية. عند الاستخدام الأول، يُحمّل النموذج مرة واحدة ويُحفظ في المجلد المستمر `model-cache`. توجد النتائج تحت `./data/jobs` ويتم حذفها تلقائيًا بعد 24 ساعة افتراضيًا.

---

## البدء السريع — NVIDIA GPU

### متطلبات المضيف

- معالج رسومي NVIDIA يدعم CUDA 13، وتعريف برمجى للإصدار 580 أو أحدث يعمل أمر `nvidia-smi`.
- تثبيت NVIDIA Container Toolkit وتهيئته مع Docker.
- لن تحتاج صورة Docker إلى دعم Apple Silicon أو وحدات AMD أو Intel الرسومية المسرّعة داخل Linux.

```bash
docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d --build
```

يبدّل هذا الإعداد خدمة API إلى صورة GPU؛ وتبقى واجهة Next.js كما هي. المنفذ `7860` منشور للواجهة فقط.

لتشغيل صورة GPU مباشرةً:

```bash
docker run -d \
  --name split-my-music-api \
  --network split-my-music \
  --network-alias api \
  --gpus all \
  -v split-models:/data/models \
  -v split-jobs:/data/jobs \
  --restart unless-stopped \
  paladini/split-my-music-api:gpu
```

شغّل صورة الواجهة من الخيار الأول على الشبكة `split-my-music` نفسها.

يوضح شريط الحالة في واجهة التطبيق `CPU` أو اسم بطاقة NVIDIA حسب اكتشاف PyTorch لجهاز CUDA نشط.

---

## النماذج وصيغ الإخراج

| الهدف | النموذج | المسارات الناتجة |
| --- | --- | --- |
| الصوت والموسيقى الافتراضي | `UVR-MDX-NET-Inst_HQ_3.onnx` | الصوت والموسيقى |
| وضوح صوت أعلى | `Kim_Vocal_2.onnx` | الصوت والموسيقى |
| كاريوكي | `UVR_MDXNET_KARA_2.onnx` | الصوت والموسيقى |
| أربعة مسارات | `htdemucs.yaml` | الصوت والطبل والباس والباقي |
| الفرقة الكاملة | `htdemucs_6s.yaml` | الصوت والطبل والباس والغيتار والبيانو والباقي |
| جودة استوديو | `model_bs_roformer_ep_317_sdr_12.9755.ckpt` | الصوت والموسيقى |

صيغ الإخراج المتاحة هي:

- **WAV:** غير مضغوط وبدون فقدان.
- **FLAC:** مضغوط وبدون فقدان.
- **MP3:** معدل 320 كيلوبت في الثانية.

يدعم الإدخال صيغ `MP3` و`WAV` و`FLAC` و`M4A` و`AAC` و`OGG` و`OPUS`. يتم تحويل الملفات التي تحتوي على أكثر من قناتين إلى ستريو قبل الفصل.

---

## الخصوصية والأمان

- تتم المعالجة بالكامل على جهاز الخادم الذي تشغّل عليه Split My Music.
- لا ينتقل الملف إلى خادم خارجي؛ يحدث الاتصال الخارجي فقط لتنزيل وزن النموذج عند الاستخدام الأول.
- تُنظف أسماء الملفات المدخلة ولا تُستخدم لبناء أوامر shell.
- لا يحتوي التطبيق على نظام تسجيل دخول، ولذلك يُنصح بتشغيله على localhost أو شبكة منزلية خاصة فقط.
- لا تعرضه مباشرة على الإنترنت العام دون HTTPS ومصادقة ووكيل عكسي محدود.
- عالج فقط الأصوات التي تملك الحق في استخدامها واحترم قوانين حقوق النشر.

---

## التطوير والاختبارات

المتطلبات: **Python 3.12** و**[uv](https://docs.astral.sh/uv/)** و**FFmpeg** مع وجود `ffmpeg` و`ffprobe` في متغير `PATH`.

```bash
uv python install 3.12
uv sync --extra cpu --group dev
uv run python main.py
```

وفي نافذة طرفية أخرى:

```bash
cd frontend
npm ci
npm run dev
```

افتح <http://localhost:3000>. تستخدم الواجهة `http://127.0.0.1:7860` للـ API افتراضيًا؛ غيّر `API_ORIGIN` عند الحاجة.

تشغيل الاختبارات:

```bash
uv run pytest -m "not real_model"   # اختبارات سريعة ووحدة وتكامل
uv run pytest -m real_model         # ينزل نحو 64 ميغابايت ويشغّل نموذجًا فعليًا على CPU
uv run pytest -v                    # مجموعة الاختبارات كاملة
```

---

## المساهمة والترخيص

نرحب بالمساهمات. راجع [`CONTRIBUTING.md`](CONTRIBUTING.md) و[`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

- ترخيص كود المشروع: **MIT** ضمن [`LICENSE`](LICENSE).
- نماذج الذكاء الاصطناعي والمكتبات الخارجية تخضع لتراخيصها الخاصة؛ راجع [`THIRD_PARTY.md`](THIRD_PARTY.md).
- للإبلاغ عن ثغرة أمان، راجع [`SECURITY.md`](SECURITY.md).

</div>
