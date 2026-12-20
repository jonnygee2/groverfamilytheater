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
  let comments = [], talks = [];
  if (C.EDIT_URL) { try {
    const d = await (await fetch(C.EDIT_URL)).json();
    overlay(Array.isArray(d) ? d : d.videos); comments = (d && d.comments) || []; talks = (d && d.talks) || [];
  } catch(e){ console.warn('Edits unavailable', e); } }

  videos.forEach(v => v.collection = v.collection || decade(v.year));
  const sortVideos = () => videos.sort((a,b)=> String(a.year||'').localeCompare(String(b.year||'')) || String(a.title||'').localeCompare(String(b.title||'')));
  sortVideos();

  if (!videos.length) { $('status').textContent = 'No videos yet.'; return; }
  $('status').remove();

  function card(v){
    const b = document.createElement('button'); b.className='card';
    b.innerHTML = `<div class="thumb"><i class="dur"></i></div><div class="cap"><b></b><small></small><p></p></div>`;
    const du=b.querySelector('.dur'); if(v.duration) du.textContent=clock(v.duration); else du.remove();
    b.querySelector('.thumb').style.backgroundImage = `url('${thumb(v)}'),${GRAD}`;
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
      sec.querySelector('h3').innerHTML = '<span></span><small class="cnt"></small>';
      sec.querySelector('h3 span').textContent = k;
      sec.querySelector('.cnt').textContent = groups[k].length + (groups[k].length===1 ? ' video' : ' videos');
      groups[k].forEach(v => sec.querySelector('.scroller').appendChild(card(v)));
      rows.appendChild(sec);
    });
    if (!list.length) rows.innerHTML = '<p style="padding:100px 0;color:#aaa">No matches.</p>';
  }

  let heroIdx = Math.floor(Math.random()*videos.length);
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
  $('heroPlay').onclick = () => open(feat(), true);
  $('heroInfo').onclick = () => open(feat());

  // ---- editing: via the Google Sheet backend (hosted site) or the artifact's own db ----
  let db = null, assets = null, pending = null, cur = null;
  const remote = !!C.EDIT_URL;
  const canEdit = () => remote || !!db;
  function showEditUi(){ if(!cur) return; $('eBtn').hidden = !canEdit() || !$('editBox').hidden; $('hint').hidden = $('eBtn').hidden; }

  // ---- players ----
  // Google Drive's own embedded player: works with no setup, but its controls belong to Google and can't be restyled.
  function drivePlayer(v){
    stopNative();
    $('frameHost').innerHTML = `<iframe src="https://drive.google.com/file/d/${v.id}/preview" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`;
  }
  // Our own player, used for videos with a "src" in videos.json: a direct https link to the file on a real video host.
  // (Google Drive throttles direct streaming, so Drive files always use Drive's player.) Falls back to Drive's player if the file can't be streamed.
  const HIDE_AFTER = 2500, SKIP = 10;
  const streamUrl = v => typeof v.src==='string' && /^https:\/\//.test(v.src) ? v.src : '';
  let np = null;
  function stopNative(){
    if(!np) return;
    clearTimeout(np.hide); clearTimeout(np.tap); clearTimeout(np.stall); clearTimeout(np.flash);
    const vid=np.video; np=null; vid.pause(); vid.removeAttribute('src'); vid.load();
    $('player').classList.remove('native','ui-off'); $('modal').classList.remove('idle');
  }
  const ICON = {
    play:'<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" fill="currentColor"/>',
    pause:'<rect x="5.5" y="4" width="4.5" height="16" rx="1.2" fill="currentColor"/><rect x="14" y="4" width="4.5" height="16" rx="1.2" fill="currentColor"/>',
    back:'<path d="M4.5 12.5a7.5 7.5 0 1 0 2.6-5.7"/><path d="M7.6 2.8 6.6 7.2l4.4.9"/><text x="12" y="15.6">10</text>',
    fwd:'<path d="M19.5 12.5a7.5 7.5 0 1 1-2.6-5.7"/><path d="M16.4 2.8l1 4.4-4.4.9"/><text x="12" y="15.6">10</text>',
    sound:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
    muted:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/>',
    full:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    small:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'
  };
  const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  function nativePlayer(v, autoplay){
    stopNative();
    const host=$('frameHost'), box=$('player');
    host.innerHTML = `<video playsinline preload="metadata"></video>
      <div class="np-tap"></div><div class="np-flash" aria-hidden="true"></div><div class="np-spin" aria-hidden="true"></div>
      <div class="np-ui">
        <div class="np-title"></div>
        <div class="np-mid"><button data-a="back" aria-label="Back 10 seconds">${svg('back')}</button><button data-a="play" class="big" aria-label="Play">${svg('play')}</button><button data-a="fwd" aria-label="Forward 10 seconds">${svg('fwd')}</button></div>
        <div class="np-bar"><input type="range" min="0" max="1000" step="1" value="0" aria-label="Seek"><span class="np-time">0:00</span><button data-a="mute" aria-label="Mute">${svg('sound')}</button><button data-a="full" aria-label="Full screen">${svg('full')}</button></div>
      </div>`;
    const q=s=>host.querySelector(s), vid=q('video'), bar=q('input'), time=q('.np-time'), tap=q('.np-tap'), flash=q('.np-flash');
    const me=np={video:vid};
    const btn=n=>host.querySelector(`[data-a="${n}"]`);
    const alive=()=>np===me;
    let scrubbing=false, lastTap=0, lastSide=0;
    box.classList.add('native'); q('.np-title').textContent=v.title+(v.year?' · '+v.year:'');
    vid.poster=thumb(v,1600);

    const length=()=>isFinite(vid.duration)&&vid.duration>0 ? vid.duration : (v.duration||0);
    const visible=()=>!box.classList.contains('ui-off');
    const hideUi=force=>{ if(!alive()||scrubbing||(vid.paused&&force!==true)) return; clearTimeout(me.hide); box.classList.add('ui-off'); $('modal').classList.add('idle'); };
    const showUi=()=>{ if(!alive()) return; clearTimeout(me.hide); box.classList.remove('ui-off'); $('modal').classList.remove('idle'); if(!vid.paused&&!scrubbing) me.hide=setTimeout(()=>hideUi(),HIDE_AFTER); };
    me.show=showUi;
    const paint=()=>{ const d=length(), t=scrubbing ? bar.value/1000*d : vid.currentTime;
      if(!scrubbing) bar.value=d ? t/d*1000 : 0;
      bar.style.setProperty('--p',(d?t/d*100:0)+'%'); bar.setAttribute('aria-valuetext',clock(t)+' of '+clock(d));
      time.textContent=clock(t)+' / '+clock(d); };
    const fallback=()=>{ if(alive()) drivePlayer(v); };
    const play=()=>{ const p=vid.play(); if(p) p.catch(e=>{ if(alive() && e.name==='NotSupportedError') fallback(); }); };
    const toggle=()=>{ vid.paused ? play() : vid.pause(); };
    const skip=s=>{ const d=length(); vid.currentTime=Math.max(0,Math.min(d?d-.5:0,vid.currentTime+s)); paint(); };
    const ripple=s=>{ flash.textContent=(s<0?'« ':'')+SKIP+' seconds'+(s>0?' »':''); flash.className='np-flash on '+(s<0?'l':'r'); clearTimeout(me.flash); me.flash=setTimeout(()=>flash.className='np-flash',500); };
    me.toggle=toggle; me.skip=s=>{ skip(s); ripple(s); }; me.mute=()=>{ vid.muted=!vid.muted; };
    me.paintFull=()=>{ const f=isFull(), b=btn('full'); b.innerHTML=svg(f?'small':'full'); b.setAttribute('aria-label',f?'Exit full screen':'Full screen'); };

    const loading=on=>box.classList.toggle('np-wait',on);
    loading(false);
    vid.addEventListener('play',()=>{ btn('play').innerHTML=svg('pause'); btn('play').setAttribute('aria-label','Pause'); showUi();
      if(vid.readyState<1){ clearTimeout(me.stall); me.stall=setTimeout(()=>{ if(alive()&&vid.readyState<1) fallback(); },20000); } });
    vid.addEventListener('pause',()=>{ btn('play').innerHTML=svg('play'); btn('play').setAttribute('aria-label','Play'); showUi(); });
    vid.addEventListener('waiting',()=>loading(true));
    ['playing','canplay','seeked','pause'].forEach(e=>vid.addEventListener(e,()=>loading(false)));
    ['timeupdate','durationchange','seeked'].forEach(e=>vid.addEventListener(e,paint));
    vid.addEventListener('volumechange',()=>{ const b=btn('mute'); b.innerHTML=svg(vid.muted?'muted':'sound'); b.setAttribute('aria-label',vid.muted?'Unmute':'Mute'); });
    vid.addEventListener('error',fallback);

    btn('play').onclick=toggle;
    btn('back').onclick=()=>{ skip(-SKIP); showUi(); };
    btn('fwd').onclick=()=>{ skip(SKIP); showUi(); };
    btn('mute').onclick=()=>{ me.mute(); showUi(); };
    btn('full').onclick=()=>{ isFull()?exitFull():enterFull(); showUi(); };
    bar.addEventListener('input',()=>{ scrubbing=true; showUi(); paint(); });
    bar.addEventListener('change',()=>{ const d=length(); if(d) vid.currentTime=bar.value/1000*d; scrubbing=false; paint(); showUi(); });

    // Touch: one tap shows or hides the controls, a double tap on either side skips 10 seconds.
    // Mouse: moving shows the controls, a click hides or shows them, a double click toggles full screen.
    // Only the play button (or the space bar) plays and pauses.
    let hiddenAt=0, hiddenX=0, hiddenY=0;
    const flip=e=>{ if(visible()){ hideUi(true); hiddenAt=Date.now(); hiddenX=e.clientX; hiddenY=e.clientY; } else showUi(); };
    tap.addEventListener('click',e=>{
      const touch=e.pointerType ? e.pointerType!=='mouse' : matchMedia('(pointer:coarse)').matches;
      if(!touch){ flip(e); return; }
      const x=e.offsetX/tap.offsetWidth, side=x<.35?-1:x>.65?1:0, now=Date.now();
      if(side && side===lastSide && now-lastTap<320){ clearTimeout(me.tap); lastTap=now; me.skip(side*SKIP); return; }
      lastTap=now; lastSide=side;
      clearTimeout(me.tap); if(side) me.tap=setTimeout(()=>flip(e),250); else flip(e);
    });
    tap.addEventListener('dblclick',()=>{ if(matchMedia('(pointer:fine)').matches) isFull()?exitFull():enterFull(); });
    host.onpointermove=e=>{ if(e.pointerType!=='mouse') return;
      // right after a click hides the controls, ignore tiny hand movements so they stay hidden
      if(!visible() && (Date.now()-hiddenAt<600 || Math.hypot(e.clientX-hiddenX,e.clientY-hiddenY)<12)) return;
      showUi(); };
    host.onpointerleave=e=>{ if(e.pointerType==='mouse') hideUi(); };
    q('.np-ui').addEventListener('focusin',e=>{ if(e.target.matches(':focus-visible')) showUi(); });

    vid.src=streamUrl(v);
    paint(); showUi(); if(autoplay) play();
  }
  document.addEventListener('keydown',e=>{
    if(!np || e.ctrlKey||e.metaKey||e.altKey || e.target.closest('input,textarea,select,audio,button')) return;
    const k=e.key.toLowerCase();
    if(k===' '||k==='k') np.toggle(); else if(k==='arrowleft') np.skip(-SKIP); else if(k==='arrowright') np.skip(SKIP);
    else if(k==='m') np.mute(); else if(k==='f') isFull()?exitFull():enterFull(); else return;
    e.preventDefault(); np.show();
  });

  function open(v, autoplay){
    cur=v; $('editBox').hidden=true; $('eMsg').textContent=''; pending=null; $('ePrev').hidden=true;
    if (streamUrl(v)) nativePlayer(v, autoplay); else drivePlayer(v);
    $('mTitle').textContent = v.title; $('mMeta').textContent = meta(v);
    $('mDesc').textContent = v.description||'';
    $('modal').hidden = false; document.body.style.overflow='hidden'; showEditUi(); showComments(); showTalks(); wake();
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

  // ---- talk tracks: voice recordings that play alongside a video (the Drive player can't be synced, so the
  //      recording and playback both start from a 3-2-1 countdown while the person presses play on the video) ----
  const fmtT = s => { s=Math.round(s||0); const m=Math.floor(s/60); return m+':'+String(s%60).padStart(2,'0'); };
  const mineTalks = new Set(JSON.parse(lsGet('gft-talks')||'[]'));
  const saveTalks = () => lsSet('gft-talks', JSON.stringify([...mineTalks]));
  let rec=null; // {stream, mr, chunks, t0, acc, paused, timer, mime}
  const talkMime = () => { if(!window.MediaRecorder) return ''; return ['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg'].find(t=>MediaRecorder.isTypeSupported(t))||''; };

  function stopRec(){ if(!rec) return; clearInterval(rec.timer); clearTimeout(rec.cd); try{ rec.mr&&rec.mr.state!=='inactive'&&rec.mr.stop(); }catch(e){} rec.stream.getTracks().forEach(t=>t.stop()); }
  function resetTalkUi(){
    stopRec(); rec=null; $('tLive').hidden=true; $('tReview').hidden=true; $('tStart').hidden=false; $('tMsg').textContent='';
    const a=$('tAudio'); if(a.src.startsWith('blob:')) URL.revokeObjectURL(a.src); a.removeAttribute('src'); a.load();
  }
  function showTalks(){
    $('talks').hidden=!remote; if(!remote||!cur) return;
    resetTalkUi(); document.querySelectorAll('#tList audio').forEach(a=>a.pause());
    const L=$('tList'); L.innerHTML='';
    const mine=talks.filter(t=>t.video===cur.id);
    if(!mine.length){ const p=document.createElement('p'); p.className='none'; p.textContent='No talk tracks yet.'; L.appendChild(p); }
    mine.forEach(addTalkEl);
    $('tStart').hidden=!talkMime();
    if(!talkMime()) $('tMsg').textContent='Recording isn’t supported in this browser.';
    $('tName').value=lsGet('gft-name'); $('tPass').value=lsGet('gft-pass'); $('tPass').hidden=!!$('tPass').value;
  }
  function addTalkEl(t){
    const d=document.createElement('div'); d.className='trk';
    const when=new Date(t.time); 
    d.innerHTML='<b></b><small></small><div class="tact"></div>';
    d.querySelector('b').textContent=t.name;
    d.querySelector('small').textContent=(isNaN(when)?'':when.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}))+(t.seconds?' · '+fmtT(t.seconds):'');
    const act=d.querySelector('.tact'), play=document.createElement('button'); play.className='btn play sm tbtn'; play.textContent='▶ Play with video';
    play.onclick=()=>playTalk(t,d,play);
    act.appendChild(play);
    if(mineTalks.has(t.id)){
      const del=document.createElement('button'); del.className='btn del sm tbtn'; del.textContent='Delete';
      del.onclick=async()=>{
        if(del.dataset.sure!=='1'){ del.dataset.sure='1'; del.textContent='Tap again to delete for good'; setTimeout(()=>{ del.dataset.sure=''; del.textContent='Delete'; },4000); return; }
        del.disabled=true; try{ await tapi({action:'deleteTalk',id:t.id}); talks=talks.filter(x=>x.id!==t.id); mineTalks.delete(t.id); saveTalks(); showTalks(); }catch(e){ del.disabled=false; del.textContent='Delete'; $('tMsg').textContent='Could not delete: '+e.message; }
      };
      act.appendChild(del);
    }
    $('tList').appendChild(d);
  }
  async function tapi(body){
    const pass=lsGet('gft-pass')||$('tPass').value; if(!pass){ $('tPass').hidden=false; throw new Error('Enter the family passcode.'); }
    const r=await (await fetch(C.EDIT_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({passcode:pass,token:token(),...body})})).json();
    if(!r.ok) throw new Error(r.error||'failed'); return r;
  }
  async function playTalk(t,d,btn){
    d.querySelectorAll('audio,.cdown').forEach(x=>x.remove());
    document.querySelectorAll('#tList audio').forEach(a=>a.pause());
    btn.disabled=true; btn.textContent='Loading…';
    try{
      const r=await (await fetch(C.EDIT_URL+'?talk='+encodeURIComponent(t.id))).json(); if(!r.ok) throw new Error(r.error||'failed');
      const bin=atob(r.data), u8=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
      const a=document.createElement('audio'); a.controls=true; a.src=URL.createObjectURL(new Blob([u8],{type:r.mime})); d.appendChild(a);
      btn.disabled=false; btn.textContent='↻ Start over';
      btn.onclick=()=>countdown(d,()=>{ a.currentTime=0; a.play(); });
      countdown(d,()=>{ a.play(); });
    }catch(e){ btn.disabled=false; btn.textContent='▶ Play with video'; $('tMsg').textContent='Could not load: '+e.message; }
  }
  // 3-2-1, then "Go": press play on the video at "Go" so voice and picture line up.
  function countdown(host,go){
    host.querySelectorAll('.cdown').forEach(x=>x.remove());
    const c=document.createElement('p'); c.className='cdown'; host.appendChild(c); let n=3;
    c.textContent='Get ready to press play on the video… '+n;
    const iv=setInterval(()=>{ n--; if(n>0){ c.textContent='Get ready to press play on the video… '+n; } else { clearInterval(iv); c.textContent='▶ GO – press play on the video now'; go(); setTimeout(()=>c.remove(),4000); } },1000);
  }

  $('tStart').onclick = async () => {
    $('tMsg').textContent='';
    try{ var stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); }
    catch(e){ $('tMsg').textContent='Microphone access was blocked. Allow it in your browser and try again.'; return; }
    document.querySelectorAll('#tList audio').forEach(a=>a.pause());
    const mime=talkMime(); rec={stream,mime,chunks:[],acc:0,paused:false,t0:0};
    $('tStart').hidden=true; $('tLive').hidden=false; $('tReview').hidden=true;
    const clock=$('tClock'); clock.className=''; $('tPause').hidden=true; $('tStop').hidden=true;
    let n=3; clock.textContent=n; $('tHelp').textContent='Get ready. Recording starts at “GO”: press play on the video at that moment, then start talking.';
    rec.cd=setTimeout(function tick(){ n--; if(n>0){ clock.textContent=n; rec.cd=setTimeout(tick,1000); } else beginRec(); },1000);
  };
  function beginRec(){
    const mr=new MediaRecorder(rec.stream, Object.assign({audioBitsPerSecond:24000}, rec.mime?{mimeType:rec.mime}:{}));
    rec.mr=mr; mr.ondataavailable=e=>{ if(e.data&&e.data.size) rec.chunks.push(e.data); };
    mr.onstop=()=>{ if(!rec||rec.cancel) return; const blob=new Blob(rec.chunks,{type:(rec.mime||mr.mimeType||'audio/webm').split(';')[0]}); rec.blob=blob; rec.seconds=rec.acc; 
      $('tLive').hidden=true; $('tReview').hidden=false; const a=$('tAudio'); a.src=URL.createObjectURL(blob); $('tMsg').textContent=''; };
    mr.start(1000); rec.t0=Date.now(); rec.acc=0;
    $('tPause').hidden=false; $('tStop').hidden=false; $('tPause').textContent='Pause'; $('tClock').className='rec'; $('tHelp').textContent='Recording… press play on the video now. If you pause the video, pause here too.';
    rec.timer=setInterval(()=>{ const sec=rec.acc+(rec.paused?0:(Date.now()-rec.t0)/1000); $('tClock').textContent=fmtT(sec); if(sec>=2700) $('tStop').click(); },250);
  }
  $('tPause').onclick = () => {
    if(!rec||!rec.mr) return;
    if(!rec.paused){ rec.mr.pause(); rec.acc+=(Date.now()-rec.t0)/1000; rec.paused=true; $('tPause').textContent='Resume'; $('tClock').className=''; $('tHelp').textContent='Paused. Resume here when you resume the video.'; }
    else { rec.mr.resume(); rec.t0=Date.now(); rec.paused=false; $('tPause').textContent='Pause'; $('tClock').className='rec'; $('tHelp').textContent='Recording…'; }
  };
  $('tStop').onclick = () => { if(!rec||!rec.mr) return; if(!rec.paused) rec.acc+=(Date.now()-rec.t0)/1000; clearInterval(rec.timer); rec.stream.getTracks().forEach(t=>t.stop()); rec.mr.stop(); };
  $('tCancel').onclick = $('tDiscard').onclick = () => { if(rec) rec.cancel=true; resetTalkUi(); $('tStart').hidden=!talkMime(); };
  $('tSave').onclick = async () => {
    const name=$('tName').value.trim(); if(!rec||!rec.blob) return;
    if(!name){ $('tMsg').textContent='Please add your name.'; return; }
    $('tMsg').textContent='Saving…'; $('tSave').disabled=true;
    try{
      const audio=await new Promise((res,rej)=>{ const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.onerror=rej; fr.readAsDataURL(rec.blob); });
      const r=await tapi({action:'talk',video:cur.id,name,audio,seconds:rec.seconds});
      lsSet('gft-name',name); if($('tPass').value) lsSet('gft-pass',$('tPass').value);
      mineTalks.add(r.talk.id); saveTalks(); talks.push(r.talk); showTalks(); $('tMsg').textContent='Saved ✓';
    }catch(e){ $('tMsg').textContent='Could not save: '+e.message; }
    $('tSave').disabled=false;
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
  $('fsTop').onclick = () => { if(player.classList.contains('fs')||document.fullscreenElement||document.webkitFullscreenElement) exitFull(); else enterFull(); };
  $('fsExit').onclick = () => exitFull();
  document.addEventListener('fullscreenchange', () => { if(!document.fullscreenElement) { try{ screen.orientation.unlock(); }catch(e){} } });
  document.addEventListener('keydown', e => { if(e.key==='Escape' && player.classList.contains('fs')) exitFull(); });
  const phone = () => matchMedia('(pointer:coarse) and (max-width:900px), (pointer:coarse) and (max-height:500px)').matches;

  // Auto-hide our own buttons (Close / Exit) a few seconds after full screen starts; tap the top edge to bring them back.
  const landscapePhone = matchMedia('(orientation:landscape) and (pointer:coarse) and (max-height:600px)');
  const inFull = () => isFull() || (landscapePhone.matches && !$('modal').hidden);
  let idleTimer = null;
  function wake(){
    clearTimeout(idleTimer); if (np) { np.paintFull(); np.show(); return; }
    $('modal').classList.remove('idle');
    if (inFull()) idleTimer = setTimeout(()=> $('modal').classList.add('idle'), 3000);
  }
  ['pointerdown','pointermove'].forEach(ev => $('tapZone').addEventListener(ev, wake));
  landscapePhone.addEventListener('change', wake);
  document.addEventListener('fullscreenchange', wake);
  document.addEventListener('webkitfullscreenchange', wake);
  const _enter = enterFull, _exit = exitFull;
  enterFull = async function(){ await _enter(); wake(); };
  exitFull = function(){ _exit(); wake(); };

  function close(){ exitFull(); resetTalkUi(); document.querySelectorAll("#tList audio").forEach(a=>a.pause()); cur=null; stopNative(); $('modal').hidden = true; $('frameHost').innerHTML=''; document.body.style.overflow=''; }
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
