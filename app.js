/* Basair bot front-end: retrieve locally, ask the server, fall back to a keyless provider. */
(function(){
  const SITE='https://basair-site.vercel.app';
  const MIN_SCORE=6.0;
  const chat=document.getElementById('chat');
  const form=document.getElementById('ask');
  const input=document.getElementById('q');
  const send=document.getElementById('send');
  let idx=null, loading=true;

  function el(tag, cls, text){ const e=document.createElement(tag); if(cls)e.className=cls; if(text!=null)e.textContent=text; return e; }
  function scroll(){ window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'}); }

  function addUser(text){ const m=el('div','msg user',text); chat.appendChild(m); scroll(); return m; }
  function addBot(){ const m=el('div','msg bot'); const t=el('div','typing'); t.innerHTML='<i></i><i></i><i></i>'; m.appendChild(t); chat.appendChild(m); scroll(); return m; }

  function renderAnswer(box, data){
    box.innerHTML='';
    const ans=el('div', null, data.answer||'');
    box.appendChild(ans);
    if(data.sources && data.sources.length){
      const wrap=el('div','sources');
      wrap.appendChild(el('h4', null, 'المصادر'));
      data.sources.forEach(s=>{
        const card=el('div','src');
        const a=el('a', null, s.title||s.url);
        a.href=SITE+s.url; a.target='_blank'; a.rel='noopener';
        card.appendChild(a);
        if(s.cites && s.cites.length){
          const chips=el('div','cites');
          s.cites.slice(0,8).forEach(c=>chips.appendChild(el('span','cite',c)));
          card.appendChild(chips);
        }
        wrap.appendChild(card);
      });
      box.appendChild(wrap);
    }
  }

  function renderMissing(box, q){
    box.classList.add('missing');
    box.innerHTML='';
    box.appendChild(el('div','lead-note','مفيش رد على الشبهة دي في المكتبة دلوقتي'));
    box.appendChild(el('div', null, 'الشبهة دي مش موجودة في مكتبتنا، وسجلناها وهنشتغل عليها. مش هجاوبك من غير مصدر.'));
    const b=el('button','chip','سجّلها وقولّي لما تتنشر');
    b.type='button';
    b.onclick=async()=>{
      b.disabled=true; b.textContent='بنسجل…';
      try{
        await fetch('api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q})});
        b.textContent='اتسجلت ✓';
      }catch(e){ b.textContent='مقدرتش أسجلها'; b.disabled=false; }
    };
    box.appendChild(b);
  }

  async function askServer(q){
    const r=await fetch('api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q})});
    if(!r.ok) throw new Error('server '+r.status);
    return await r.json();
  }

  async function askDirect(q, hits){
    const p=window.BasairPrompt.build(q, hits.slice(0,3).map(h=>h.doc));
    const r=await fetch('https://text.pollinations.ai/openai',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:'openai',messages:p.messages,temperature:0.2})
    });
    if(!r.ok) throw new Error('provider '+r.status);
    const j=await r.json();
    const raw=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'';
    const out=window.BasairPrompt.parse(raw);
    return {found:out.found, answer:out.answer, sources: out.found?p.sources:[]};
  }

  async function handle(q){
    if(!q) return;
    if(loading){ addBot().innerHTML='<span class="lead-note">لسه بحمّل المكتبة… ثانية</span>'; return; }
    addUser(q);
    const box=addBot();
    const hits=S.search(idx,q,4).filter(h=>h.score>=1);
    const best=hits.length?hits[0].score:0;
    if(!hits.length || best<MIN_SCORE){ renderMissing(box,q); return; }
    try{
      let data;
      try{ data=await askServer(q); }
      catch(e){ data=await askDirect(q,hits); }
      if(!data.found){ renderMissing(box,q); return; }
      renderAnswer(box,data);
    }catch(e){
      box.classList.add('missing');
      box.innerHTML='<div class="err">حصلت مشكلة في الاتصال. جرّب تاني بعد شوية.</div>';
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
      input.disabled=false;
    }catch(e){
      loading=false;
      chat.appendChild(el('div','msg bot missing','مقدرتش أحمّل مكتبة الموقع. جرّب تحديث الصفحة.'));
    }
  })();
})();
