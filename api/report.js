/* يستقبل سؤالًا مش موجود في المكتبة:
   - يولّد رقمًا مرجعيًا (لو العميل ما بعتوش) بصيغة BSR-#### بأرقام ٢–٩ فقط.
   - يسجّله في طابور دائم = GitHub issue (GITHUB_TOKEN + GITHUB_REPO).
   - بيرجّع {ref, queued, issue}.
   كل الإعدادات من متغيرات البيئة، مفيش أي سر في الملف. */
function newRef(){
  let code='';
  for(let i=0;i<4;i++) code += String(2 + Math.floor(Math.random()*8)); // 2..9
  return 'BSR-'+code;
}
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method === 'OPTIONS'){ res.status(204).end(); return; }
  if(req.method !== 'POST'){ res.status(405).json({error:'POST only'}); return; }
  let body = req.body;
  if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } }
  const q = String((body && body.q) || '').trim().slice(0,800);
  const rawRef = String((body && body.ref) || '').trim().toUpperCase().replace(/\s+/g,'').replace(/^BSR-?/, 'BSR-');
  const ref = /^BSR-[0-9]{4}$/.test(rawRef) ? rawRef : newRef();
  if(!q){ res.status(400).json({error:'missing q'}); return; }

  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPO;
  if(token && repo){
    const r = await fetch('https://api.github.com/repos/'+repo+'/issues', {
      method:'POST',
      headers:{'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json','Content-Type':'application/json'},
      body: JSON.stringify({
        title:'['+ref+'] شبهة مش موجودة: '+q.slice(0,70),
        body:'**الرقم المرجعي:** '+ref+'\n\n**السؤال كما وصل:**\n\n> '+q+'\n\n**الحالة:** في الطابور — محتاج بحث ورد بمصادر.\n\n_مصدر: بوت يقين_',
        labels:['shubha-request']
      })
    });
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ res.status(502).json({error:'github '+r.status, ref}); return; }
    res.status(200).json({ref, queued:true, issue:j.number, url:j.html_url});
    return;
  }
  console.log('[yaqeen] missing shubha', ref, q);
  res.status(200).json({ref, queued:false, issue:null});
};
