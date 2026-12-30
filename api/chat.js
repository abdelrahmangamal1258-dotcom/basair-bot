/* Basair bot API: retrieval over the site corpus + a grounded LLM answer.
   Provider is config, not a lock:
     LLM_PROVIDER = openrouter | pollinations   (default: openrouter if OPENROUTER_API_KEY is set, else pollinations)
     OPENROUTER_API_KEY, OPENROUTER_MODEL, POLLINATIONS_MODEL, MIN_SCORE
*/
const S = require('../search.js');
const P = require('../prompt.js');
const CFG = require('../config.js');
const CORPUS = require('../data/corpus.json');

let IDX = null;
function idx(){ if(!IDX) IDX = S.build(CORPUS); return IDX; }

const MIN_SCORE = Number(process.env.MIN_SCORE || CFG.minScore || 6.0);

async function callOpenRouter(messages, model){
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method:'POST',
    headers:{
      'Authorization':'Bearer '+process.env.OPENROUTER_API_KEY,
      'Content-Type':'application/json',
      'HTTP-Referer':'https://basair-bot.vercel.app',
      'X-Title':'Basair bot'
    },
    body: JSON.stringify({
      model: model,
      messages,
      temperature: 0.2,
      max_tokens: 2000
    })
  });
  const j = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error('openrouter ' + r.status + ' ' + JSON.stringify(j).slice(0,300));
  return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
}

async function callPollinations(messages){
  const r = await fetch('https://text.pollinations.ai/openai', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({
      model: process.env.POLLINATIONS_MODEL || 'openai',
      messages, temperature: 0.2
    })
  });
  const txt = await r.text();
  if(!r.ok) throw new Error('pollinations ' + r.status + ' ' + txt.slice(0,200));
  try{
    const j = JSON.parse(txt);
    return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
  }catch(e){ return txt; }
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method === 'OPTIONS'){ res.status(204).end(); return; }
  if(req.method !== 'POST'){ res.status(405).json({error:'POST only'}); return; }
  let body = req.body;
  if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } }
  const q = String((body && body.q) || '').trim().slice(0, 800);
  const rawHistory = Array.isArray(body && body.history) ? body.history.slice(-3) : [];
  if(!q){ res.status(400).json({error:'missing q'}); return; }

  const hits = S.search(idx(), q, CFG.maxHits || 5).filter(h=>h.score >= 1);
  const meta = hits.meta || {};
  const best = hits.length ? hits[0].score : 0;
  const rare = (meta.df0 || []).length, total = (meta.qTerms || []).length;

  // Deterministic floor: clearly outside the library, don't even ask the model.
  const claim = S.claimsPage(q);
  const ov = S.maxTitleOverlap(q, hits);
  const passNormal = best >= MIN_SCORE && ov >= (CFG.minTitleOverlap || 0.15);
  const passStrong = ov >= (CFG.strongOverlap || 0.6) && best >= (CFG.strongOverlapMinScore || 6);
  let passBody = false;
  if(!passNormal && !passStrong && hits.length){
    const bc = S.bodyCoverage(q, hits[0].doc);
    passBody = best >= (CFG.bodyCoverageMinScore || 12) && bc >= (CFG.bodyCoverageMinRatio || 0.6);
  }
  let passRescue = false;
  if(!passNormal && !passStrong && !passBody){
    const wide = S.search(idx(), q, 6, true);
    const cluster = S.clusterPage(wide, 3, 8);
    const re = wide.slice(0, 3);
    const be = re.length ? re[0].score : 0, oe = S.maxTitleOverlap(q, re);
    passRescue = !!cluster || (be >= (CFG.rescueMinScore || 18) && oe >= (CFG.rescueMinOverlap || 0.3));
  }
  const unknown = !hits.length || (!passNormal && !passStrong && !passBody && !passRescue) || !S.pageExists(idx(), claim);
  let usable = unknown ? [] : hits;
  if(unknown){
    const wide = S.search(idx(), q, 6, true);
    const cl = S.clusterPage(wide, 3, 8);
    if(cl){
      const pageHits = wide.filter(h=>h.doc.u.split('#')[0]===cl.page);
      if(pageHits.length) usable = pageHits;
    }
  }

  const followUp = S.tokens(q).length <= 4 || /^(طب|و\s|كمّل|كمل|اختصر|ليه|مقصدي|قصدي|لأ|لا\s|طيب|وبعدين)/.test(q);
  const history = followUp ? rawHistory : [];
  const prompt = P.build(q, usable.slice(0, CFG.maxHitsToModel || 4).map(h=>h.doc), history);
  const provider = process.env.LLM_PROVIDER || (process.env.OPENROUTER_API_KEY ? 'openrouter' : 'pollinations');
  let raw = '';
  let usedModel = null;
  try{
    if(provider === 'openrouter'){
      const envChain = process.env.OPENROUTER_MODELS || process.env.OPENROUTER_MODEL;
      const chain = (envChain ? envChain.split(',') : (CFG.openrouterModels || [CFG.openrouterModel])).map(s=>String(s).trim()).filter(Boolean);
      for(const m of chain){
        try{ raw = await callOpenRouter(prompt.messages, m); usedModel = m; break; }
        catch(err){
          const msg = String(err.message||'');
          // 429/5xx/موديل مش متاح → جرّب اللي بعده. غير كده ارمي الخطأ.
          if(!/4[0-9][0-9]|5[0-9][0-9]|rate|limit|timeout|empty/i.test(msg)) throw err;
          console.warn('[yaqeen] model failed', m, msg.slice(0,120));
        }
      }
    }
    if(!raw){
      raw = await callPollinations(prompt.messages);
      usedModel = usedModel || 'pollinations:'+(process.env.POLLINATIONS_MODEL||'openai');
    }
  }catch(err){
    // كل الموديلات والمزوّد العام فشلوا: رد واضح بدل 502
    res.status(200).json({found:false, llm_unavailable:true, error:String(err.message||err).slice(0,200), provider, best});
    return;
  }
  const out = P.parse(raw);
  if(out.use && out.use.length && prompt.sources){
    const pick=out.use.filter(n=>n>=1&&n<=prompt.sources.length).map(n=>prompt.sources[n-1]);
    if(pick.length) prompt.sources=pick;
  }
  res.status(200).json({
    found: out.found,
    verdict: out.verdict,
    use: out.use,
    clarify: !!out.clarify,
    answer: out.answer,
    sources: out.found ? prompt.sources : [],
    provider: usedModel || provider, best
  });
};
