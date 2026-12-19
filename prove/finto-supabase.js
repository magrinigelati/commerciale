// Supabase finto per le prove: sostituisce la libreria vera nel browser.
// Tiene le tabelle in memoria (window.__DB, preparato da dati.js) e registra ogni scrittura in window.__SCRITTURE.
// Niente rete: il portale vero non viene mai toccato.
(function(){
  const DB=window.__DB||(window.__DB={});
  const LOG=window.__SCRITTURE=[];
  const UID=(DB.__utente&&DB.__utente.id)||'u-prova';
  let prossimoId=1000;
  const clona=x=>x==null?x:JSON.parse(JSON.stringify(x));
  const ora=()=>new Date().toISOString();

  class Q{
    constructor(t){this.t=t;this.f=[];this.op='select';this.ord=[];this.lim=null;this.uno=null;this.val=null;this.ret=false}
    select(){if(this.op!=='select')this.ret=true;return this}
    insert(v){this.op='insert';this.val=v;return this}
    update(v){this.op='update';this.val=v;return this}
    upsert(v){this.op='upsert';this.val=v;return this}
    delete(){this.op='delete';return this}
    eq(c,v){this.f.push(r=>r[c]==v);return this}
    neq(c,v){this.f.push(r=>r[c]!=v);return this}
    gt(c,v){this.f.push(r=>r[c]>v);return this}
    gte(c,v){this.f.push(r=>r[c]>=v);return this}
    lt(c,v){this.f.push(r=>r[c]<v);return this}
    lte(c,v){this.f.push(r=>r[c]<=v);return this}
    in(c,a){this.f.push(r=>a.includes(r[c]));return this}
    is(c,v){this.f.push(r=>(r[c]??null)===v);return this}
    not(c,o,v){if(o==='is')this.f.push(r=>(r[c]??null)!==v);return this}
    match(o){Object.keys(o).forEach(k=>this.eq(k,o[k]));return this}
    ilike(c,v){const re=new RegExp('^'+String(v).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*')+'$','i');this.f.push(r=>re.test(r[c]||''));return this}
    or(){return this}
    filter(){return this}
    contains(){return this}
    order(c,o){this.ord.push([c,!(o&&o.ascending===false)]);return this}
    limit(n){this.lim=n;return this}
    range(a,b){this.rng=[a,b];return this}
    single(){this.uno='single';return this}
    maybeSingle(){this.uno='maybe';return this}
    righe(){return (DB[this.t]||(DB[this.t]=[])).filter(r=>this.f.every(f=>f(r)))}
    esegui(){
      const tab=DB[this.t]||(DB[this.t]=[]);let out;
      if(this.op==='select'){
        out=this.righe();
        for(const [c,asc] of [...this.ord].reverse())out=[...out].sort((a,b)=>(a[c]>b[c]?1:a[c]<b[c]?-1:0)*(asc?1:-1));
        if(this.rng)out=out.slice(this.rng[0],this.rng[1]+1);
        if(this.lim!=null)out=out.slice(0,this.lim);
      }else if(this.op==='insert'||this.op==='upsert'){
        const v=(Array.isArray(this.val)?this.val:[this.val]).map(x=>{
          const r=Object.assign({},x);
          if(this.t==='ordini'){r.id=r.id||prossimoId++;r.utente_id=r.utente_id||UID;r.creato_il=r.creato_il||ora();r.inviato_il=r.inviato_il||ora();
            r.numero=r.numero||1+tab.filter(o=>o.utente_id===r.utente_id).reduce((m,o)=>Math.max(m,o.numero||0),0)}
          else if(r.id==null&&this.t!=='impostazioni')r.id=prossimoId++;
          if(this.t==='accessi'){r.utente_id=r.utente_id||UID;r.il=ora()}
          return r});
        v.forEach(r=>{const i=this.op==='upsert'?tab.findIndex(x=>(x.id!=null&&x.id===r.id)||(x.chiave!=null&&x.chiave===r.chiave&&this.t==='impostazioni')):-1;if(i>=0)Object.assign(tab[i],r);else tab.push(r)});
        LOG.push({op:this.op,t:this.t,v:clona(v)});out=v;
      }else if(this.op==='update'){
        out=this.righe();out.forEach(r=>Object.assign(r,this.val));LOG.push({op:'update',t:this.t,v:clona(this.val),n:out.length});
      }else if(this.op==='delete'){
        const via=this.righe();DB[this.t]=tab.filter(r=>!via.includes(r));LOG.push({op:'delete',t:this.t,n:via.length});out=via;
      }
      out=clona(out);
      if(this.uno){if(!out.length)return this.uno==='maybe'?{data:null,error:null}:{data:null,error:{message:'nessuna riga',code:'PGRST116'}};return {data:out[0],error:null}}
      return {data:out,error:null,count:out.length};
    }
    then(ok,ko){return new Promise(r=>setTimeout(r,(window.__RITARDO||0))).then(()=>this.esegui()).then(ok,ko)}
  }

  const sessione={access_token:'finto',refresh_token:'finto',expires_at:Math.floor(Date.now()/1000)+86400,user:{id:UID,user_metadata:{avviso_visto:'tutti'}}};
  let collegato=true;
  const RPC=window.__RPC||{};
  window.supabase={createClient:()=>({
    from:t=>new Q(t),
    rpc:async(n,a)=>{LOG.push({op:'rpc',t:n,v:clona(a)});return RPC[n]?RPC[n](a):{data:null,error:null}},
    auth:{
      getSession:async()=>({data:{session:collegato?sessione:null}}),
      refreshSession:async()=>({data:{session:collegato?sessione:null}}),
      getUser:async()=>({data:{user:collegato?sessione.user:null}}),
      signInWithPassword:async()=>{collegato=true;return {data:{session:sessione},error:null}},
      signOut:async()=>{collegato=false;return {error:null}},
      updateUser:async()=>({data:{user:sessione.user},error:null}),
      onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
    storage:{from:b=>({
      list:async()=>({data:[],error:null}),
      upload:async(p)=>{LOG.push({op:'upload',t:b,v:p});return {data:{path:p},error:null}},
      remove:async(p)=>{LOG.push({op:'remove',t:b,v:p});return {data:[],error:null}},
      download:async()=>({data:new Blob(['finto']),error:null}),
      getPublicUrl:p=>({data:{publicUrl:'/prove/finto/'+b+'/'+p}}),
      createSignedUrl:async p=>({data:{signedUrl:'/prove/finto/'+b+'/'+p},error:null}),
      createSignedUrls:async ps=>({data:ps.map(p=>({path:p,signedUrl:'/prove/finto/'+b+'/'+p})),error:null})})},
    functions:{invoke:async(n,o)=>{LOG.push({op:'funzione',t:n});return {data:{},error:null}}},
    channel:()=>({on(){return this},subscribe(){return this}}),
    removeChannel(){}
  })};
})();
