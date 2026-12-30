/* إعدادات البوت في مكان واحد: المزوّد والموديل وحد الاسترجاع.
   النسخة الستاتيك بتقرا PROVIDER/PROVIDER_ENDPOINT/PROVIDER_MODEL،
   والنسخة اللي على دالة سيرفر (فيرسل) بتاخد نفس القيم من متغيرات البيئة. */
(function(root){
  const cfg = {
    // المزوّد المجاني اللي بيشتغل من غير أي مفتاح (النسخة الستاتيك)
    provider: 'pollinations',
    providerEndpoint: 'https://text.pollinations.ai/openai',
    providerModel: 'openai',
    // الموديلات على OpenRouter (النسخة اللي على دالة سيرفر بس — المفتاح مش بيوصل للمتصفح)
    // الترتيب: Nemotron (أكبر نسخة مجانية) → المزوّد العام المجاني (بدون أي مفتاح).
    // سلسلة موديلات: بيجرّبها بالترتيب، ولو كلها فشلت (429/5xx) بيرجع للمزوّد العام
    openrouterModels: ['nvidia/nemotron-3-ultra-550b-a55b:free','particle-ai/particle-1:free','nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free','google/gemma-4-31b-it:free'],
    openrouterModel: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    // حد الاسترجاع: تحت الرقم ده البوت بيقول «مش عندي رد» ومش بيسأل الموديل أصلاً
    minScore: 10.0,
    // نسبة كلمات السؤال اللي لازم تكون في عنوان/مقدمة أفضل صفحة (بوابة التطابق الموضوعي)
    minTitleOverlap: 0.15,
    // استثناء آمن: عنوان مطابق جدًا (السؤال هو عنوان الصفحة) يسمح بدرجة نص أقل
    strongOverlap: 0.6,
    strongOverlapMinScore: 6.0,
    // مسار إنقاذ: سؤال بصياغة مختلفة جدًا عن العنوان — بيعدّي لو التوسيع جاب نتيجة قوية جدًا
    // مطابقة نص الصفحة (تغطية كلمات السؤال في نص الصفحة) — بتقبل صياغات بعيدة عن العنوان
    bodyCoverageMinScore: 12.0,
    bodyCoverageMinRatio: 0.5,
    rescueMinScore: 18.0,
    rescueMinOverlap: 0.30,
    // نسبة الكلمات اللي المكتبة ما شافتهاش قبل كده اللي تعتبر السؤال برّه المكتبة
    unknownTermRatio: 0.25,
    maxHits: 5,
    maxHitsToModel: 4
  };
  if(typeof module!=='undefined'&&module.exports) module.exports=cfg;
  else root.BASAIR_CONFIG=cfg;
})(typeof window!=='undefined'?window:globalThis);
