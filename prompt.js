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
    'أول حاجة في أي رد: سطر حكم واحد بالشكل ده بالظبط (مفيش أي كلام قبله):',
    'VERDICT: full   ← لو المقاطع فيها جواب حقيقي للسؤال',
    'VERDICT: partial ← لو جزء من السؤال بس متغطي',
    'VERDICT: none    ← لو المقاطع مش بتجاوب السؤال (بتتكلم في نفس الموضوع مش كفاية)',
    'وبعده سطر: USE: أرقام المقاطع اللي هتستخدمها (مثال: USE: 1,3).',
    'وبعده سطر: QUOTE: جملة واحدة حرفية من المقطع اللي بتجاوب السؤال، منقولة بالحرف زي ما هي (من غير تصرف). لو مفيش جملة بتجاوب السؤال، اكتب QUOTE: NONE.',
    'وبعد كده الرد نفسه. لو VERDICT: none، متكتبش أي رد خالص بعد السطرين دول.',
    'لو السؤال بيدّعي وجود صفحة أو شبهة أو رقم شبهة في الموقع، ومافيش مقطع بالاسم/الرقم ده، يبقى VERDICT: none — وده مش معناه إنك تخترع محتواها.',
    '',
    'الأمانة (دي اللي مفيش فيها تنازل):',
    '• أي كلام ديني أو رد على شبهة لازم يكون من المقاطع المرفقة بس. ممنوع تجيب معلومة أو مصدر أو رقم آية أو صفحة من برّه المقاطع.',
    '• لو السؤال ديني/شبهة ومفيش مقاطع بتجاوبه، الحكم VERDICT: none وبس.',
    '• لو المقاطع عن موضوع تاني، ما تعتبرهاش جواب — نفس القاعدة.',
    '• متقولش انت موديل، ومتعتذرش كتير، ومتكتبش عناوين بالنجوم (**). اكتب عربي بس.',
    '• ممنوع تسيب فراغ في نصك (زي «يقول: .» أو «مقابل دفع.») — لو مش لاقي الجزء ده في المقاطع، اشيل الجملة كلها واكتب اللي بعده.',
    '• متبدأش الرد بأي كلام من ترويسة الصفحة (زي «الرئيسية البحث الشبكة») — ده مش جزء من الرد.'
    ].join('\n');

  function docBlock(d, i){
    const cites = (d.s && d.s.length) ? ('\nمصادر مكتوبة في الصفحة: ' + d.s.join(' · ')) : '';
    return '### مقطع ' + (i+1) + ': ' + d.t + '\nالرابط: ' + d.u + cites + '\n' + (d.x || '').slice(0, 3500);
  }

  const MAX_PROMPT_CHARS = 9000; // المزوّد المجاني بيرفض أي prompt أكبر من ~16k، فنسيب هامش
  function build(q, hits, history, strictArabic, fixes, forced){
    let blocks = (hits && hits.length) ? hits.map(docBlock).join('\n\n') : 'مفيش مقاطع مطابقة في المكتبة للسؤال ده.';
    if(blocks.length > MAX_PROMPT_CHARS){
      const per = Math.max(900, Math.floor(MAX_PROMPT_CHARS / Math.max(1, hits.length)) - 120);
      blocks = hits.map((d,i)=>'### مقطع '+(i+1)+': '+d.t+'\nالرابط: '+d.u+
        (((d.s&&d.s.length)?('\nمصادر مكتوبة في الصفحة: '+d.s.join(' · ')):''))+
        '\n'+(d.x||'').slice(0,per)).join('\n\n');
    }
    let ctx = '';
    if(history && history.length){
      ctx = 'المحادثة اللي قبل كده (للفهم بس، ممنوع تنسب منها حاجة):\n' +
        history.slice(-3).map(h=>'السائل: '+String(h.q||'').slice(0,200)+'\nالرد: '+String(h.a||'').slice(0,300)).join('\n---\n') + '\n\n';
    }
    let strict = strictArabic ? '\n\nتنبيه إلزامي: الرد اللي فات طلع فيه كلمة مش عربية. اكتب الرد المرة دي بعربي بالكامل، وممنوع أي حرف لاتيني خالص.\n' : '';
    if(forced){
      strict += '\n\nتنبيه: المقاطع المرفقة دي هي جواب السؤال في مكتبتنا (اتأكدنا آليًا). اكتب الرد منها. لو لسه شايف إنها مش بتجاوب، اكتب VERDICT: none بس.\n';
    }
    if(fixes && fixes.length){
      strict += '\n\nتنبيه إلزامي: الرد اللي فات فيه حاجات مش موجودة حرفيًا في المقاطع:\n- ' + fixes.join('\n- ') +
        '\nشيلها خالص. ممنوع تكتب أي آية أو حديث أو اقتباس مش منسوخ حرفيًا من المقاطع. لو مش قادر تجاوب من غيرها، اكتب VERDICT: none.\n';
    }
    const user = ctx + 'سؤال السائل دلوقتي: ' + q + '\n\nالمقاطع المتاحة من مكتبة الموقع:\n\n' + blocks + '\n\nاكتب الرد دلوقتي.';
    return {
      messages: [
        {role:'system', content: RULES},
        {role:'user', content: user + strict}
      ],
      sources: hits.map(h=>({title:h.t, url:h.u, cites:(h.s||[]).slice(0,8)}))
    };
  }

  function parse(text){
    let t = String(text||'').trim();
    let verdict = null, use = null;
    const mv = t.match(/^\s*VERDICT\s*:\s*(full|partial|none)/i);
    if(mv){ verdict = mv[1].toLowerCase(); t = t.slice(mv[0].length); }
    const mu = t.match(/^\s*USE\s*:\s*([0-9,\s]+)/i);
    if(mu){ use = mu[1].split(',').map(x=>parseInt(x.trim(),10)).filter(n=>!isNaN(n)); t = t.slice(mu[0].length); }
    let quote = null;
    const mq = t.match(/^\s*QUOTE\s*:\s*([\s\S]*?)(?:\n|$)/i);
    if(mq){ quote = mq[1].trim().replace(/^[«"']|[»"']$/g,''); t = t.slice(mq[0].length); if(/^NONE$/i.test(quote)) quote=null; }
    t = t.trim();
    if(verdict === 'none'){
      return {found:false, clarify:false, verdict:'none', use, answer:''};
    }
    const nf = /^[\s«"'*]*NOT_FOUND/i.test(t);
    const cl = /^[\s«"'*]*CLARIFY/i.test(t);
    return {
      found: !nf && !cl,
      clarify: cl,
      verdict: verdict || (nf ? 'none' : 'full'),
      use,
      quote,
      answer: t.replace(/^[\s«"'*]*(NOT_FOUND|CLARIFY)[\s:.\-–—]*/i,'').trim()
    };
  }

  // التحقق: الاقتباس لازم يكون موجود حرفيًا في نص المقاطع (بعد التطبيع)
  function verifyQuote(quote, docs){
    if(!quote) return false;
    const nq = (typeof normQ==='function'? normQ(quote) : quote);
    if(nq.length < 20) return false;
    return (docs||[]).some(d => normQ((d.x||'')+' '+(d.l||'')+' '+(d.t||'')).indexOf(nq) >= 0);
  }
  function normQ(s){
    return String(s||'').replace(/[\u0610-\u061A\u064B-\u0652\u0640]/g,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
      .replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  }

  const api={RULES, build, parse, verifyQuote, normQ};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.BasairPrompt=api;
})(typeof window!=='undefined'?window:globalThis);
