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
      max_tokens: 900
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
  const history = Array.isArray(body && body.history) ? body.history.slice(-3) : [];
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
  const unknown = !hits.length || (!passNormal && !passStrong) || !S.pageExists(idx(), claim);
  const usable = unknown ? [] : hits;

  const prompt = P.build(q, usable.slice(0, CFG.maxHitsToModel || 4).map(h=>h.doc), history);
  const provider = process.env.LLM_PROVIDER || (process.env.OPENROUTER_API_KEY ? 'openrouter' : 'pollinations');
  let raw = '';
  try{
    if(provider === 'openrouter'){
      const chain = [process.env.OPENROUTER_MODEL || CFG.openrouterModel].filter(Boolean);
      let lastErr=null;
      for(const m of chain){
        try{ raw = await callOpenRouter(prompt.messages, m); lastErr=null; break; }
        catch(err){ lastErr=err; }
      }
      if(lastErr){ raw = await callPollinations(prompt.messages); lastErr=null; }
    } else {
      raw = await callPollinations(prompt.messages);
    }
  }catch(err){
    res.status(502).json({error:String(err.message||err).slice(0,300), provider, best});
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
    provider, best
  });
};
