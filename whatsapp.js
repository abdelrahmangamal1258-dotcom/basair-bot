/* زر «ابعتهولي على واتساب» — يبني رسالة كاملة (الرد + المصادر + لينك الصفحة)
   ويفتحها في واتساب. شغّال من غير أي حساب ولا رقم ولا توكن.
   بيشتغل بطريقتين: app.js بينده YaqeenWA.attach(box, data)، ولو النداء ده مش موجود
   فيه مراقب DOM بيضيف الزرار لأي رد ظهر في الشات. */
(function(root){
  var SITE = 'https://basair-site.vercel.app';
  var MAX_URL = 6000;            // أقصى طول للرابط بعد الترميز (العربي بيتضاعف ~٦ مرات)
  var FOOT = '— يقين · بوت موقع بصائر';

  function pageUrl(u){
    if(!u) return SITE;
    if(/^https?:/i.test(u)) return u;
    return SITE + (u.charAt(0) === '/' ? u : '/' + u);
  }
  function absUrl(href){ // من لينك مطلق على الموقع لمسار نسبي
    if(!href) return '';
    if(href.indexOf(SITE) === 0) return href.slice(SITE.length);
    return href;
  }
  function uniqSources(list){
    var seen = {}, out = [];
    (list || []).forEach(function(s){
      if(!s) return;
      var k = (s.title || '') + '|' + (s.url || '');
      if(seen[k]) return;
      seen[k] = 1; out.push(s);
    });
    return out;
  }
  function citesOf(srcs){
    var seen = {}, out = [];
    srcs.forEach(function(s){
      (s.cites || []).forEach(function(c){
        var k = String(c).trim();
        if(!k || seen[k]) return;
        seen[k] = 1; out.push(k);
      });
    });
    return out.slice(0, 10);
  }

  function cleanAnswer(a){
    var s = String(a || '');
    s = s.replace(/\n\s*(\*\*)?(المصادر|المصدر)(\*\*)?\s*:?\s*\n[\s\S]*$/, '');
    // شيل سطور التوجيه اللي الموديل بيسرّبها (VERDICT/USE/FOUND...) — مش كلام لسائل
    s = s.replace(/^[ \t]*\*{0,2}[ \t]*(VERDICT|USE|FOUND|ANSWER|CLARIFY|STATUS)[ \t]*:[^\n]*$/gim, '');
    s = s.replace(/^[ \t]*\*{0,2}[ \t]*QUOTE[ \t]*:[ \t]*([^\n]*)$/gim, function(m, c){
      return c.replace(/\*{1,2}[ \t]*$/, '').trim();
    });
    s = s.replace(/\n{3,}/g, '\n\n');
    s = s.replace(/\*\*(.+?)\*\*/g, '*$1*');       // واتساب بيفهم *نجم واحد* للتعريف
    s = s.replace(/^\s*[*•-]\s+/gm, '• ');
    return s.trim();
  }

  function compose(answer, srcs, opts){
    opts = opts || {};
    var p = [];
    if(opts.question) p.push('سؤال: ' + opts.question, '');
    if(opts.ref) p.push('الرقم المرجعي: ' + opts.ref, '');
    p.push(cleanAnswer(answer));
    if(srcs.length){
      p.push('', 'المصادر:');
      srcs.forEach(function(s){
        var t = (s.title || '').trim(), u = pageUrl(s.url);
        p.push(t ? '• ' + t + ' — ' + u : '• ' + u);
      });
      var cs = citesOf(srcs);
      if(cs.length) p.push('', '(' + cs.join(' · ') + ')');
    }
    p.push('', FOOT);
    return p.join('\n');
  }
  function waUrl(text){ return 'https://wa.me/?text=' + encodeURIComponent(text); }

  function fit(answer, srcs, opts){
    opts = opts || {};
    srcs = uniqSources(srcs);
    var u = waUrl(compose(answer, srcs, opts));
    if(u.length <= MAX_URL) return u;
    if(srcs.length > 1){
      u = waUrl(compose(answer, srcs.slice(0, 1), opts));
      if(u.length <= MAX_URL) return u;
    }
    var noQ = {ref: opts.ref || '', page: opts.page || pageUrl(srcs.length ? srcs[0].url : '')};
    u = waUrl(compose(answer, srcs.slice(0, 1), noQ));
    if(u.length <= MAX_URL) return u;
    // آخر حل: قص الرد عند حد جملة/كلمة، والفاضي يتفضل لينك الصفحة والمصدر الأول
    var page = noQ.page;
    var tail = '\n\n… (الرد كامل على الصفحة: ' + page + ')';
    var srcBlock = srcs.length ? ('\n\nالمصدر: ' + (((srcs[0].title || '').trim()) || pageUrl(srcs[0].url)) + ' — ' + pageUrl(srcs[0].url)) : '';
    var fixed = tail + srcBlock + '\n\n' + FOOT;
    var full = cleanAnswer(answer);
    var lo = 0, hi = full.length, best = '';
    while(lo <= hi){
      var mid = (lo + hi) >> 1;
      var cand = full.slice(0, mid) + fixed;
      if(waUrl(cand).length <= MAX_URL){ best = cand; lo = mid + 1; } else { hi = mid - 1; }
    }
    if(!best) best = 'الرد على الصفحة: ' + page + '\n\n' + FOOT;
    else best = cutAtSentence(best, full, fixed);
    return waUrl(best);
  }

  function cutAtSentence(best, full, fixed){
    // بنرجع لآخر نهاية جملة قبل نقطة القص، بشرط ما نخسرش أكتر من ٣٥٪ من اللي اتقص
    var cutLen = best.length - fixed.length;
    if(cutLen <= 0) return best;
    var head = full.slice(0, cutLen);
    var m = head.match(/[\s\S]*[.؟!\n]/);
    if(m && m[0].length >= cutLen * 0.65) return m[0].replace(/\s+$/, '') + fixed;
    return best;
  }

  // ===== الرقم المرجعي لأسئلة «مش عندي» =====
  var REF_SEQ_KEY = 'yaqeen_ref_seq_v1', REF_MAP_KEY = 'yaqeen_refs_v1';
  function refMap(){
    try{ return JSON.parse(localStorage.getItem(REF_MAP_KEY) || '{}') || {}; }catch(e){ return {}; }
  }
  function refFor(q){
    q = String(q || '').trim();
    if(!q) return '';
    var m = refMap();
    if(m[q]) return m[q];
    var n = 1042;
    try{ n = parseInt(localStorage.getItem(REF_SEQ_KEY) || '1042', 10) || 1042; }catch(e){}
    var used = {};
    Object.keys(m).forEach(function(k){ used[m[k]] = 1; });
    var ref;
    do { ref = 'BSR-' + n; n++; } while(used[ref]);
    m[q] = ref;
    try{
      localStorage.setItem(REF_MAP_KEY, JSON.stringify(m));
      localStorage.setItem(REF_SEQ_KEY, String(n));
    }catch(e){}
    return ref;
  }
  function refFromBox(box){
    var r = box.getAttribute ? box.getAttribute('data-ref') : '';
    if(r) return r;
    var m = (box.textContent || '').match(/BSR-\d{3,7}/);
    return m ? m[0] : '';
  }

  function openWa(link){
    var w = null;
    try{ w = window.open(link, '_blank'); }catch(e){ w = null; }
    if(w){ try{ w.opener = null; }catch(e){} }   // نفس أمان noopener من غير ما نرجّع null
    else { window.location.href = link; }        // لو المتصفح منع النافذة الجديدة
  }

  function attach(box, data, question, ref){
    if(!box || box.querySelector('.wa-row')) return null;
    data = data || {};
    var srcs = uniqSources(data.sources);
    var isMissing = !!(box.classList && box.classList.contains('missing'));
    ref = ref || refFromBox(box) || (isMissing ? refFor(question) : '');
    if(isMissing && ref && !box.querySelector('.wa-ref')){
      var line = document.createElement('div');
      line.className = 'wa-ref';
      line.textContent = 'الرقم المرجعي: ' + ref;
      box.appendChild(line);
    }
    var wrap = document.createElement('div');
    wrap.className = 'wa-row';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'wa-btn';
    b.textContent = 'ابعتهولي على واتساب';
    b.setAttribute('aria-label', 'ابعت الرد على واتساب');
    b.onclick = function(){
      var body = data.answer || '';
      if(isMissing && ref){
        body = 'الشبهة «' + String(question || '').trim() + '» مش موجودة في مكتبتنا.\n'
             + 'سجلناها بالرقم ده، وهنبني لها صفحة كاملة بردها ومصادرها، والرد هيجيلك على نفس الرقم المرجعي.';
      }
      openWa(fit(body, srcs, {
        question: question || '',
        ref: ref || '',
        page: pageUrl(srcs.length ? srcs[0].url : '')
      }));
    };
    wrap.appendChild(b);
    var note = document.createElement('span');
    note.className = 'wa-note';
    note.textContent = 'يفتح واتساب والرد جاهز — ابعته لنفسك أو لأي حد';
    wrap.appendChild(note);
    box.appendChild(wrap);
    return wrap;
  }

  function dataFromBox(box){
    var answer = '';
    if(box.classList.contains('missing')){
      var clone = box.cloneNode(true);
      Array.prototype.forEach.call(clone.querySelectorAll('button,.wa-row,.typing,.lead-note'), function(n){
        if(n.parentNode) n.parentNode.removeChild(n);
      });
      answer = clone.textContent.replace(/\n{3,}/g, '\n\n').trim();
    } else {
      var ansEl = box.firstElementChild && !box.firstElementChild.classList.contains('sources')
        ? box.firstElementChild : null;
      answer = ansEl ? ansEl.textContent.trim() : '';
    }
    var srcs = [];
    Array.prototype.forEach.call(box.querySelectorAll('.sources .src'), function(el){
      var a = el.querySelector('a');
      srcs.push({
        title: a ? a.textContent.trim() : '',
        url: a ? absUrl(a.getAttribute('href')) : '',
        cites: Array.prototype.map.call(el.querySelectorAll('.cite'), function(c){ return c.textContent.trim(); })
      });
    });
    return {answer: answer, sources: srcs};
  }

  function installStyles(){
    if(document.getElementById('yaqeen-wa-style')) return;
    var s = document.createElement('style');
    s.id = 'yaqeen-wa-style';
    s.textContent = ''
      + '.wa-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;'
      + 'border-top:1px dashed #e2ded2;padding-top:10px}'
      + '.wa-btn{display:inline-flex;align-items:center;gap:6px;background:#e7f1ee;color:#0b4b42;'
      + 'border:1px solid #cfe3de;border-radius:999px;padding:7px 14px;font:inherit;font-size:13.5px;'
      + 'font-weight:600;cursor:pointer}'
      + '.wa-btn:hover{background:#d8e9e4;border-color:#0f6b5f}'
      + '.wa-btn:active{transform:translateY(1px)}'
      + '.wa-note{font-size:12px;color:#4b625c}'
      + '.wa-ref{font-size:13px;font-weight:600;color:#0b4b42;background:#fdf9ee;border:1px solid #e8d9b0;'
      + 'border-radius:10px;padding:5px 10px;margin-top:8px;display:inline-block}';
    document.head.appendChild(s);
  }

  function scan(){
    var chat = document.getElementById('chat');
    if(!chat) return;
    if(!chat.querySelector('.msg.user')) return;          // متضيفش زرار لرسالة الترحيب
    Array.prototype.forEach.call(chat.querySelectorAll('.msg.bot'), function(box){
      if(box.querySelector('.wa-row')) return;
      if(box.querySelector('.typing')) return;             // لسه بيرد
      if(box.querySelector('.err')) return;                // رسالة خطأ مش رد
      if(!box.textContent.trim()) return;
      var d = dataFromBox(box);
      if(!d.answer) return;
      attach(box, d);
    });
  }

  function observe(){
    installStyles();
    var chat = document.getElementById('chat');
    if(!chat) return;
    var t = null;
    var mo = new MutationObserver(function(){
      if(t) clearTimeout(t);
      t = setTimeout(scan, 180);
    });
    mo.observe(chat, {childList:true, subtree:true, characterData:true});
    scan();
  }

  root.YaqeenWA = {attach:attach, fit:fit, compose:compose, pageUrl:pageUrl, refFor:refFor, MAX_URL:MAX_URL};

  if(typeof document !== 'undefined'){
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observe);
    else observe();
  }
})(typeof window !== 'undefined' ? window : globalThis);
