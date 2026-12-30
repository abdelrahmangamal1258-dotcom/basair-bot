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
  function tokens(s){
    const n=norm(s);
    if(!n)return [];
    return n.split(' ').filter(w=>w.length>1&&!STOP.has(w));
  }
  const HUBS=new Set(['/index.html','/questions.html','/search.html','/shubuhat.html','/manhaj.html','/people.html','/minds.html','/ulum.html','/about.html','/shajara.html','/manhaj/masar.html','/net.html']);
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
  function search(idx,q,k){
    k=k||6;
    const qT=[...new Set(tokens(q))];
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
  const api={norm,tokens,build,search};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.BasairSearch=api;
})(typeof window!=='undefined'?window:globalThis);
