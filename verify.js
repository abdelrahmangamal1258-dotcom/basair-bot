/* مدقّق الأمانة: أي آية/حديث/اقتباس في الرد لازم يكون منسوخ حرفيًا من المقاطع.
   وأي حرف غير عربي (لاتيني/صيني/غيره) في الرد → مرفوض. */
(function(root){
  const AR_OK = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF0-9٠-٩\s.,،؛;:!?؟«»"'()\-–—…\/\\%٪+*_=#@&]/;
  const DIAC=/[\u0610-\u061A\u064B-\u0652\u0653-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  function norm(s){
    return String(s||'').replace(DIAC,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
      .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  }
  // حروف مش عربية
  function foreignChars(text){
    const bad=new Set();
    for(const ch of String(text||'')){
      if(/\s/.test(ch)) continue;
      if(AR_OK.test(ch)) continue;
      bad.add(ch);
    }
    return [...bad];
  }
  // نصوص مقتبسة
  function quotes(text){
    const t=String(text||''); const out=[];
    const re=/[«"]([^»"]{12,400})[»"]/g; let m;
    while((m=re.exec(t))) out.push(m[1].trim());
    return out;
  }
  // إشارات قرآنية: اسم سورة + رقم
  const SURAS='البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس';
  function ayahRefs(text){
    const re=new RegExp('(?:'+SURAS+')\\s*[:\\s]\\s*[٠-٩0-9]{1,3}','g');
    return [...new Set((String(text||'').match(re)||[]).map(x=>norm(x)))];
  }
  // نصوص طويلة تشبه الآية/الحديث (بدون علامات تنصيص): جملة فيها ٦ كلمات+ وتشبه نصًا منقولًا
  function longQuotes(text){
    const parts=String(text||'').split(/[\n.!؟?]+/).map(s=>s.trim()).filter(Boolean);
    return parts.filter(p=>p.split(/\s+/).length>=6 && /^(وَ|إِنَّ|إِنَّ|قَالَ|قال|عَنْ |عن )/.test(p));
  }
  function excerptBlob(docs){
    return norm((docs||[]).map(d=>(d.x||'')+' '+(d.l||'')+' '+(d.t||'')+' '+((d.s||[]).join(' '))).join(' '));
  }
  function check(answer, docs){
    const blob=excerptBlob(docs);
    const problems=[];
    const bad=foreignChars(answer);
    if(bad.length) problems.push({type:'foreign', items:bad.slice(0,8)});
    for(const q of quotes(answer)){
      const nq=norm(q);
      if(nq.length<12) continue;
      // نجيب أطول جزء ونشوفه في المقطع (التطبيع ممكن يغيّر التشكيل)
      if(blob.indexOf(nq)<0){
        // جرّب أول ٦ كلمات
        const head=nq.split(' ').slice(0,6).join(' ');
        if(head.length>=12 && blob.indexOf(head)<0) problems.push({type:'quote', text:q.slice(0,90)});
      }
    }
    for(const a of ayahRefs(answer)){
      if(blob.indexOf(a)<0) problems.push({type:'ayah_ref', text:a});
    }
    for(const lq of longQuotes(answer)){
      const head=norm(lq).split(' ').slice(0,5).join(' ');
      if(head.length>=14 && blob.indexOf(head)<0) problems.push({type:'long_text', text:lq.slice(0,90)});
    }
    return {ok: problems.length===0, problems};
  }
  // إزالة كل حاجة مش مسنودة بدل رفض الرد كله
  function sanitize(answer, docs){
    let t=String(answer||'');
    const blob=excerptBlob(docs);
    // 1) اقتباسات مش موجودة → تتشال
    t=t.replace(/[«"]([^»"]{12,400})[»"]/g,(m,q)=>{
      const nq=norm(q);
      const head=nq.split(' ').slice(0,6).join(' ');
      return (blob.indexOf(nq)>=0 || (head.length>=12 && blob.indexOf(head)>=0)) ? m : '';
    });
    // 2) إشارات قرآنية مش موجودة في المقاطع → تتشال
    const reA=new RegExp('(?:'+SURAS+')\\s*[:\\s]\\s*[٠-٩0-9]{1,3}','g');
    t=t.replace(reA,(m)=>{ const n=norm(m); return blob.indexOf(n)>=0 ? m : ''; });
    // 3) حروف أجنبية → تتشال
    t=[...t].filter(ch=>/\s/.test(ch)||AR_OK.test(ch)).join('');
    // 4) سطور فاضية زيادة
    t=t.replace(/[ \t]{2,}/g,' ').replace(/\n{3,}/g,'\n\n').trim();
    return t;
  }
  const api={check, sanitize, foreignChars, quotes, ayahRefs, norm};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.BasairVerify=api;
})(typeof window!=='undefined'?window:globalThis);
