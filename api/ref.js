/* حالة رقم مرجعي: GET /api/ref?ref=BSR-3742
   بيقرأ من طابور GitHub issues. بيرجّع الحالة والرد لو الصفحة اتنشرت. */
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin','*');
  const ref = String((req.query && req.query.ref) || '').trim().toUpperCase().replace(/\s+/g,'');
  if(!/^BSR-[0-9]{4}$/.test(ref)){ res.status(400).json({error:'bad ref'}); return; }

  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPO;
  if(!token || !repo){ res.status(200).json({ref, status:'unknown', note:'queue not configured'}); return; }

  const q = encodeURIComponent('repo:'+repo+' in:title "'+ref+'"');
  const r = await fetch('https://api.github.com/search/issues?q='+q, {
    headers:{'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json'}
  });
  const j = await r.json().catch(()=>({}));
  if(!r.ok){ res.status(502).json({error:'github '+r.status}); return; }
  const item = (j.items||[])[0];
  if(!item){ res.status(200).json({ref, status:'unknown'}); return; }

  const labels = (item.labels||[]).map(l=>typeof l==='string'?l:(l.name||'')).map(l=>String(l).toLowerCase());
  // «answered» بس لما الصفحة تتنشر فعلًا (label: published) — قفل التذكرة لوحده مش دليل
  const published = labels.indexOf('published') >= 0;
  res.status(200).json({
    ref,
    status: published ? 'answered' : 'queued',
    question: (item.title||'').replace(/^\[[^\]]+\]\s*/,''),
    updated_at: item.updated_at
    // مفيش url/issue هنا: ده صفحة عامة، ومش المفروض الزائر يوصله تذكرة داخلية
  });
};
