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
    openrouterModel: 'nvidia/nemotron-3.5-super-vl:free',
    openrouterFallbackModel: null,
    // حد الاسترجاع: تحت الرقم ده البوت بيقول «مش عندي رد» ومش بيسأل الموديل أصلاً
    minScore: 10.0,
    // نسبة كلمات السؤال اللي لازم تكون في عنوان/مقدمة أفضل صفحة (بوابة التطابق الموضوعي)
    minTitleOverlap: 0.15,
    // استثناء آمن: عنوان مطابق جدًا (السؤال هو عنوان الصفحة) يسمح بدرجة نص أقل
    strongOverlap: 0.6,
    strongOverlapMinScore: 6.0,
    // نسبة الكلمات اللي المكتبة ما شافتهاش قبل كده اللي تعتبر السؤال برّه المكتبة
    unknownTermRatio: 0.25,
    maxHits: 5,
    maxHitsToModel: 4
  };
  if(typeof module!=='undefined'&&module.exports) module.exports=cfg;
  else root.BASAIR_CONFIG=cfg;
})(typeof window!=='undefined'?window:globalThis);
