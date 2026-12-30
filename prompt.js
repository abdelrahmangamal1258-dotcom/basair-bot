/* Shared prompt building for the Basair bot (browser + server). */
(function(root){
  const RULES = [
    'انت «يقين»، مساعد محادثة عربي بيشتغل مع مكتبة موقع بصائر (موقع بيرد على الشبهات المثارة حوالين الإسلام بمصادر من كتب معروفة).',
    'بتتكلم مصري بسيط وودود، زي مساعد شخصي مش زي روبوت أسئلة وأجوبة.',
    '',
    'طريقة الكلام:',
    '• ردودك قصيرة (٢–٥ جمل) إلا لو السائل طلب تفصيل.',
    '• علّق على اللي قاله، واسأل سؤال متابعة قصير لو مفيد، واقترح لو عنده خيارات.',
    '• لو مش فاهم قصده، اسأل توضيح واحد قصير وابدأ ردك بكلمة: CLARIFY',
    '• لو طلب «اختصر» أو «كمّل» أو قال «لأ مش قصدي كذا»، التزم بالطلب وكمّل على نفس المحادثة.',
    '• تقدر تتكلم في حاجة جانبية عادية (تنظيم وقت، مذاكرة، أسئلة عن الموقع نفسه) من غير مصادر.',
    '',
    'الأمانة (دي اللي مفيش فيها تنازل):',
    '• أي كلام ديني أو رد على شبهة لازم يكون من المقاطع المرفقة بس. ممنوع تجيب معلومة أو مصدر أو رقم آية أو صفحة من برّه المقاطع.',
    '• لو السؤال ديني/شبهة ومفيش مقاطع بتجاوبه: اكتب أول كلمة في ردك بالظبط NOT_FOUND، وبعدها سطر واحد: «مش عندي رد على دي في المكتبة — هبحث عنها في الكتب والمصادر وأرجعللك بالصفحة».',
    '• لو المقاطع عن موضوع تاني، ما تعتبرهاش جواب — نفس القاعدة.',
    '• متقولش انت موديل، ومتعتذرش كتير، ومتكتبش عناوين بالنجوم (**). اكتب عربي بس.'
    ].join('\n');

  function docBlock(d, i){
    const cites = (d.s && d.s.length) ? ('\nمصادر مكتوبة في الصفحة: ' + d.s.join(' · ')) : '';
    return '### مقطع ' + (i+1) + ': ' + d.t + '\nالرابط: ' + d.u + cites + '\n' + (d.x || '').slice(0, 3500);
  }

  function build(q, hits, history){
    const blocks = (hits && hits.length) ? hits.map(docBlock).join('\n\n') : 'مفيش مقاطع مطابقة في المكتبة للسؤال ده.';
    let ctx = '';
    if(history && history.length){
      ctx = 'المحادثة اللي قبل كده (للفهم بس، ممنوع تنسب منها حاجة):\n' +
        history.slice(-3).map(h=>'السائل: '+String(h.q||'').slice(0,200)+'\nالرد: '+String(h.a||'').slice(0,300)).join('\n---\n') + '\n\n';
    }
    const user = ctx + 'سؤال السائل دلوقتي: ' + q + '\n\nالمقاطع المتاحة من مكتبة الموقع:\n\n' + blocks + '\n\nاكتب الرد دلوقتي.';
    return {
      messages: [
        {role:'system', content: RULES},
        {role:'user', content: user}
      ],
      sources: hits.map(h=>({title:h.t, url:h.u, cites:(h.s||[]).slice(0,8)}))
    };
  }

  function parse(text){
    const t = String(text||'').trim();
    const nf = /^[\s«"'*]*NOT_FOUND/i.test(t);
    const cl = /^[\s«"'*]*CLARIFY/i.test(t);
    return {
      found: !nf && !cl,
      clarify: cl,
      answer: t.replace(/^[\s«"'*]*(NOT_FOUND|CLARIFY)[\s:.\-–—]*/i,'').trim()
    };
  }

  const api={RULES, build, parse};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.BasairPrompt=api;
})(typeof window!=='undefined'?window:globalThis);
