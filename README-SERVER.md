# متغيرات البيئة المطلوبة (أسماء بس — القيم تتحط في فيرسل مش في الريبو)

| المتغير | إلزامي؟ | الغرض |
|---|---|---|
| `OPENROUTER_API_KEY` | أيوه للنسخة اللي على السيرفر | مفتاح الموديل. محفوظ في الڤولت، مش في الكود. |
| `GITHUB_TOKEN` | أيوه للطابور | إنشاء issues للأسئلة المفقودة + قراءة حالتها. |
| `GITHUB_REPO` | أيوه للطابور | `owner/repo` اللي بيتسجل فيه الطابور، مثال `abdelrahmangamal1258-dotcom/basair-bot`. |
| `OPENROUTER_MODEL` | اختياري | الافتراضي من `config.js` (`google/gemma-4-31b-it:free`). |
| `LLM_PROVIDER` | اختياري | `openrouter` أو `pollinations`. الافتراضي: openrouter لو المفتاح موجود، وإلا pollinations. |
| `POLLINATIONS_MODEL` | اختياري | موديل المزوّد الاحتياطي (افتراضي `openai`). |
| `MIN_SCORE` | اختياري | حد بوابة الاسترجاع (افتراضي 10 من `config.js`). |

## نقاط الـAPI
- `POST /api/chat` — `{q, history}` → `{found, verdict, answer, sources[], provider}`.
- `POST /api/report` — `{q, ref?}` → `{ref, queued, issue, url}`. بيولّد `BSR-####` بأرقام ٢–٩.
- `GET /api/ref?ref=BSR-3742` → `{ref, status: queued|answered|unknown, question, url}`.

## ملاحظة نشر
النسخة الستاتيك على GitHub Pages بتكمل تشتغل من غير أي متغيرات (بتستخدم المزوّد العام من المتصفح).
لو الصفحة على نفس النطاق اللي فيه الدوال، `app.js` بيستخدم `/api/chat` تلقائيًا ويرجع للمزوّد العام لو فشل.
