/* Basair bot front-end: retrieve locally, ask the server, fall back to a keyless provider. */
(function(){
  const SITE='https://basair-site.vercel.app';
  const CFG=window.BASAIR_CONFIG||{};
  const S=window.BasairSearch;
  const MIN_SCORE=CFG.minScore||6.0;
  const chat=document.getElementById('chat');
  const form=document.getElementById('ask');
  const input=document.getElementById('q');
  const send=document.getElementById('send');
  let idx=null, loading=true;
  const HKEY='yaqeen_hist_v1';
  const QKEY='yaqeen_queue_v1';

  // ===== الطابور والرقم المرجعي =====
  function queue(){ try{ return JSON.parse(localStorage.getItem(QKEY)||'[]'); }catch(e){ return []; } }
  function saveQueue(list){ try{ localStorage.setItem(QKEY, JSON.stringify(list.slice(-50))); }catch(e){} }
  // أرقام من ٢ لـ٩ بس: مفيش 0/O ولا 1/I
  function refFor(q){
    const list=queue();
    const found=list.find(x=>x.q===q);
    if(found) return found.ref;
    let seed=0; for(const ch of String(q)) seed=(seed*31+ch.codePointAt(0))%100000;
    let code=''; let x=seed||7;
    for(let i=0;i<4;i++){ code += String(2 + (x%8)); x=Math.floor(x/8)+i*3; }
    const ref='BSR-'+code;
    list.push({ref, q, ts:Date.now(), status:'queued'});
    saveQueue(list);
    return ref;
  }
  function findRef(text){
    const m=String(text||'').match(/BSR\s*-?\s*([0-9]{4})/i);
    if(!m) return null;
    const ref='BSR-'+m[1];
    return {ref, item: queue().find(x=>x.ref===ref) || null};
  }
  let hist=[];
  try{ hist=JSON.parse(localStorage.getItem(HKEY)||'[]'); }catch(e){ hist=[]; }
  function saveHist(){ try{ localStorage.setItem(HKEY, JSON.stringify(hist.slice(-6))); }catch(e){} }
  // متابعة ولا سؤال جديد؟ (التاريخ بيتحط في البرومبت بس لو الكلام متابعة)
  function isFollowUp(q){
    const t=String(q||'').trim();
    if(S.tokens(t).length <= 4) return true;
    return /^(طب|و\s|ولا|كمّل|كمل|اختصر|بس|ليه|ليه؟|ازاي يعني|مقصدي|قصدي|لأ|لا\s|صح|تمام|طيب|وبعدين|وإيه|وايه)/.test(t);
  }
  function isCorrection(q){ return /^(لأ|لا\s|مش قصدي|قصدي|أقصد|انا اقصد|غلط|مش كده|بس\s)/.test(q.trim()); }

  function isUnknown(res,q){
    const m=res.meta||{};
    const best=res.length?res[0].score:0;
    const ov=S.maxTitleOverlap(q,res);
    if(!res.length) return true;
    const passNormal = best>=(CFG.minScore||10) && ov>=(CFG.minTitleOverlap||0.15);
    const passStrong = ov>=(CFG.strongOverlap||0.6) && best>=(CFG.strongOverlapMinScore||6);
    let passBody=false;
    if(!passNormal && !passStrong && res.length){
      const bc=S.bodyCoverage(q,res[0].doc);
      passBody = best>=(CFG.bodyCoverageMinScore||12) && bc>=(CFG.bodyCoverageMinRatio||0.6);
    }
    // مسار الإنقاذ: إعادة بحث بتوسيع المرادفات
    let passRescue=false, cluster=null;
    if(!passNormal && !passStrong && idx && q){
      const wide=S.search(idx,q,6,true);
      cluster=S.clusterPage(wide,3,8);
      if(cluster) passRescue=true;
      const re=wide.slice(0,3);
      const be=re.length?re[0].score:0, oe=S.maxTitleOverlap(q,re);
      passRescue = passRescue || (be>=(CFG.rescueMinScore||18) && oe>=(CFG.rescueMinOverlap||0.3));
    }
    if(!passNormal && !passStrong && !passBody && !passRescue) return true;
    // سؤال بيدّعي وجود صفحة/شبهة برقم أو اسم مش موجودة
    if(q){ const c=S.claimsPage(q); if(!S.pageExists(idx,c)) return true; }
    return false;
  }

  function el(tag, cls, text){ const e=document.createElement(tag); if(cls)e.className=cls; if(text!=null)e.textContent=text; return e; }
  function scroll(){ window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'}); }

  function addUser(text){ const m=el('div','msg user',text); chat.appendChild(m); scroll(); return m; }
  function addBot(){ const m=el('div','msg bot'); const t=el('div','typing'); t.innerHTML='<i></i><i></i><i></i>'; m.appendChild(t); chat.appendChild(m); scroll(); return m; }

  function fmt(text){
    let s=String(text||'').replace(/\*\*/g,'');
    // شبكة أمان: أي سطر مفاتيح داخلي أو مسار ملف يتشال قبل العرض
    let lines=s.split('\n');
    const heads=lines.map((l,i)=>/^\s*(المصادر|المصدر)\s*:?\s*$/.test(l)?i:-1).filter(i=>i>=0);
    if(heads.length){
      const last=heads[heads.length-1];
      const before=lines.slice(0,last).join(' ').trim();
      if(last>0 && before.length>40) lines=lines.slice(0,last);           // اقصر عنده لو فيه رد قبله
      else lines=lines.filter((l,i)=>heads.indexOf(i)<0);                 // شيل العنوان بس
    }
    s=lines.filter(line=>{
      const l=line.trim();
      if(!l) return true;
      if(/^(VERDICT|USE|QUOTE|NOT_FOUND|CLARIFY)\s*:/i.test(l)) return false;
      if(/^(المقطع المتاح|المقاطع المتاحة|سؤال السائل|الرابط|USE:)/.test(l)) return false;
      if(/^[\w\-\/]+\.html(#.*)?$/.test(l)) return false;
      if(/^[a-z\-]+\/[\w\-\/]+\.html/i.test(l)) return false;
      if(/^(المصادر|المصدر)\s*:?\s*$/.test(l)) return false;
      if(/^[\s:،,.\-–—0-9]*$/.test(l)) return false;   // سطور فيها ترقيم/أرقام بس
      return true;
    }).map(line=>line.replace(/^[\s:،,.·\-–—]+/,'')).filter(l=>l.trim().length>0).join('\n');
    // لو فيه مسار ملف جوه سطر، شيله
    s=s.replace(/\b[a-z\-]+\/[\w\-\/]+\.html(#\S*)?\b/gi,'');
    s=s.replace(/^\s*(الإجابة|الجواب|الرد)\s*:\s*/,'');
    s=s.replace(/\n\s*(\*\*)?(المصادر|المصدر)(\*\*)?\s*:?\s*\n[\s\S]*$/,'');
    s=s.replace(/\n?\*\*المصادر:?\*\*[\s\S]*$/,'').replace(/\n?المصادر:\s*[^\n]*$/,'');
    s=s.replace(/^\s*(الشبهة|الجواب)\s*:\s*/,'');
    s=s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    s=s.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
    s=s.replace(/^\s*[*•-]\s+/gm,'• ');
    return s.trim();
  }

  function snippetOf(d){
    const t=String((d && (d.l || d.x)) || '').replace(/\s+/g,' ').trim();
    return t ? (t.length>140 ? t.slice(0,140)+'…' : t) : '';
  }

  function renderAnswer(box, data){
    box.innerHTML='';
    const cleaned=fmt(data.answer||'');
    const arabic=(cleaned.match(/[\u0600-\u06FF]/g)||[]).length;
    if(arabic < 60){
      box.classList.add('missing');
      box.appendChild(el('div','lead-note','الرد اللي طلع مش كفاية'));
      box.appendChild(el('div',null,'مش هبعتلك سطور مصادر من غير رد. جرّب تسأل بصيغة تانية، أو سيبها وأنا أسجلها.'));
      return;
    }
    const ans=el('div');
    ans.innerHTML=cleaned;
    box.appendChild(ans);
    if(data.sources && data.sources.length){
      const wrap=el('div','sources');
      wrap.appendChild(el('h4', null, 'المصادر'));
      const seen=new Set();
      data.sources.filter(s=>{ const k=(s.title||'').trim(); if(seen.has(k)) return false; seen.add(k); return true; }).forEach(s=>{
        const card=el('div','src');
        const a=el('a', null, s.title||s.url);
        a.href=SITE+s.url; a.target='_blank'; a.rel='noopener';
        card.appendChild(a);
        const sn = s.snippet || '';
        if(sn){ card.appendChild(el('div','src-snip',sn)); }
        if(s.cites && s.cites.length){
          const chips=el('div','cites');
          s.cites.slice(0,8).forEach(c=>chips.appendChild(el('span','cite',c)));
          card.appendChild(chips);
        }
        wrap.appendChild(card);
      });
      box.appendChild(wrap);
    }
    if(window.YaqeenWA) window.YaqeenWA.attach(box, data, data._q || '');
  }

  function renderMissing(box, q){
    box.classList.add('missing');
    box.innerHTML='';
    const ref=refFor(q);
    // تسجيل تلقائي في الطابور (لو فيه سيرفر). الزائر مش محتاج يضغط حاجة.
    (async()=>{ try{ await fetch('api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q, ref})}); }catch(e){} })();
    box.appendChild(el('div','lead-note','الشبهة دي مش موجودة في المكتبة — سجلتها برقم '+ref));
    box.appendChild(el('div', null, 'مش هجاوبك من غير مصدر. سجلناها برقم '+ref+' عشان تتراجع، ولو اتضاف لها رد بمصادره هتلاقيه على الموقع. تقدر تفتح حالة السؤال من اللينك اللي تحت.'));
    const b=el('button','chip','سجّلها عندي');
    b.type='button';
    b.onclick=async()=>{
      b.disabled=true; b.textContent='بنسجل…';
      let queued=false;
      try{
        const r=await fetch('api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q, ref})});
        queued=r.ok;
      }catch(e){ queued=false; }
      if(!queued){
        try{
          const key='basair_missing_v1';
          const list=JSON.parse(localStorage.getItem(key)||'[]');
          if(!list.includes(q)) list.push(q);
          localStorage.setItem(key,JSON.stringify(list));
          queued='local';
        }catch(e){}
      }
      b.textContent = queued==='local' ? 'اتسجلت على جهازك ✓' : (queued ? 'اتسجلت في الطابور ✓' : 'مقدرتش أسجلها');
      if(queued==='local'){ box.appendChild(el('div','lead-note','النسخة التجريبية دي مش متوصلة بطابور الموقع لسه — التسجيل هنا محلي على جهازك.')); }
    };
    const refLink=el('a','chip','حالة السؤال: '+ref);
    refLink.href='ref/'+ref;
    refLink.style.textDecoration='none';
    box.appendChild(refLink);
    box.appendChild(b);
    if(window.YaqeenWA) window.YaqeenWA.attach(box, {answer:'الشبهة «'+q+'» مش موجودة في مكتبة موقع بصائر. سجلناها برقم '+ref+' وهنشتغل عليها ونبعتلك صفحة كاملة بردها ومصادرها.'}, q);
  }

  async function askServer(q, usable){
    const r=await fetch('api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q,history:hist,no_hits:!(usable&&usable.length)})});
    if(!r.ok) throw new Error('server '+r.status);
    return await r.json();
  }

  async function askDirect(q, hits, strict, fixes, forced){
    const ctxHist = isFollowUp(q) ? hist : [];
    const p=window.BasairPrompt.build(q, hits.slice(0,CFG.maxHitsToModel||4).map(h=>h.doc), ctxHist, strict, fixes, forced);
    const r=await fetch(CFG.providerEndpoint||'https://text.pollinations.ai/openai',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:CFG.providerModel||'openai',messages:p.messages,temperature:0.2})
    });
    if(!r.ok){
      let info={}; try{ info=await r.json(); }catch(e){}
      const code=(info&&info.error&&info.error.code)||r.status;
      const err=new Error('provider '+r.status); err.code=code; err.retryAfter=(info&&info.error&&info.error.retry_after)||null;
      throw err;
    }
    const j=await r.json();
    const raw=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'';
    const out=window.BasairPrompt.parse(raw);
    const srcs=(p.sources||[]).map((s,i)=>({...s, snippet: snippetOf(hits[i]&&hits[i].doc)}));
    return {found:out.found, clarify:out.clarify, answer:out.answer, sources: out.found?srcs:[]};
  }

  async function handle(q){
    if(!q) return;
    if(loading){ addBot().innerHTML='<span class="lead-note">لسه بحمّل المكتبة… ثانية</span>'; return; }
    const corrected=isCorrection(q);
    addUser(q);
    // سؤال عن حالة رقم مرجعي
    const ask=findRef(q);
    if(ask){
      const b=el('div','msg bot');
      if(ask.item){
        b.appendChild(el('div',null,'سؤالك رقم '+ask.ref+' عن: «'+ask.item.q+'» — لسه في الطابور. هبعتلك الصفحة والرد أول ما تتنشر.'));
      } else {
        b.appendChild(el('div',null,'مفيش سؤال بالرقم '+ask.ref+' عندي على الجهاز ده. لو بعته من متصفح تاني هتلاقيه هناك.'));
      }
      chat.appendChild(b); scroll(); return;
    }

    const box=addBot();
    let hits=S.search(idx,q,CFG.maxHits||5).filter(h=>h.score>=1);
    if(isUnknown(hits,q)){
      // لو فيه تجمّع صفحة، استخدم مستنداتها هي كمصادر
      const wide=S.search(idx,q,6,true);
      const cl=S.clusterPage(wide,3,8);
      if(cl){
        const pageHits=wide.filter(h=>h.doc.u.split('#')[0]===cl.page);
        if(pageHits.length){ hits=pageHits; }
      }
    }
    const usable=isUnknown(hits,q)?[]:hits;
    try{
      let data;
      try{ data=await askServer(q, usable); }
      catch(e){ data=await askDirect(q, usable); }
      // مدقّق الأمانة: أي آية/حديث/اقتباس لازم يكون منسوخ حرفيًا من المقاطع + ممنوع حروف أجنبية
      const vdocs = usable.map(h=>h.doc);
      const V = window.BasairVerify;
      if(data.found && V){
        let vc = V.check(data.answer, vdocs);
        if(!vc.ok){
          const fixes = vc.problems.map(p=>p.text || (p.items||[]).join(' ')).filter(Boolean).slice(0,6);
          try{
            const again = await askDirect(q, usable, true, fixes);
            if(again && again.found){
              const vc2 = V.check(again.answer, vdocs);
              if(vc2.ok) { data = again; vc = vc2; }
            }
          }catch(e){}
        }
        if(!vc.ok){
          // شيل الكلام غير المسنود، واعرض الباقي لو لسه فيه رد مفيد
          const cleaned = V.sanitize(data.answer, vdocs);
          const vc3 = V.check(cleaned, vdocs);
          const arabicLen = (cleaned.match(/[\u0600-\u06FF]/g)||[]).length;
          if(vc3.ok && arabicLen>=60){
            data.answer = cleaned;
          } else {
            box.remove();
            const b2=el('div','msg bot missing');
            b2.appendChild(el('div','lead-note','مفيش رد أقدر أعرضه بضمان المصادر'));
            b2.appendChild(el('div',null,'مش هبعتلك رد فيه آية أو حديث أو اقتباس مش منسوخ من المكتبة. الشبهة دي سجلتها وهبحث عنها بمصادرها.'));
            chat.appendChild(b2);
            if(window.YaqeenWA) window.YaqeenWA.attach(b2, {answer:'الرد على «'+q+'» اتولد وفيه كلام مش مسنود بمصادر، فاترفض. هبحث عنها في الكتب وأرجعللك بصفحة كاملة.'}, q);
            hist.push({q:(corrected?'(تصحيح) ':'')+q, a:'(اترفض: كلام مش مسنود)'});
            saveHist();
            return;
          }
        }
      }
      if((!data.found || data.verdict==='none') && usable.length){
        // البوابة الآلية قالت إن فيه جواب — ندي الموديل فرصة تانية بتعليمات أوضح قبل ما نقفل
        try{
          const again=await askDirect(q, usable, false, null, true);
          if(again && again.found && again.answer) data=again;
        }catch(e){}
      }
      if(data.llm_unavailable){
        box.classList.add('missing');
        box.innerHTML='';
        box.appendChild(el('div','err','الخدمة مشغولة دلوقتي (الموديلات المجانية كلها مشغولة). جرّب تاني بعد دقيقة.'));
        const rt=el('button','chip','جرّب تاني'); rt.type='button'; rt.onclick=()=>{ box.remove(); handle(q); };
        box.appendChild(rt);
        return;
      }
      if(!data.found || data.verdict==='none'){ renderMissing(box,q); return; }
      if(data.use && data.use.length && data.sources){
        const pick=data.use.filter(n=>n>=1&&n<=data.sources.length).map(n=>data.sources[n-1]);
        if(pick.length) data.sources=pick;
      }
      data._q=q;
      renderAnswer(box,data);
      if(data.verdict==='partial'){
        box.appendChild(el('div','lead-note','ده اللي عندنا في المكتبة عن السؤال ده. الجزء الناقص سجلته وهبحث عنه.'));
      }
      hist.push({q:(corrected?'(تصحيح) ':'')+q, a:data.answer});
      if(hist.length>6) hist.shift();
      saveHist();
    }catch(e){
      box.classList.add('missing');
      const msg = (String(e.code||'').indexOf('FREE_LIMIT')>=0 || /429|402/.test(String(e.message)))
        ? 'الخدمة المجانية بتسمح برد واحد كل ٤٥ ثانية من نفس الشبكة. استنى شوية وجرّب تاني.'
        : 'حصلت مشكلة في الاتصال. جرّب تاني بعد شوية.';
      box.innerHTML='';
      box.appendChild(el('div','err',msg));
      const retry=el('button','chip','جرّب تاني'); retry.type='button';
      retry.onclick=()=>{ box.remove(); handle(q); };
      box.appendChild(retry);
    }
    scroll();
  }

  form.addEventListener('submit',e=>{
    e.preventDefault();
    const q=input.value.trim();
    if(!q) return;
    input.value=''; input.style.height='auto';
    handle(q);
  });
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); form.requestSubmit(); }
  });
  input.addEventListener('input',()=>{ input.style.height='auto'; input.style.height=Math.min(input.scrollHeight,140)+'px'; });
  document.getElementById('chips').addEventListener('click',e=>{
    const b=e.target.closest('.chip'); if(!b) return;
    handle(b.textContent.trim());
  });

  (async()=>{
    try{
      const r=await fetch('data/corpus.json');
      const docs=await r.json();
      idx=S.build(docs);
      loading=false;
      if(!hist.length){
        const g=el('div','msg bot');
        g.appendChild(el('div',null,'أهلًا 👋 أنا يقين. اسألني عن أي شبهة أو أي حاجة في الدين، وأنا أدوّر في مكتبة موقع بصائر وأجيبلك الرد بمصدره. ولو مش لاقيها، أقولك وأبحث عنها.'));
        chat.appendChild(g);
      }
      input.disabled=false;
      send.disabled=false;
      input.placeholder='اكتب سؤالك هنا…';
    }catch(e){
      loading=false;
      chat.appendChild(el('div','msg bot missing','مقدرتش أحمّل مكتبة الموقع. جرّب تحديث الصفحة.'));
    }
  })();
})();
