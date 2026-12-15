(async function(){
  const C = window.CONFIG, $ = id => document.getElementById(id);
  const thumb = (v,w=800) => v.thumbnail ? encodeURI(v.thumbnail) : `https://drive.google.com/thumbnail?id=${v.id}&sz=w${w}`;

  // "1988-1989 Moving to Tuscon.mp4" -> {year:"1988–1989", title:"Moving to Tuscon"}
  function fromFilename(name){
    let n = name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim();
    const m = n.match(/^((?:19|20)\d\d(?:\s*[-–]\s*(?:19|20)\d\d)?)\s+(.*)$/);
    return m ? {year:m[1].replace(/\s*-\s*/,'–'), title:m[2]} : {year:'', title:n};
  }
  const decade = y => { const m=(y||'').match(/(19|20)\d\d/); return m ? `The ${m[0].slice(0,3)}0s` : 'More Videos'; };

  let manual = [];
  try { manual = await (await fetch('videos.json',{cache:'no-cache'})).json(); } catch(e){}
  let videos = manual.slice();

  if (C.API_KEY) {
    try {
      const q = encodeURIComponent(`'${C.FOLDER_ID}' in parents and mimeType contains 'video/' and trashed=false`);
      const r = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=files(id,name)&orderBy=name&key=${C.API_KEY}`)).json();
      const known = new Set(videos.map(v=>v.id));
      (r.files||[]).forEach(f => { if(!known.has(f.id)) videos.push({id:f.id, ...fromFilename(f.name), description:''}); });
    } catch(e){ console.warn('Drive listing failed; using videos.json only', e); }
  }

  videos.forEach(v => v.collection = v.collection || decade(v.year));
  videos.sort((a,b)=> (a.year||'').localeCompare(b.year||'') || a.title.localeCompare(b.title));

  if (!videos.length) { $('status').textContent = 'No videos yet.'; return; }
  $('status').remove();

  function card(v){
    const b = document.createElement('button'); b.className='card';
    b.innerHTML = `<div class="thumb" style="background-image:url('${thumb(v)}'),linear-gradient(135deg,#34507a,#14182b)"><span></span></div>
      <div class="cap"><b></b><small></small><p></p></div>`;
    b.querySelector('span').textContent = v.title;
    b.querySelector('b').textContent = v.title;
    b.querySelector('small').textContent = v.year || '';
    b.querySelector('p').textContent = v.description || '';
    // If the thumbnail fails to load, the gradient + title remain.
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

  const feat = videos.find(v=>v.featured) || videos[0];
  function paintHero(){
    $('hero').hidden = !!$('search').value.trim();
    $('heroArt').style.backgroundImage = `url('${thumb(feat,1600)}'),linear-gradient(135deg,#34507a,#14182b)`;
    $('heroTitle').textContent = feat.title;
    $('heroMeta').textContent = feat.year || '';
    $('heroDesc').textContent = feat.description || '';
  }
  paintHero();
  $('heroPlay').onclick = $('heroInfo').onclick = () => open(feat);

  let cur=null;
  function open(v){
    cur=v; $('editBox').hidden=true; $('eBtn').hidden=!db; $('hint').hidden=!db; $('eMsg').textContent='';
    $('player').innerHTML = `<iframe src="https://drive.google.com/file/d/${v.id}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    $('mTitle').textContent = v.title; $('mMeta').textContent = v.year||'';
    $('mDesc').textContent = v.description||''; $('mOpen').href = `https://drive.google.com/file/d/${v.id}/view`;
    $('modal').hidden = false; document.body.style.overflow='hidden';
  }
  function close(){ cur=null; $('modal').hidden = true; $('player').innerHTML=''; document.body.style.overflow=''; }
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

  // Editing (only where the page has a database, i.e. in the Claude artifact)
  let db = null, assets = null, pending = null;
  function showPrev(f){ $('ePrev').src=URL.createObjectURL(f); $('ePrev').hidden=false; }
  document.addEventListener('paste', e => {
    if(!cur || !db) return;
    const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith('image/'));
    if(!f) return;
    e.preventDefault();
    if($('editBox').hidden) $('eBtn').click();
    pending=f; showPrev(f); $('hint').hidden=true; $('eMsg').textContent='Image pasted. Now click Save.';
  });
  $('eFile').onchange=()=>{const f=$('eFile').files[0]; if(f){ pending=null;showPrev(f);}};
  $('eBtn').onclick = () => {
    $('eTitle').value=cur.title||''; $('eYear').value=cur.year||''; $('eDesc').value=cur.description||'';
    $('editBox').hidden=false; $('eBtn').hidden=true;
  };
  $('eSave').onclick = async () => {
    const data={title:$('eTitle').value.trim()||cur.title, year:$('eYear').value.trim(), description:$('eDesc').value.trim()};
    const f=pending||$('eFile').files[0];
    if(f){
      if(!assets){ $('eMsg').textContent='Uploads are only available to the owner/editors.'; return; }
      try{ $('eMsg').textContent='Uploading…'; const a=await assets.upload(f); data.thumbnail=a.url; data.thumbnailAsset=a.id; }
      catch(e){ $('eMsg').textContent='Upload failed: '+(e&&e.message||'error'); return; }
    }
    $('eMsg').textContent='Saving…';
    try{
      await db.doc('videos/'+cur.id).set(data);
      Object.assign(cur,data); $('eFile').value=''; pending=null; $('ePrev').hidden=true; $('mTitle').textContent=cur.title; $('mMeta').textContent=cur.year; $('mDesc').textContent=cur.description;
      $('editBox').hidden=true; $('eBtn').hidden=false; $('eMsg').textContent=''; refresh(); paintHero();
    }catch(e){ $('eMsg').textContent='Could not save (only the owner/editors can).'; }
  };
  try{
    if (window.claude && claude.use) claude.use('assets').then(a=>{assets=a;}).catch(()=>{});
    if (window.claude && claude.use) claude.use('db').then(d=>{
      if(!d) return; db=d;
      if(cur){ $('eBtn').hidden=false; $('hint').hidden=false; }
      db.collection('videos').onSnapshot(snap=>{
        snap.docs.forEach(doc=>{ const v=videos.find(x=>x.id===doc.id); if(v) Object.assign(v,doc.data()); });
        refresh(); paintHero();
      });
    }).catch(()=>{});
  }catch(e){}
  render(videos);
})();
