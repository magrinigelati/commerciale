// Prove automatiche del portale commerciale. Si lanciano prima di ogni pubblicazione:
//   cd prove && npm install && node esegui.js
// Opzioni: --aggiorna-riferimenti  salva come nuovo riferimento la grafica attuale del foglio di carico
//          --solo=nome1,nome2       esegue solo alcune prove
// Il portale gira in locale con un Supabase finto (finto-supabase.js + dati.js): niente rete verso il portale vero.
const fs=require('fs'),path=require('path'),http=require('http');
const {chromium}=require('playwright-core');
const {PNG}=require('pngjs');const pixelmatch=require('pixelmatch');
const pdfjs=require('pdfjs-dist/legacy/build/pdf.js');

const RADICE=path.resolve(__dirname,'..'),NM=path.join(__dirname,'node_modules'),RIS=path.join(__dirname,'risultati'),RIF=path.join(__dirname,'riferimenti');
const ARG=process.argv.slice(2),AGGIORNA=ARG.includes('--aggiorna-riferimenti');
const SOLO=(ARG.find(a=>a.startsWith('--solo='))||'').slice(7).split(',').filter(Boolean);
const CHROME=process.env.CHROME||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>fs.existsSync(p));
fs.mkdirSync(RIS,{recursive:true});fs.mkdirSync(RIF,{recursive:true});

// ---------- server locale della cartella del portale ----------
const TIPI={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.pdf':'application/pdf','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.txt':'text/plain'};
function server(){return new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
  const f=path.join(RADICE,p);if(!f.startsWith(RADICE)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':TIPI[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(r)});
  s.listen(0,'127.0.0.1',()=>ok(s))})}

// ---------- pagina con Supabase finto ----------
const LIB={
  'supabase-js':()=>fs.readFileSync(path.join(__dirname,'dati.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'finto-supabase.js'),'utf8'),
  'pdf-lib.min.js':()=>fs.readFileSync(path.join(NM,'pdf-lib/dist/pdf-lib.min.js')),
  'jszip.min.js':()=>fs.readFileSync(path.join(NM,'jszip/dist/jszip.min.js')),
  'pdf.worker.min.js':()=>fs.readFileSync(path.join(NM,'pdfjs-dist/build/pdf.worker.min.js')),
  'pdf.min.js':()=>fs.readFileSync(path.join(NM,'pdfjs-dist/build/pdf.min.js'))};
async function apri(browser,base,opz={}){
  const ctx=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'it-IT',timezoneId:'Europe/Rome'});
  const page=await ctx.newPage();const errori=[],mail=[];
  page.on('pageerror',e=>errori.push('Errore: '+e.message+(process.env.DETTAGLI?' '+e.stack:'')));
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|favicon|fonts\.g/.test(m.text()))errori.push('Console: '+m.text())});
  page.on('dialog',d=>{errori.push('Finestra di avviso: '+d.message());d.dismiss()});
  await page.route(/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/,r=>{const u=r.request().url(),k=Object.keys(LIB).find(k=>u.includes(k));
    return k?r.fulfill({status:200,contentType:'text/javascript',body:LIB[k]()}):r.fulfill({status:404,body:''})});
  await page.route(/supabase\.co/,async r=>{const u=r.request().url();
    if(/functions\/v1\/invia-ordine/.test(u)){mail.push(JSON.parse(r.request().postData()||'{}'));return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'})}
    return r.fulfill({status:200,contentType:'application/json',body:'{}'})});
  await page.route(/\/prove\/finto\//,r=>r.fulfill({status:200,contentType:'application/pdf',body:fs.readFileSync(path.join(RADICE,'modulo-presa-ordini.pdf'))}));
  await page.addInitScript(r=>{try{localStorage.setItem('avviso_visto','tutti')}catch(e){}window.__RITARDO=r},opz.ritardo||0);
  await page.goto(base+'/index.html');
  await page.waitForFunction(()=>typeof view!=='undefined'&&window.ME&&!document.querySelector('#s-app').hidden||document.querySelector('.tile'),null,{timeout:15000}).catch(()=>{});
  await page.waitForSelector('.tile[data-go="fam"]',{timeout:15000});
  await chiudiAvvisi(page);
  return {page,ctx,errori,mail};
}
async function chiudiAvvisi(page){for(let i=0;i<3;i++){const b=await page.$('#avv-ok');if(!b)break;await b.click();await page.waitForTimeout(150)}}
const stato=page=>page.evaluate(()=>({view,titolo:(document.querySelector('.brand h1')||{}).textContent||'',
  home:!!document.querySelector('.tile[data-go="fam"]'),finestre:document.querySelectorAll('.fview,.cpbig').length,
  testo:(document.querySelector('#view')||document.body).innerText.slice(0,200)}));

// ---------- prove ----------
const PROVE=[];const prova=(nome,desc,fn)=>PROVE.push({nome,desc,fn});

prova('avvio','Il portale si apre sulla Home con i riquadri e senza errori',async({browser,base})=>{
  const {page,ctx,errori}=await apri(browser,base);
  const s=await stato(page);const tiles=await page.$$eval('.tile',t=>t.map(x=>x.querySelector('b').textContent.trim()));
  await page.screenshot({path:path.join(RIS,'home.png')});await ctx.close();
  const att=['Effettua un ordine','I miei ordini','Magazzino','Foto prodotti'];
  const manca=att.filter(a=>!tiles.some(t=>t.toLowerCase()===a.toLowerCase()));
  if(s.view!=='home')throw new Error('si apre su "'+s.view+'" invece che sulla Home');
  if(manca.length)throw new Error('mancano i riquadri: '+manca.join(', '));
  if(errori.length)throw new Error(errori.join(' | '));
});

for(const ritardo of [0,600])prova('navigazione'+(ritardo?'-rete-lenta':''),'Da ogni riquadro della Home si torna indietro (gesto e ‹ Home) a una Home pulita'+(ritardo?', con la rete lenta e tornando prima che la pagina abbia caricato':''),async({browser,base})=>{
  const {page,ctx,errori}=await apri(browser,base,{ritardo});const prob=[];
  const tiles=await page.$$eval('.tile',t=>t.map((x,i)=>({i,go:x.dataset.go||'',c:x.dataset.c||'',nome:x.querySelector('b').textContent.trim()})));
  for(const t of tiles){
    for(const modo of ['gesto','‹ Home']){
      const sel=t.go?`.tile[data-go="${t.go}"]`:`.tile[data-c="${t.c.replace(/"/g,'\\"')}"]`;
      await page.click(sel);await page.waitForTimeout(ritardo?150:400);
      const dentro=await stato(page);if(dentro.view==='home')prob.push(t.nome+': il tocco non apre la pagina');
      if(modo==='gesto')await page.goBack({waitUntil:'commit'}).catch(()=>{});
      else{const b=await page.$('#home:not([hidden])');if(b)await b.click();else prob.push(t.nome+': il pulsante ‹ Home non c\'è')}
      await page.waitForTimeout(ritardo?ritardo*2+300:400);
      const s=await stato(page);
      if(s.view!=='home'||!s.home)prob.push(`${t.nome} (${modo}): non torna alla Home (resta su "${s.view}")`);
      else if(/Carico|Documenti|Ordini|Foto|Prezzi|Magazzino|Catalogo/i.test(s.titolo)&&!/commerciale/i.test(s.titolo))prob.push(`${t.nome} (${modo}): la barra in alto resta "${s.titolo.trim()}"`);
      const sporca=await page.evaluate(()=>!!document.querySelector('#view .back, #view .fam-list, #view .doc-list'));
      if(sporca)prob.push(`${t.nome} (${modo}): sulla Home sono rimasti pezzi della pagina lasciata`);
    }
  }
  // dopo ‹ Home il gesto indietro non deve riportare nei menu gia' chiusi
  await page.click('.tile[data-go="ord"]');await page.waitForTimeout(400);await page.evaluate(()=>go('home'));await page.waitForTimeout(400);
  const lunghezza=await page.evaluate(()=>history.state&&history.state.d||0);if(lunghezza>0)prob.push('dopo ‹ Home la cronologia ha ancora '+lunghezza+' passi indietro');
  await ctx.close();
  if(errori.length)prob.push(...[...new Set(errori)]);
  if(prob.length)throw new Error(prob.join('\n'));
});

prova('finestre','Il gesto indietro chiude foto e documenti come il pulsante Chiudi, senza uscire dalla pagina',async({browser,base})=>{
  const {page,ctx,errori}=await apri(browser,base);const prob=[];
  await page.click('.tile[data-go="foto"]');await page.waitForTimeout(400);
  await page.evaluate(()=>apriFoto({img:'img/modulo-1.webp'},'Foto di prova'));await page.waitForTimeout(200);
  if((await stato(page)).finestre!==1)prob.push('la foto non si apre');
  await page.goBack({waitUntil:'commit'}).catch(()=>{});await page.waitForTimeout(300);
  let s=await stato(page);if(s.finestre)prob.push('foto: il gesto indietro non la chiude');if(s.view!=='foto')prob.push('foto: il gesto indietro esce da Foto prodotti (va su "'+s.view+'")');
  await page.evaluate(()=>apriFoto({img:'img/modulo-1.webp'},'Foto di prova'));await page.waitForTimeout(200);await page.click('#fv-x');await page.waitForTimeout(300);
  s=await stato(page);if(s.finestre)prob.push('foto: Chiudi non la chiude');if(s.view!=='foto')prob.push('foto: Chiudi cambia pagina');
  await page.goBack({waitUntil:'commit'}).catch(()=>{});await page.waitForTimeout(400);
  s=await stato(page);if(s.view!=='home')prob.push('dopo aver chiuso la foto, indietro non porta alla Home');
  // documento (listino)
  await page.evaluate(()=>apriDocVista(window.__DB.documenti[4]&&Object.assign({},window.__DB.documenti[4],{url:'/prove/finto/listino.pdf'})));await page.waitForTimeout(500);
  if((await stato(page)).finestre!==1)prob.push('il documento non si apre');
  await page.goBack({waitUntil:'commit'}).catch(()=>{});await page.waitForTimeout(300);
  s=await stato(page);if(s.finestre)prob.push('documento: il gesto indietro non lo chiude');if(s.view!=='home')prob.push('documento: il gesto indietro esce dalla pagina');
  await ctx.close();
  if(errori.length)prob.push(...new Set(errori));
  if(prob.length)throw new Error(prob.join('\n'));
});

prova('ordine','Ordine completo: Quando carichi obbligatorio, invio, mail con PDF e CSV Mexal, quantità nelle caselle giuste',async({browser,base})=>{
  const {page,ctx,errori,mail}=await apri(browser,base);const prob=[];
  const righe=[{p:2,q:3},{p:9,q:12},{p:118,q:5,u:'pz'},{p:119,q:1}];
  await page.click('.tile[data-go="fam"]');await page.waitForTimeout(300);
  await page.evaluate(r=>{r.forEach(x=>{st.q[x.p+':0']=x.q;if(x.u)st.u[x.p]=x.u});save();go('sum')},righe);await page.waitForTimeout(400);
  await page.click('#go');await page.waitForSelector('#si');
  if(!(await page.$eval('#si',b=>b.disabled)))prob.push('"Sì, invia" è attivo prima di aver scelto Quando carichi');
  await page.click('[data-qc=""]');
  if(await page.$eval('#si',b=>b.disabled))prob.push('dopo "Lascio vuoto" non si può inviare');
  await page.click('#si');
  await page.waitForFunction(()=>/inviato|NON inviato/i.test((document.querySelector('#view h3')||{}).textContent||''),null,{timeout:20000}).catch(()=>prob.push('dopo l\'invio non compare il riquadro dell\'ordine'));
  const h3=await page.$eval('#view h3',h=>h.textContent).catch(()=>'');
  if(!/Ordine N\. .* inviato/.test(h3))prob.push('esito dell\'invio: "'+h3+'"');
  const db=await page.evaluate(()=>window.__DB.ordini);
  if(db.length!==1)prob.push('nel database ci sono '+db.length+' ordini invece di 1');
  else{const o=db[0];if((o.righe||[]).length!==righe.length)prob.push('l\'ordine salvato ha '+(o.righe||[]).length+' righe invece di '+righe.length);
    const oggi=await page.evaluate(()=>oggi());if(o.data!==oggi)prob.push('data dell\'ordine '+o.data+' invece di oggi '+oggi)}
  await page.screenshot({path:path.join(RIS,'ordine-inviato.png')});
  const bozza=await page.evaluate(()=>Object.keys(st.q).length);if(bozza)prob.push('dopo l\'invio il foglio di carico non si è svuotato');
  await ctx.close();
  if(mail.length!==1)prob.push('mail all\'ufficio partita '+mail.length+' volte');
  else{const m=mail[0];
    if(!m.pdf)prob.push('la mail non ha il PDF del foglio di carico');
    if(!m.csv)prob.push('la mail non ha il CSV per Mexal');
    else{const csv=Buffer.from(m.csv,'base64').toString('latin1');['5117','1374','0537','4386'].forEach(c=>{if(!csv.includes(c))prob.push('nel CSV manca il codice '+c)})}
    if(m.pdf){const pdf=Buffer.from(m.pdf,'base64');fs.writeFileSync(path.join(RIS,'ordine.pdf'),pdf);
      const D=require('./dati-node.js');
      const doc=await pdfjs.getDocument({data:new Uint8Array(pdf),verbosity:0}).promise;
      for(const r of righe){const p=D.prodotti.find(x=>x.id===r.p),v=p.varianti[0];const pg=await doc.getPage(p.pagina+1);const t=(await pg.getTextContent()).items;
        const atteso=String(r.q)+(r.u==='pz'?' PZ':'');
        const trov=t.filter(i=>i.str.trim().toUpperCase()===atteso&&Math.abs(i.transform[5]-p.y)<1.2&&Math.abs(i.transform[4]+i.width/2-v.x)<v.larghezza/2);
        if(!trov.length)prob.push(`PDF: la quantità "${atteso}" di ${p.nome} non è nella sua casella (pagina ${p.pagina+1}, riga ${p.y})`)}
      if(!/MARIO/.test((await (await doc.getPage(1)).getTextContent()).items.map(i=>i.str).join('')))prob.push('PDF: manca il nome dell\'agente in stampa');
    }}
  if(errori.length)prob.push(...new Set(errori));
  if(prob.length)throw new Error(prob.join('\n'));
});

prova('foglio-posizioni','Ogni prodotto del catalogo di prova ha la casella Q.tà sulla riga del suo nome nel foglio di carico',async()=>{
  const D=require('./dati-node.js');const prob=[];
  const doc=await pdfjs.getDocument({data:new Uint8Array(fs.readFileSync(path.join(RADICE,'modulo-presa-ordini.pdf'))),verbosity:0}).promise;
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'');
  const testi={};for(let i=1;i<=doc.numPages;i++)testi[i-1]=(await (await doc.getPage(i)).getTextContent()).items.filter(x=>x.str.trim());
  for(const p of D.prodotti){if(p.y==null)continue;const v=p.varianti[0];
    const riga=testi[p.pagina].filter(i=>Math.abs(i.transform[5]-p.y)<1.5&&i.transform[4]>v.x&&i.transform[4]<v.x+v.larghezza+120);
    const nomeRiga=riga.map(i=>i.str).join(' ');
    if(!riga.length)prob.push(`${p.nome}: nel foglio non c'è nessuna riga all'altezza ${p.y} di pagina ${p.pagina+1}`);
    else if(!norm(nomeRiga).includes(norm(p.nome).slice(0,10)))prob.push(`${p.nome}: alla sua altezza nel foglio c'è "${nomeRiga.trim()}"`)}
  if(prob.length)throw new Error(prob.join('\n'));
});

prova('foglio-immagini','Le immagini del Modulo a schermo (img/modulo-1 e 2) corrispondono alle pagine del foglio di carico PDF',async({browser,base})=>{
  const {page,ctx}=await apri(browser,base);
  const r=await page.evaluate(async()=>{const lib=await caricaPdfjs();const doc=await lib.getDocument('modulo-presa-ordini.pdf').promise;const out=[];
    // il Modulo a schermo e' il PDF ritagliato ai bordi: si confrontano le due immagini ritagliate sul contenuto e portate alla stessa misura
    const bbox=c=>{const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;
      for(let y=0;y<c.height;y++)for(let xx=0;xx<c.width;xx++){const i=(y*c.width+xx)*4;if(d[i]+d[i+1]+d[i+2]<600){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(y<y0)y0=y;if(y>y1)y1=y}}return [x0,y0,x1-x0+1,y1-y0+1]};
    const norm=(src,bb)=>{const c=document.createElement('canvas');c.width=600;c.height=840;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,840);x.drawImage(src,bb[0],bb[1],bb[2],bb[3],0,0,600,840);return x.getImageData(0,0,600,840).data};
    for(let n=1;n<=Math.min(2,doc.numPages);n++){const pg=await doc.getPage(n);const vp=pg.getViewport({scale:2});
      const a=document.createElement('canvas');a.width=vp.width;a.height=vp.height;const ax=a.getContext('2d');ax.fillStyle='#fff';ax.fillRect(0,0,a.width,a.height);await pg.render({canvasContext:ax,viewport:vp}).promise;
      const im=new Image();im.src='img/modulo-'+n+'.webp?'+Date.now();await im.decode();
      const b=document.createElement('canvas');b.width=im.naturalWidth/2;b.height=im.naturalHeight/2;const bx=b.getContext('2d');bx.fillStyle='#fff';bx.fillRect(0,0,b.width,b.height);bx.drawImage(im,0,0,b.width,b.height);
      const A=norm(a,bbox(a)),B=norm(b,bbox(b));
      // confronto per righe e per colonne: quanto e' "scura" ogni riga, cosi' le piccole differenze di nitidezza non contano
      const prof=(D,riga)=>{const v=[];const N=riga?840:600,M=riga?600:840;for(let k=0;k<N;k++){let s=0;for(let j=0;j<M;j++){const i=riga?(k*600+j)*4:(j*600+k)*4;s+=765-D[i]-D[i+1]-D[i+2]}v.push(s)}return v};
      const corr=(u,w)=>{const m=v=>v.reduce((s,x)=>s+x,0)/v.length,mu=m(u),mw=m(w);let num=0,du=0,dw=0;for(let k=0;k<u.length;k++){num+=(u[k]-mu)*(w[k]-mw);du+=(u[k]-mu)**2;dw+=(w[k]-mw)**2}return num/Math.sqrt(du*dw)};
      const sim=Math.min(corr(prof(A,1),prof(B,1)),corr(prof(A,0),prof(B,0)));
      out.push({n,somiglianza:sim})}return out});
  await ctx.close();
  const male=r.filter(x=>!(x.somiglianza>0.9));
  if(male.length)throw new Error(male.map(x=>`img/modulo-${x.n}.webp non corrisponde alla pagina ${x.n} del foglio PDF (somiglianza ${(x.somiglianza*100).toFixed(1)}%): va rigenerata dal PDF`).join('\n'));
});

prova('foglio-grafica','La grafica del foglio di carico è uguale al riferimento approvato (se cambia, si guarda l\'immagine delle differenze)',async({browser,base})=>{
  const {page,ctx}=await apri(browser,base);
  const pagine=await page.evaluate(async()=>{const lib=await caricaPdfjs();const doc=await lib.getDocument('modulo-presa-ordini.pdf').promise;const out=[];
    for(let n=1;n<=doc.numPages;n++){const pg=await doc.getPage(n);const vp=pg.getViewport({scale:1.6});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
      const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:x,viewport:vp}).promise;out.push(c.toDataURL('image/png').split(',')[1])}return out});
  await ctx.close();const prob=[];
  pagine.forEach((b64,i)=>{const f=path.join(RIF,`foglio-pagina-${i+1}.png`),ora=PNG.sync.read(Buffer.from(b64,'base64'));
    if(AGGIORNA||!fs.existsSync(f)){fs.writeFileSync(f,PNG.sync.write(ora));return}
    const rif=PNG.sync.read(fs.readFileSync(f));
    if(rif.width!==ora.width||rif.height!==ora.height){prob.push(`pagina ${i+1}: cambiata la dimensione del foglio`);return}
    const diff=new PNG({width:ora.width,height:ora.height});const n=pixelmatch(rif.data,ora.data,diff.data,ora.width,ora.height,{threshold:0.15});
    if(n>20){const fd=path.join(RIS,`differenze-foglio-pagina-${i+1}.png`);fs.writeFileSync(fd,PNG.sync.write(diff));fs.writeFileSync(path.join(RIS,`foglio-pagina-${i+1}-nuovo.png`),PNG.sync.write(ora));
      prob.push(`pagina ${i+1}: ${n} punti diversi dal riferimento, vedi ${path.relative(__dirname,fd)}`)}});
  if(prob.length)throw new Error(prob.join('\n')+'\nSe il foglio è cambiato apposta: controlla le differenze e poi rilancia con --aggiorna-riferimenti.');
});

// ---------- esecuzione ----------
(async()=>{
  if(!CHROME){console.error('Chrome non trovato: indica il percorso con CHROME=...');process.exit(2)}
  const srv=await server(),base='http://127.0.0.1:'+srv.address().port;
  const browser=await chromium.launch({executablePath:CHROME});
  const ver=(fs.readFileSync(path.join(RADICE,'versione.txt'),'utf8')||'').trim();
  console.log(`Prove del portale commerciale, versione ${ver}\n`);
  let ko=0;const t0=Date.now();
  for(const p of PROVE){if(SOLO.length&&!SOLO.includes(p.nome))continue;const t=Date.now();
    try{await p.fn({browser,base});console.log(`OK    ${p.nome}  (${((Date.now()-t)/1000).toFixed(1)}s)  ${p.desc}`)}
    catch(e){ko++;console.log(`ERRORE ${p.nome}  ${p.desc}\n       `+String(e.message||e).split('\n').join('\n       '))}}
  await browser.close();srv.close();
  console.log(`\n${ko?ko+' prove non superate':'Tutte le prove superate'} in ${((Date.now()-t0)/1000).toFixed(0)} secondi.`);
  process.exit(ko?1:0);
})();
