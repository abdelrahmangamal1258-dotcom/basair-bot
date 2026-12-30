/* BM25 retrieval over the Basair corpus. Works in browser and Node. */
(function(root){
  const DIACRITICS=/[\u0610-\u061A\u064B-\u0652\u0653-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  const AR_DIGITS={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
  const STOP=new Set(('من في على عن الى إلى مع هذا هذه ذلك تلك التي الذي الذين ما لا لم لن قد كان كانت يكون تكون هو هي هم انا أنا انت أنت احنا ان إ ن أو او ثم لكن كل بعض غير بين عند ليه ليش ازاي إزاي كيف هل يا ده دي دا كده كذلك حيث كما قبل بعد حتى ولا وما فيه فيها منه منها عليه عليها اللي ال').split(/\s+/).filter(Boolean));
  function norm(s){
    if(!s)return '';
    s=String(s).replace(DIACRITICS,'');
    s=s.replace(/[٠-٩]/g,d=>AR_DIGITS[d]||d);
    s=s.replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ة/g,'ه');
    s=s.replace(/[^\p{L}\p{N}\s]/gu,' ');
    return s.toLowerCase().replace(/\s+/g,' ').trim();
  }
  // تجريد خفيف: بيوحّد «بتتناقض/تناقضات/التناقض» على جذر واحد
  const PREFIX=['ال','وال','بال','كال','فال','لل','و','ف','ب','ك','ل'];
  const SUFFIX=['ات','ون','ين','ها','هم','هما','ية','يه','نا','كم','هن'];
  function stem(w){
    let x=w;
    for(const p of PREFIX){ if(x.length-p.length>=3 && x.indexOf(p)===0){ x=x.slice(p.length); break; } }
    for(const suf of SUFFIX){ if(x.length-suf.length>=3 && x.endsWith(suf)){ x=x.slice(0,x.length-suf.length); break; } }
    return x;
  }
  function tokens(s){
    const n=norm(s);
    if(!n)return [];
    return n.split(' ').filter(w=>w.length>1&&!STOP.has(w)).map(stem);
  }
  const HUBS=new Set(['/index.html','/questions.html','/search.html','/shubuhat.html','/manhaj.html','/people.html','/minds.html','/ulum.html','/about.html','/shajara.html','/manhaj/masar.html','/net.html']);
  // توسيع السؤال بمرادفات ومصطلحات الموقع (مش بديل عن البحث، بس بيكمّل الصياغات المختلفة)
  const EXPANSIONS={
    'اخطاء':['مطاعن','لحن','اعراب','نحوي','خطا'],
    'لغويه':['اعراب','نحوي','لغه','لسان'],
    'اعراب':['نحوي','لحن','مطاعن'],
    'ميراث':['مواريث','وصيه','ترکه','انصبه'],
    'وصيه':['ميراث','مواريث','ترکه'],
    'جزيه':['ذمه','اهل الذمه','فتوحات','سيف'],
    'رجم':['حد','حدود','زنا'],
    'شر':['الم','مرض','بلاء','ابتلاء','قدر'],
    'مرض':['الم','بلاء','ابتلاء','شر'],
    'عبوديه':['رق','سبي','ملك يمين'],
    'رق':['عبوديه','سبي'],
    'طلاق':['نساء','مراه','خلع'],
    'مراه':['نساء','طلاق','حجاب','ميراث'],
    'حجاب':['مراه','نساء','لباس'],
    'جهاد':['قتال','حرب','فتوحات','سيف'],
    'سيف':['جهاد','فتوحات','قتال','حرب'],
    'تناقض':['اختلاف','تعارض','مطاعن','نسخ'],
    'نسخ':['تناقض','احكام','ايات'],
    'معجزات':['اعجاز','علمي','قران','نبي'],
    'اعجاز':['معجزات','علمي','قران'],
    'نبي':['محمد','رسول','نبوة','سيره'],
    'محمد':['نبي','رسول','سيره'],
    'ربا':['فايدة','بنوك','اقتصاد'],
    'خمر':['مسكر','شرب','حد'],
    'غناء':['موسيقى','لهو','طرب'],
    'صوره':['تصوير','رسم','تماثيل']
  };
  function expand(q){
    const base=tokens(q);
    const extra=[];
    for(const t of base){
      const ex=EXPANSIONS[t];
      if(ex) for(const e of ex){ const n=norm(e); if(n && base.indexOf(n)<0) extra.push(n); }
    }
    return extra;
  }

  function build(docs){
    const N=docs.length, df=new Map(), docToks=[], lens=[];
    docs.forEach((d,i)=>{
      const tf=new Map();
      const add=(t,w)=>{ if(!t)return; const cur=tf.get(t)||0; tf.set(t,cur+w); };
      tokens(d.t).forEach(t=>add(t,4));
      tokens(d.l).forEach(t=>add(t,2));
      tokens(d.k).forEach(t=>add(t,1));
      tokens(d.x).forEach(t=>add(t,1));
      docToks[i]=tf; lens[i]=[...tf.values()].reduce((a,b)=>a+b,0)||1;
      for(const t of tf.keys()) df.set(t,(df.get(t)||0)+1);
    });
    const avg=lens.reduce((a,b)=>a+b,0)/N;
    return {docs,df,docToks,lens,avg,N};
  }
  function search(idx,q,k,useExpand){
    k=k||6;
    const base=[...new Set(tokens(q))];
    const qT = useExpand===false ? base : [...new Set(base.concat(expand(q)))];
    if(!qT.length) return [];
    const {df,docToks,lens,avg,N}=idx;
    const k1=1.2,b=0.75;
    const scored=[];
    for(let i=0;i<idx.docs.length;i++){
      let s=0;
      const tf=docToks[i], L=lens[i];
      for(const t of qT){
        const f=tf.get(t); if(!f)continue;
        const n=df.get(t)||0;
        const idf=Math.log(1+(N-n+0.5)/(n+0.5));
        s+=idf*(f*(k1+1))/(f+k1*(1-b+b*L/avg));
      }
      // coverage bonus: how many query terms the doc contains at all
      let cov=0; for(const t of qT) if(tf.has(t)) cov++;
      if(s>0){ if(HUBS.has(idx.docs[i].u)) s*=0.35; scored.push({i,s:s*(0.6+0.4*cov/qT.length),cov}); }
    }
    // terms the library has never seen: a strong signal the topic is absent
    const df0=qT.filter(t=>!(df.get(t)>0));
    scored.sort((a,b)=>b.s-a.s);
    const top=scored.slice(0,k).map(x=>({doc:idx.docs[x.i],score:+x.s.toFixed(3),cov:x.cov,q:qT.length}));
    top.meta={qTerms:qT, df0:df0, best:top.length?top[0].score:0};
    return top;
  }
  function titleOverlap(q, doc){
    const qt=new Set(tokens(q));
    const dt=new Set(tokens((doc.t||'')+' '+(doc.l||'')));
    if(!qt.size) return 0;
    let hit=0; for(const t of qt) if(dt.has(t)) hit++;
    return hit/qt.size;
  }
  // نسبة كلمات السؤال اللي موجودة في نص الصفحة نفسها (مش العنوان)
  function bodyCoverage(q, doc){
    const qt=[...new Set(tokens(q))];
    if(!qt.length || !doc) return 0;
    const dt=new Set(tokens(doc.x||''));
    let hit=0; for(const t of qt) if(dt.has(t)) hit++;
    return hit/qt.length;
  }
  function maxTitleOverlap(q, hits){
    if(!hits||!hits.length) return 0;
    return Math.max.apply(null, hits.map(h=>titleOverlap(q,h.doc)));
  }
  // سؤال بيدّعي وجود صفحة/شبهة برقم أو باسم في الموقع
  function claimsPage(q){
    const s=norm(q);
    const num=s.match(/(?:رقم|شبهه رقم)\s*([0-9]{1,4})/);
    const named=s.match(/صفحه[^\n]{0,30}?(?:اسمها|اسمه|باسم|عنوانها|بعنوان)\s*([^\n]{2,60})/);
    return {num: num?num[1]:null, name: named?named[1].trim():null};
  }
  function pageExists(idx, claim){
    if(claim.num){
      const n=claim.num;
      if(idx.docs.some(d=>new RegExp('(^|[^0-9])'+n+'([^0-9]|$)').test((d.t||'')+' '+(d.u||'')))) return true;
      return false;
    }
    if(claim.name){
      const nt=tokens(String(claim.name).replace(/[«»"'،.]/g,' '));
      if(!nt.length) return true;
      return idx.docs.some(d=>{ const dt=new Set(tokens((d.t||'')+' '+(d.u||''))); return nt.every(t=>dt.has(t)); });
    }
    return true;
  }

  // تجمّع: لو ٣ نتايج أو أكتر من نفس الصفحة في أول ٦، دي إشارة موضوعية قوية
  function clusterPage(hits, minCount, minScore){
    if(!hits || hits.length<3) return null;
    const by={};
    for(const h of hits.slice(0,6)){
      const base=h.doc.u.split('#')[0];
      by[base]=by[base]||{n:0,best:0};
      by[base].n++;
      if(h.score>by[base].best) by[base].best=h.score;
    }
    for(const [u,v] of Object.entries(by)){
      if(v.n>=(minCount||3) && v.best>=(minScore||8)) return {page:u, n:v.n, best:v.best};
    }
    return null;
  }
  const api={norm,tokens,build,search,expand,titleOverlap,maxTitleOverlap,bodyCoverage,clusterPage,claimsPage,pageExists};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.BasairSearch=api;
})(typeof window!=='undefined'?window:globalThis);
