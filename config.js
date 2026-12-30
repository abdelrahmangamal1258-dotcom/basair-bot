/* إعدادات البوت في مكان واحد: المزوّد والموديل وحد الاسترجاع.
   النسخة الستاتيك بتقرا PROVIDER/PROVIDER_ENDPOINT/PROVIDER_MODEL،
   والنسخة اللي على دالة سيرفر (فيرسل) بتاخد نفس القيم من متغيرات البيئة. */
(function(root){
  const cfg = {
    // المزوّد المجاني اللي بيشتغل من غير أي مفتاح (النسخة الستاتيك)
    provider: 'pollinations',
    providerEndpoint: 'https://text.pollinations.ai/openai',
    providerModel: 'openai',
    // الموديل على OpenRouter (النسخة اللي على دالة سيرفر بس — المفتاح مش بيوصل للمتصفح)
    // Qwen على OpenRouter مش مجاني حاليًا (مفيش أي موديل Qwen بـ:free) — فلو الحساب مفيهوش رصيد،
    // الكود بيرجع تلقائيًا للموديل المجاني تحت.
    openrouterModel: 'qwen/qwen4-35b-a3b',
    openrouterFallbackModel: 'z-ai/glm-5.3:free',
    // حد الاسترجاع: تحت الرقم ده البوت بيقول «مش عندي رد» ومش بيسأل الموديل أصلاً
    minScore: 7.0,
    // نسبة الكلمات اللي المكتبة ما شافتهاش قبل كده اللي تعتبر السؤال برّه المكتبة
    unknownTermRatio: 0.25,
    maxHits: 5,
    maxHitsToModel: 4
  };
  if(typeof module!=='undefined'&&module.exports) module.exports=cfg;
  else root.BASAIR_CONFIG=cfg;
})(typeof window!=='undefined'?window:globalThis);
