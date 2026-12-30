# زر «ابعتهولي على واتساب» (whatsapp.js)

الزرار ده بيبني رسالة كاملة — **الرد + المصادر + لينك الصفحة** — ويفتحها في واتساب على
`https://wa.me/?text=<النص مرمّز>`، من غير أي حساب ولا رقم ولا توكن. الزائر يختار يبعتها
لنفسه أو لأي حد.

## نقط الربط (لو اتعدّلت `app.js`، خلّيها)

1. `index.html`: `<script src="whatsapp.js?v=13"></script>` **قبل** `app.js`.
2. `app.js` → `renderAnswer`: آخر سطر
   `if(window.YaqeenWA) window.YaqeenWA.attach(box, data, data._q || '');`
3. `app.js` → `renderMissing`: آخر سطر
   `if(window.YaqeenWA) window.YaqeenWA.attach(box, {answer:'...'}, q);`
4. `app.js` → `handle`: `data._q=q;` قبل `renderAnswer(box,data)`.

ولو النقط دي اتشالت، `whatsapp.js` فيه مراقب DOM بيضيف الزرار لأي رد ظهر في الشات
(بيتجاهل رسالة الترحيب وحالة «بيرد…»).

## حدود

- أقصى طول للرابط ٣٠٠٠ حرف (`MAX_URL`). الترميز للعربي بياخد ٦ حروف لكل حرف، يعني ~٥٠٠ حرف عربي.
  الترتيب عند التجاوز: يسيب السؤال ← يسيب أول مصدر بس ← يقص الرد عند آخر جملة ويحط لينك الصفحة.
- المصادر بتتاخد من `data.sources` (title / url / cites) زي ما الـ API بيرجّعها.
