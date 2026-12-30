/* إعدادات البوت في مكان واحد: المزوّد والموديل وحد الاسترجاع.
   النسخة الستاتيك بتقرا PROVIDER/PROVIDER_ENDPOINT/PROVIDER_MODEL،
   والنسخة اللي على دالة سيرفر (فيرسل) بتاخد نفس القيم من متغيرات البيئة. */
(function(root){
  const cfg = {
    // المزوّد المجاني اللي بيشتغل من غير أي مفتاح (النسخة الستاتيك)
    provider: 'pollinations',
    providerEndpoint: 'https://text.pollinations.ai/openai',
    providerModel: 'openai',
    // حد الاسترجاع: تحت الرقم ده البوت بيقول «مش عندي رد» ومش بيسأل الموديل أصلاً
    minScore: 6.0,
    maxHits: 4,
    maxHitsToModel: 3
  };
  if(typeof module!=='undefined'&&module.exports) module.exports=cfg;
  else root.BASAIR_CONFIG=cfg;
})(typeof window!=='undefined'?window:globalThis);
