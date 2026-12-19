/* Trình xem PDF ngay trên web (pdf.js tự host trong vendor/pdfjs, không chuyển sang trang ngoài).
   Thêm work mới: copy một thẻ <article class="work"> trong work.html, đổi id, tiêu đề và data-pdf="files/ten-file.pdf" */
(function(){
  if(!window.pdfjsLib){return}
  pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdfjs/pdf.worker.min.js';
  var docs={}, viewer=document.getElementById('viewer'), pagesEl=viewer.querySelector('.vpages'),
      scrollEl=viewer.querySelector('.vscroll'), titleEl=viewer.querySelector('.vtitle'),
      pageEl=viewer.querySelector('.vpage'), dlEl=viewer.querySelector('.vdl'), closeBtn=viewer.querySelector('.vclose'),
      opener=null, pushed=false, io=null, pio=null, current=null;
  var DPR=Math.min(window.devicePixelRatio||1,2);

  function load(url){return docs[url]||(docs[url]=pdfjsLib.getDocument({url:url}).promise)}

  /* ---- thumbnails ---- */
  document.querySelectorAll('.work .thumb').forEach(function(a){
    var cv=a.querySelector('canvas'), url=a.dataset.pdf;
    load(url).then(function(pdf){
      var cnt=a.querySelector('.count'); if(cnt){cnt.textContent=pdf.numPages+(pdf.numPages>1?(a.dataset.unit||' pages'):' page')}
      return pdf.getPage(1)
    }).then(function(pg){
      var box=a.getBoundingClientRect(), w=Math.max(box.width,320)*DPR;
      var v0=pg.getViewport({scale:1}), s=w/v0.width, v=pg.getViewport({scale:s});
      cv.width=Math.round(v.width); cv.height=Math.round(Math.min(v.height,w*9/16));
      return pg.render({canvasContext:cv.getContext('2d'),viewport:v}).promise
    }).then(function(){a.classList.add('ready')}).catch(function(){a.classList.add('failed')});
  });

  /* ---- viewer ---- */
  function build(pdf){
    pagesEl.innerHTML=''; var tasks=[];
    for(var i=1;i<=pdf.numPages;i++){tasks.push(pdf.getPage(i))}
    return Promise.all(tasks).then(function(pgs){
      var first=pgs[0].getViewport({scale:1}), landscape=first.width>first.height;
      pagesEl.className='vpages '+(landscape?'land':'port');
      var cssW=Math.min(landscape?1040:780,window.innerWidth-32);
      pgs.forEach(function(pg,idx){
        var v1=pg.getViewport({scale:1}), s=cssW*DPR/v1.width, v=pg.getViewport({scale:s});
        var wrap=document.createElement('div'); wrap.className='vpg'; wrap.dataset.n=idx+1;
        wrap.style.aspectRatio=v1.width+' / '+v1.height;
        var cv=document.createElement('canvas'); cv.width=Math.round(v.width); cv.height=Math.round(v.height);
        wrap.appendChild(cv); pagesEl.appendChild(wrap);
        wrap._render=function(){ if(wrap._done)return; wrap._done=true; pg.render({canvasContext:cv.getContext('2d'),viewport:v}) };
      });
      if(io)io.disconnect(); if(pio)pio.disconnect();
      io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target._render()}})},{root:scrollEl,rootMargin:'1400px 0px'});
      pio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){pageEl.textContent=e.target.dataset.n+' / '+pdf.numPages}})},{root:scrollEl,rootMargin:'-45% 0px -50% 0px'});
      pagesEl.querySelectorAll('.vpg').forEach(function(w){io.observe(w);pio.observe(w)});
      pageEl.textContent='1 / '+pdf.numPages;
    });
  }
  function openViewer(a,push){
    var url=a.dataset.pdf, title=a.dataset.title||''; current=a.closest('.work');
    opener=a; titleEl.textContent=title; dlEl.href=url; viewer.setAttribute('aria-label',title);
    viewer.hidden=false; document.documentElement.classList.add('lock'); scrollEl.scrollTop=0;
    pagesEl.innerHTML='<p class="vmsg">Loading…</p>'; pageEl.textContent='';
    closeBtn.focus();
    if(push&&current&&location.hash!=='#'+current.id){history.pushState(null,'','#'+current.id);pushed=true}
    load(url).then(build).catch(function(){pagesEl.innerHTML='<p class="vmsg">Could not load this file. <a href="'+url+'" target="_blank" rel="noopener">Open the PDF</a></p>'});
  }
  function closeUI(){
    viewer.hidden=true; document.documentElement.classList.remove('lock'); pagesEl.innerHTML='';
    if(io)io.disconnect(); if(pio)pio.disconnect();
    if(opener){opener.focus();opener=null}
  }
  function close(){
    if(pushed){pushed=false;history.back();return}
    if(location.hash){history.replaceState(null,'',location.pathname+location.search)}
    closeUI();
  }
  function fromHash(){
    var id=location.hash.slice(1), card=id&&document.getElementById(id);
    var a=card&&card.querySelector('.thumb');
    if(a){ if(viewer.hidden||current!==card){openViewer(a,false)} } else if(!viewer.hidden){closeUI()}
  }
  document.querySelectorAll('[data-pdf]').forEach(function(el){
    el.addEventListener('click',function(e){
      if(e.metaKey||e.ctrlKey||e.shiftKey)return;
      e.preventDefault(); var a=el.closest('.work').querySelector('.thumb'); openViewer(a,true);
    });
  });
  closeBtn.addEventListener('click',close);
  viewer.addEventListener('click',function(e){if(e.target===viewer||e.target===scrollEl||e.target===pagesEl){close()}});
  document.addEventListener('keydown',function(e){
    if(viewer.hidden)return;
    if(e.key==='Escape'){close()}
    else if(e.key==='Tab'){ /* giữ focus trong khung xem */
      var f=[closeBtn,dlEl]; var i=f.indexOf(document.activeElement);
      e.preventDefault(); f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();
    }
  });
  window.addEventListener('popstate',function(){pushed=false;fromHash()});
  window.addEventListener('hashchange',fromHash);
  fromHash();
})();
