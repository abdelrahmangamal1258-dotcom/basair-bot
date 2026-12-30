/* Records a shubha the library does not have, so a page can be built for it.
   Durable queue = a GitHub issue (GITHUB_TOKEN + GITHUB_REPO). Falls back to a log line. */
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method === 'OPTIONS'){ res.status(204).end(); return; }
  if(req.method !== 'POST'){ res.status(405).json({error:'POST only'}); return; }
  let body = req.body;
  if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } }
  const q = String((body && body.q) || '').trim().slice(0,800);
  if(!q){ res.status(400).json({error:'missing q'}); return; }

  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPO;
  if(token && repo){
    const r = await fetch('https://api.github.com/repos/'+repo+'/issues', {
      method:'POST',
      headers:{'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json','Content-Type':'application/json'},
      body: JSON.stringify({ title:'[بوت] شبهة مش موجودة: '+q.slice(0,80), body:'السؤال كما وصل:\n\n> '+q+'\n\nمصدر: بوت أسئلة بصائر\n', labels:['shubha-request'] })
    });
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ res.status(502).json({error:'github '+r.status}); return; }
    res.status(200).json({queued:true, issue:j.number, url:j.html_url});
    return;
  }
  console.log('[basair-bot] missing shubha:', q);
  res.status(200).json({queued:true, issue:null});
};
