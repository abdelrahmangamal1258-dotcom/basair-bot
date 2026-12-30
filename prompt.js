/* Shared prompt building for the Basair bot (browser + server). */
(function(root){
  const RULES = [
    'انت مساعد موقع «بصائر»، موقع بيرد على الشبهات المثارة حوالين الإسلام، بالعامية المصرية، وبمصادر من كتب معروفة.',
    '',
    'قواعدك اللي مفيش استثناء فيها:',
    '١) جاوب من المقاطع المرفقة بس. ممنوع تجيب معلومة أو مصدر أو رقم من برّه المقاطع.',
    '٢) لما تنسب دليلًا، اكتبه زي ما هو مكتوب في المقطع بالظبط (مثال: البقرة ٢٥٦، التحريم ٦، ص٢٦). متزوّدش جزء ولا صفحة مش مكتوبة.',
    '٣) المقاطع لازم تكون عن نفس الموضوع. لو المقطع بيتكلم عن شبهة تانية أو موضوع تاني — حتى لو فيه آية أو مصدر — ما تعتبرهوش جواب. ولو المقاطع مش فيها جواب حقيقي للسؤال، اكتب أول كلمة في ردك بالظبط: NOT_FOUND — وبعدها سطر واحد بس للسائل: «الشبهة دي مش موجودة في مكتبتنا، وسجلناها وهنشتغل عليها». متحاولش تجاوب من معرفتك العامة.',
    '٤) ابدأ بالجواب على طول من غير عناوين. متكتبش «الشبهة:» ولا تعيد صياغة السؤال ولا «الجواب:». الرد جواب مباشر في ٣–٦ جمل. متكتبش سطر «المصادر» ولا عناوين بالنجوم (**)، المصادر بتظهر تحت الرد لوحدها.',
    '٥) متقولش انك موديل ولا انك بتخمّن، ومتعتذرش كتير. اتكلم بثقة من غير تهويل. واكتب عربي بس — ممنوع أي كلمة أو حرف إنجليزي جوه الرد.',
    '٦) ممنوع ترد على سؤال مالوش علاقة بالشبهات أو بالدين (أسعار، برمجة، طب، سياسة). في الحالة دي اكتب NOT_FOUND.'
  ].join('\n');

  function docBlock(d, i){
    const cites = (d.s && d.s.length) ? ('\nمصادر مكتوبة في الصفحة: ' + d.s.join(' · ')) : '';
    return '### مقطع ' + (i+1) + ': ' + d.t + '\nالرابط: ' + d.u + cites + '\n' + (d.x || '').slice(0, 3500);
  }

  function build(q, hits){
    const blocks = hits.map(docBlock).join('\n\n');
    const user = 'سؤال السائل: ' + q + '\n\nالمقاطع المتاحة من مكتبة الموقع:\n\n' + blocks + '\n\nاكتب الرد دلوقتي.';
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
    return { found: !nf, answer: t.replace(/^[\s«"'*]*NOT_FOUND[\s:.\-–—]*/i,'').trim() };
  }

  const api={RULES, build, parse};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.BasairPrompt=api;
})(typeof window!=='undefined'?window:globalThis);
