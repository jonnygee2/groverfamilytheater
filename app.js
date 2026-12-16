window.addEventListener('error', () => { const st=document.getElementById('status'); if(st) st.innerHTML='Something went wrong loading the videos. <a href="." style="color:#fff">Tap to reload</a>.'; });
window.addEventListener('unhandledrejection', () => { const st=document.getElementById('status'); if(st) st.innerHTML='Something went wrong loading the videos. <a href="." style="color:#fff">Tap to reload</a>.'; });
(async function(){
  const C = window.CONFIG, $ = id => document.getElementById(id);
  const safeUrl = u => (typeof u==='string' && /^(thumbs\/|\/_blob\/|https:\/\/drive\.google\.com\/)[\w\-./:?=&%]*$/.test(u)) ? u : '';
  const thumb = (v,w=800) => safeUrl(v.thumbnail) || `https://drive.google.com/thumbnail?id=${v.id}&sz=w${w}`;
  const clock = n => { n=Math.round(n); const h=Math.floor(n/3600), m=Math.floor(n%3600/60), s=n%60; return h ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`; };
  const hm = n => { n=Math.round(n/60); const h=Math.floor(n/60), m=n%60; return h ? `${h}h ${m}m` : `${m}m`; };
  const meta = v => [v.year, v.duration ? hm(v.duration) : ''].filter(Boolean).join(' · ');
  const GRAD = 'linear-gradient(135deg,#34507a,#14182b)';

  // "1988-1989 Moving to Tuscon.mp4" -> {year:"1988–1989", title:"Moving to Tuscon"}
  function fromFilename(name){
    let n = name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim();
    const m = n.match(/^((?:19|20)\d\d(?:\s*[-–]\s*(?:19|20)\d\d)?)\s+(.*)$/);
    return m ? {year:m[1].replace(/\s*-\s*/,'–'), title:m[2]} : {year:'', title:n};
  }
  const decade = y => { const m=String(y||'').match(/(19|20)\d\d/); return m ? `The ${m[0].slice(0,3)}0s` : 'More Videos'; };

  let videos = [];
  try { videos = await (await fetch('videos.json',{cache:'no-cache'})).json(); } catch(e){}

  if (C.API_KEY) {
    try {
      const q = encodeURIComponent(`'${C.FOLDER_ID}' in parents and mimeType contains 'video/' and trashed=false`);
      const r = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=files(id,name)&orderBy=name&key=${C.API_KEY}`)).json();
      const known = new Set(videos.map(v=>v.id));
      (r.files||[]).forEach(f => { if(!known.has(f.id)) videos.push({id:f.id, ...fromFilename(f.name), description:''}); });
    } catch(e){ console.warn('Drive listing failed', e); }
  }

  // Family edits saved in the Google Sheet override videos.json
  const overlay = list => (list||[]).forEach(o => { const v=videos.find(x=>x.id===o.id); if(!v) return;
    ['title','year','description','thumbnail'].forEach(k => { if(o[k] !== undefined && o[k] !== null && String(o[k]) !== '') v[k]=String(o[k]); }); });
  let comments = [];
  if (C.EDIT_URL) { try {
    const d = await (await fetch(C.EDIT_URL)).json();
    overlay(Array.isArray(d) ? d : d.videos); comments = (d && d.comments) || [];
  } catch(e){ console.warn('Edits unavailable', e); } }

  videos.forEach(v => v.collection = v.collection || decade(v.year));
  const sortVideos = () => videos.sort((a,b)=> String(a.year||'').localeCompare(String(b.year||'')) || String(a.title||'').localeCompare(String(b.title||'')));
  sortVideos();

  if (!videos.length) { $('status').textContent = 'No videos yet.'; return; }
  $('status').remove();

  function card(v){
    const b = document.createElement('button'); b.className='card';
    b.innerHTML = `<div class="thumb"><span></span><i class="dur"></i></div><div class="cap"><b></b><small></small><p></p></div>`;
    const du=b.querySelector('.dur'); if(v.duration) du.textContent=clock(v.duration); else du.remove();
    b.querySelector('.thumb').style.backgroundImage = `url('${thumb(v)}'),${GRAD}`;
    b.querySelector('span').textContent = v.title;
    b.querySelector('b').textContent = v.title;
    b.querySelector('small').textContent = meta(v);
    b.querySelector('p').textContent = v.description || '';
    b.onclick = () => open(v);
    return b;
  }

  function render(list){
    const rows = $('rows'); rows.innerHTML='';
    const groups = {};
    list.forEach(v => (groups[v.collection] = groups[v.collection]||[]).push(v));
    Object.keys(groups).forEach(k => {
      const sec = document.createElement('section'); sec.className='row';
      sec.innerHTML = '<h3></h3><div class="scroller"></div>';
      sec.querySelector('h3').textContent = k;
      groups[k].forEach(v => sec.querySelector('.scroller').appendChild(card(v)));
      rows.appendChild(sec);
    });
    if (!list.length) rows.innerHTML = '<p style="padding:100px 0;color:#aaa">No matches.</p>';
  }

  let heroIdx = Math.max(0, videos.findIndex(v=>v.featured));
  let heroTimer = null;
  const feat = () => videos[heroIdx];
  function paintHero(){
    const f = feat();
    $('hero').hidden = !!$('search').value.trim();
    $('heroArt').style.backgroundImage = `url('${thumb(f,1600)}'),${GRAD}`;
    $('heroTitle').textContent = f.title;
    $('heroMeta').textContent = meta(f);
    $('heroDesc').textContent = f.description || '';
    document.querySelectorAll('#heroDots button').forEach((d,i)=>d.classList.toggle('on', i===heroIdx));
  }
  function nextHero(step=1){
    const h = $('hero'); h.classList.add('fade');
    setTimeout(()=>{ heroIdx=(heroIdx+step+videos.length)%videos.length; paintHero(); h.classList.remove('fade'); }, 350);
  }
  function startHero(){
    clearInterval(heroTimer);
    if (videos.length < 2) return;
    heroTimer = setInterval(()=>{ if(!document.hidden && $('modal').hidden && !$('hero').hidden) nextHero(); }, 10000);
  }
  const dots = $('heroDots');
  videos.forEach((v,i)=>{ const b=document.createElement('button'); b.setAttribute('aria-label','Show '+v.title);
    b.onclick=()=>{ if(i===heroIdx) return; clearInterval(heroTimer); $('hero').classList.add('fade');
      setTimeout(()=>{ heroIdx=i; paintHero(); $('hero').classList.remove('fade'); startHero(); },350); };
    dots.appendChild(b); });
  if (videos.length < 2) dots.hidden = true;
  paintHero(); startHero();
  $('heroPlay').onclick = $('heroInfo').onclick = () => open(feat());

  // ---- editing: via the Google Sheet backend (hosted site) or the artifact's own db ----
  let db = null, assets = null, pending = null, cur = null;
  const remote = !!C.EDIT_URL;
  const canEdit = () => remote || !!db;
  function showEditUi(){ if(!cur) return; $('eBtn').hidden = !canEdit() || !$('editBox').hidden; $('hint').hidden = $('eBtn').hidden; }

  function open(v){
    cur=v; $('editBox').hidden=true; $('eMsg').textContent=''; pending=null; $('ePrev').hidden=true;
    $('frameHost').innerHTML = `<iframe src="https://drive.google.com/file/d/${v.id}/preview" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`;
    $('mTitle').textContent = v.title; $('mMeta').textContent = meta(v);
    $('mDesc').textContent = v.description||''; $('mOpen').href = `https://drive.google.com/file/d/${v.id}/view`;
    $('modal').hidden = false; document.body.style.overflow='hidden'; showEditUi(); showComments(); wake();
  }
  // ---- comments (hosted site only; stored in the Google Sheet) ----
  function lsGet(k){ try{ return localStorage.getItem(k)||''; }catch(e){ return ''; } }
  function lsSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  // The browser keeps a private token and the ids of the comments it posted, so people can change only their own.
  function token(){ let t=lsGet('gft-token'); if(!t){ t=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now()).replace(/[^\w-]/g,''); lsSet('gft-token',t); } return t; }
  const mineIds = new Set(JSON.parse(lsGet('gft-mine')||'[]'));
  const saveMine = () => lsSet('gft-mine', JSON.stringify([...mineIds]));
  const passcode = () => lsGet('gft-pass') || $('cPass').value;
  async function api(body){
    const pass = passcode(); if(!pass) throw new Error('Enter the family passcode in the form below first.');
    const r = await (await fetch(C.EDIT_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({passcode:pass,token:token(),...body})})).json();
    if(!r.ok) throw new Error(r.error||'failed'); return r;
  }

  function addCommentEl(c){
    const d=document.createElement('div'); d.className='cmt'; d.dataset.id=c.id||'';
    const t=new Date(c.time), when=isNaN(t)?'':t.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
    d.innerHTML='<b></b><small></small><p></p><div class="cact"></div>';
    d.querySelector('b').textContent=c.name; d.querySelector('small').textContent=when+(c.edited?' · edited':''); d.querySelector('p').textContent=c.text;
    if (c.id && mineIds.has(c.id)) {
      const act=d.querySelector('.cact');
      const eb=document.createElement('button'); eb.textContent='Edit'; eb.onclick=()=>editComment(c,d);
      const db_=document.createElement('button'); db_.textContent='Delete'; db_.onclick=()=>confirmDelete(c,d);
      act.append(eb,db_);
    }
    $('cList').appendChild(d);
  }

  function editComment(c,d){
    const box=d.querySelector('.cact'), p=d.querySelector('p');
    p.hidden=true; box.hidden=true;
    const ed=document.createElement('div'); ed.className='cedit';
    ed.innerHTML='<textarea rows="3" maxlength="1500"></textarea><p class="warn">⚠ Saving will replace your original memory for everyone. The old wording can’t be brought back.</p><button class="btn play sm">Save changes</button><button class="btn info sm">Cancel</button><span class="emsg"></span>';
    const ta=ed.querySelector('textarea'); ta.value=c.text;
    const [save,cancel]=ed.querySelectorAll('button'), msg=ed.querySelector('.emsg');
    cancel.onclick=()=>{ ed.remove(); p.hidden=false; box.hidden=false; };
    save.onclick=async()=>{
      const text=ta.value.trim(); if(!text){ msg.textContent='A comment can’t be empty.'; return; }
      save.disabled=true; msg.textContent='Saving…';
      try{ const r=await api({action:'editComment',id:c.id,text}); Object.assign(c,r.comment); showComments(); }
      catch(e){ msg.textContent='Could not save: '+e.message; save.disabled=false; }
    };
    d.appendChild(ed); ta.focus();
  }

  function confirmDelete(c,d){
    const box=d.querySelector('.cact'); box.hidden=true;
    const w=document.createElement('div'); w.className='cconfirm';
    w.innerHTML='<p class="warn">⚠ Delete this memory? This can’t be undone.</p><button class="btn del sm">Yes, delete it</button><button class="btn info sm">Cancel</button><span class="emsg"></span>';
    const [yes,no]=w.querySelectorAll('button'), msg=w.querySelector('.emsg');
    no.onclick=()=>{ w.remove(); box.hidden=false; };
    yes.onclick=async()=>{
      yes.disabled=true; msg.textContent='Deleting…';
      try{ await api({action:'deleteComment',id:c.id}); comments=comments.filter(x=>x.id!==c.id); mineIds.delete(c.id); saveMine(); showComments(); }
      catch(e){ msg.textContent='Could not delete: '+e.message; yes.disabled=false; }
    };
    d.appendChild(w);
  }

  function showComments(){
    $('comments').hidden=!remote; $('cJump').hidden=!remote; if(!remote||!cur) return;
    $('cList').innerHTML=''; $('cMsg').textContent='';
    const mine=comments.filter(c=>c.video===cur.id);
    mine.forEach(addCommentEl);
    $('cJump').textContent = mine.length ? `💬 Memories (${mine.length})` : '💬 Leave a memory';
    if(!mine.length){ const p=document.createElement('p'); p.className='none'; p.textContent='No comments yet. Be the first to share a memory.'; $('cList').appendChild(p); }
    $('cName').value=lsGet('gft-name'); $('cText').value='';
    $('cPass').value=lsGet('gft-pass'); $('cPass').hidden=!!$('cPass').value;
  }
  $('cJump').onclick = () => { $('comments').scrollIntoView({behavior:'smooth',block:'start'}); setTimeout(()=>$('cText').focus({preventScroll:true}),400); };
  $('cPost').onclick = async () => {
    const name=$('cName').value.trim(), text=$('cText').value.trim(), pass=$('cPass').value;
    if(!pass){ $('cPass').hidden=false; $('cMsg').textContent='Enter the family passcode.'; return; }
    if(!name||!text){ $('cMsg').textContent='Please add your name and a comment.'; return; }
    $('cMsg').textContent='Posting…'; $('cPost').disabled=true;
    try{
      const r=await (await fetch(C.EDIT_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({action:'comment',passcode:pass,token:token(),video:cur.id,name,text})})).json();
      if(!r.ok) throw new Error(r.error||'failed');
      lsSet('gft-pass',pass); lsSet('gft-name',name);
      if(r.comment.id){ mineIds.add(r.comment.id); saveMine(); }
      comments.push(r.comment); showComments();
    }catch(e){ $('cMsg').textContent='Could not post: '+(e&&e.message||'error'); }
    $('cPost').disabled=false;
  };

  // ---- full screen: native where the browser allows it, otherwise a CSS full-screen overlay ----
  const player = $('player');
  const isFull = () => player.classList.contains('fs') || document.fullscreenElement === player || document.webkitFullscreenElement === player;
  let enterFull = async function(){
    if (isFull()) return;
    const req = player.requestFullscreen || player.webkitRequestFullscreen;
    if (req) {
      try {
        await req.call(player);
        try { await screen.orientation.lock('landscape'); } catch(e){}
        return;
      } catch(e){}
    }
    // iPhone Safari and others: cover the whole screen with CSS (rotated when the phone is upright)
    player.classList.add('fs'); $('fsExit').hidden = false; document.documentElement.classList.add('fs-on');
  };
  let exitFull = function(){
    try { screen.orientation.unlock(); } catch(e){}
    if (document.fullscreenElement || document.webkitFullscreenElement) { try { (document.exitFullscreen||document.webkitExitFullscreen).call(document); } catch(e){} }
    player.classList.remove('fs'); $('fsExit').hidden = true; document.documentElement.classList.remove('fs-on');
  };
  $('fsBtn').onclick = () => enterFull();
  $('fsExit').onclick = () => exitFull();
  document.addEventListener('fullscreenchange', () => { if(!document.fullscreenElement) { try{ screen.orientation.unlock(); }catch(e){} } });
  document.addEventListener('keydown', e => { if(e.key==='Escape' && player.classList.contains('fs')) exitFull(); });
  const phone = () => matchMedia('(pointer:coarse) and (max-width:900px), (pointer:coarse) and (max-height:500px)').matches;

  // Auto-hide our own buttons (Close / Exit) a few seconds after full screen starts; tap the top edge to bring them back.
  const landscapePhone = matchMedia('(orientation:landscape) and (pointer:coarse) and (max-height:600px)');
  const inFull = () => isFull() || (landscapePhone.matches && !$('modal').hidden);
  let idleTimer = null;
  function wake(){
    clearTimeout(idleTimer); $('modal').classList.remove('idle');
    if (inFull()) idleTimer = setTimeout(()=> $('modal').classList.add('idle'), 3000);
  }
  ['pointerdown','pointermove'].forEach(ev => $('tapZone').addEventListener(ev, wake));
  landscapePhone.addEventListener('change', wake);
  document.addEventListener('fullscreenchange', wake);
  document.addEventListener('webkitfullscreenchange', wake);
  const _enter = enterFull, _exit = exitFull;
  enterFull = async function(){ await _enter(); wake(); };
  exitFull = function(){ _exit(); wake(); };

  function close(){ exitFull(); cur=null; $('modal').hidden = true; $('frameHost').innerHTML=''; document.body.style.overflow=''; }
  $('close').onclick = close;
  $('modal').onclick = e => { if(e.target.id==='modal') close(); };
  document.addEventListener('keydown', e => { if(e.key==='Escape') close(); });

  function refresh(){
    const q = $('search').value.toLowerCase().trim();
    document.body.classList.toggle('no-hero', !!q);
    $('hero').hidden = !!q;
    render(!q ? videos : videos.filter(v => [v.title,v.year,v.description,v.collection].join(' ').toLowerCase().includes(q)));
  }
  $('search').oninput = refresh;

  function showPrev(f){ $('ePrev').src=URL.createObjectURL(f); $('ePrev').hidden=false; }
  document.addEventListener('paste', e => {
    if(!cur || !canEdit()) return;
    const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith('image/'));
    if(!f) return;
    e.preventDefault();
    if($('editBox').hidden) $('eBtn').click();
    pending=f; showPrev(f); $('hint').hidden=true; $('eMsg').textContent='Image pasted. Now click Save.';
  });
  $('eFile').onchange=()=>{ const f=$('eFile').files[0]; if(f){ pending=null; showPrev(f); } };

  $('eBtn').onclick = () => {
    $('eTitle').value=cur.title||''; $('eYear').value=cur.year||''; $('eDesc').value=cur.description||'';
    $('ePass').hidden = !remote; if(remote){ try{ $('ePass').value = localStorage.getItem('gft-pass')||''; }catch(e){} }
    $('editBox').hidden=false; $('eBtn').hidden=true; $('hint').hidden=true;
  };

  // Shrink an image to a 1280px-wide JPEG and return a data URL
  function toJpeg(file){ return new Promise((res,rej)=>{
    const img=new Image(); img.onload=()=>{ const s=Math.min(1,1280/img.width), c=document.createElement('canvas');
      c.width=Math.round(img.width*s); c.height=Math.round(img.height*s); c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      res(c.toDataURL('image/jpeg',.85)); }; img.onerror=rej; img.src=URL.createObjectURL(file); }); }

  $('eSave').onclick = async () => {
    const data={title:$('eTitle').value.trim()||cur.title, year:$('eYear').value.trim(), description:$('eDesc').value.trim()};
    const f=pending||$('eFile').files[0];
    $('eMsg').textContent='Saving…';
    try{
      if(remote){
        const pass=$('ePass').value; if(!pass){ $('eMsg').textContent='Enter the family passcode.'; return; }
        const body={passcode:pass,id:cur.id,...data}; if(f) body.image=await toJpeg(f);
        const r=await (await fetch(C.EDIT_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(body)})).json();
        if(!r.ok) throw new Error(r.error||'failed');
        try{ localStorage.setItem('gft-pass',pass); }catch(e){}
        Object.assign(cur, r.video);
      } else {
        if(f){ if(!assets){ $('eMsg').textContent='Uploads are only available to the owner/editors.'; return; }
          const a=await assets.upload(f); data.thumbnail=a.url; data.thumbnailAsset=a.id; }
        await db.doc('videos/'+cur.id).set(data); Object.assign(cur,data);
      }
      $('eFile').value=''; pending=null; $('ePrev').hidden=true;
      $('mTitle').textContent=cur.title; $('mMeta').textContent=meta(cur); $('mDesc').textContent=cur.description;
      $('editBox').hidden=true; $('eMsg').textContent=''; showEditUi(); sortVideos(); refresh(); paintHero();
    }catch(e){ $('eMsg').textContent='Could not save: '+(e&&e.message||'error'); }
  };

  try{
    if (!remote && window.claude && claude.use){
      claude.use('assets').then(a=>{assets=a;}).catch(()=>{});
      claude.use('db').then(d=>{
        if(!d) return; db=d; showEditUi();
        db.collection('videos').onSnapshot(snap=>{ overlay(snap.docs.map(x=>({id:x.id,...x.data()}))); refresh(); paintHero(); });
      }).catch(()=>{});
    }
  }catch(e){}
  refresh();
})();
