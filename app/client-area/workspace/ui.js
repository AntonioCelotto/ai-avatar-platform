'use client';
import {useEffect,useState} from 'react';
import {menuPhotoMaxBytes,menuPhotoTypes} from '../../lib/menu-photo';
const portalLabel='Usa come fonte per Esmeralda nel gestionale ETHRASOL';
const blankMenu=()=>({category:'',name:'',description:'',price:'',allergens:'',imageUrl:'',available:true});
const menuFields=[
 ['category','Categoria',140],['name','Nome del piatto',140],['price','Prezzo in euro',140],
 ['description','Descrizione',500],['allergens','Allergeni dichiarati',250]
];
export default function Workspace({slug,admin}){
 const [data,setData]=useState(null),[draft,setDraft]=useState([]),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[reply,setReply]=useState(''),[menu,setMenu]=useState([blankMenu()]),[menuId,setMenuId]=useState(''),[menuPending,setMenuPending]=useState(false);
 const [photoRow,setPhotoRow]=useState(null);
 async function load(){const r=await fetch(`/api/client-knowledge?client=${encodeURIComponent(slug)}`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error);setData(d);setDraft(d.draft);setDirty(false);setMenuPending(false);return d;}
 useEffect(()=>{let cancel=false;setData(null);setError('');setMenu([blankMenu()]);setMenuId('');setMenuPending(false);fetch(`/api/client-knowledge?client=${encodeURIComponent(slug)}`,{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);if(!cancel){
  setData(d);setDraft(d.draft);setDirty(false);
  const savedMenus=d.draft.filter(source=>source.metadata?.menu?.length);
  if(savedMenus.length===1){setMenu(savedMenus[0].metadata.menu);setMenuId(savedMenus[0].id);}
 }}).catch(e=>{if(!cancel)setError(e.message);});return()=>{cancel=true;};},[slug]);
 useEffect(()=>{const warn=e=>{if(dirty||menuPending){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty,menuPending]);
 async function api(action,fields={}){const r=await fetch('/api/client-knowledge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,slug,...fields})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Operazione non riuscita.');return d;}
 async function run(task){setBusy(true);setError('');setMessage('');try{await task();}catch(e){setError(e.message||'Operazione non riuscita.');}finally{setBusy(false);}}
 function change(next){setDraft(next);setDirty(true);setReply('');setMessage('Modifiche locali: salva la bozza prima di uscire.');}
 function add(source){if(draft.length>=50)throw new Error('Massimo 50 fonti.');change([...draft,source]);}
 function setPortalSource(id,enabled){
  change(draft.map(source=>{
   if(source.id!==id)return source;
   const metadata={...source.metadata};
   if(enabled)metadata.ethrasol_access='portal';else delete metadata.ethrasol_access;
   return {...source,metadata};
  }));
 }
 function save(){run(async()=>{const d=await api('save',{draft,revision:data.revision,fingerprint:data.fingerprint});setData({...data,revision:d.revision,fingerprint:d.fingerprint});setDirty(false);setMessage(data.portalKnowledge?'Bozza salvata. Pubblica aggiornamenti per applicare le modifiche a Esmeralda.':'Bozza salvata. L’avatar pubblico usa ancora i contenuti pubblicati.');});}
 function publish(){if(!window.confirm(data.portalKnowledge?'Pubblicare la bozza? Le fonti contrassegnate saranno consultabili da Esmeralda per gli utenti del gestionale ETHRASOL.':'Pubblicare la bozza? Le risposte dell’avatar pubblico useranno questi contenuti.'))return;run(async()=>{await api('publish',{revision:data.revision,confirm:true});await load();setMessage('Aggiornamento pubblicato. Le nuove conversazioni useranno la conoscenza aggiornata.');setReply('');});}
 function restore(id){if(dirty&&!window.confirm('Sostituire le modifiche non salvate con la versione selezionata?'))return;run(async()=>{const d=await api('restore',{releaseId:id});change(d.draft);setMessage('Versione caricata nella bozza. Salvala, provala e pubblicala quando è pronta.');});}
 function website(event){event.preventDefault();const f=event.currentTarget;run(async()=>{const d=await api('website',{url:f.elements.url.value});add(d.source);f.reset();});}
 function pdf(event){event.preventDefault();const f=event.currentTarget,file=f.elements.pdf.files[0],forPortal=data?.portalKnowledge&&f.elements.portal?.checked;if(!file)return;run(async()=>{const upload=await api('prepare_pdf',{fileName:file.name,fileSize:file.size});const sent=await fetch(upload.signedUrl,{method:'PUT',headers:{'Content-Type':'application/pdf','x-upsert':'false'},body:file});if(!sent.ok)throw new Error('Caricamento non riuscito. Riprova.');const d=await api('process_pdf',{storagePath:upload.storagePath,fileName:file.name});add(forPortal?{...d.source,metadata:{...d.source.metadata,ethrasol_access:'portal'}}:d.source);f.reset();});}
 function saveMenu(event){event.preventDefault();run(async()=>{const d=await api('menu',{id:menuId||undefined,menu});if(menuId&&draft.some(s=>s.id===menuId))change(draft.map(s=>s.id===menuId?d.source:s));else{add(d.source);setMenuId(d.source.id);}setMenuPending(false);setMessage('Menu aggiunto alla bozza. Salva e pubblica per aggiornare l’avatar.');});}
 function updateMenuRow(index,key,value){
  setMenuPending(true);
  setMenu(current=>current.map((row,i)=>i===index?{...row,[key]:value}:row));
 }
 async function uploadMenuPhoto(event,index){
  const file=event.target.files?.[0];
  event.target.value='';
  if(!file||busy)return;
  setPhotoRow(index);
  try{
   await run(async()=>{
    if(file.size>menuPhotoMaxBytes||!menuPhotoTypes.split(',').includes(file.type))throw new Error('Scegli una foto PNG, JPG o WebP fino a 3 MB.');
    const form=new FormData();
    form.append('slug',slug);
    form.append('photo',file);
    const response=await fetch('/api/client-knowledge',{method:'POST',body:form});
    const result=await response.json();
    if(!response.ok||!result.url)throw new Error(result.error||'Caricamento della foto non riuscito.');
    updateMenuRow(index,'imageUrl',result.url);
   });
  }finally{setPhotoRow(null);}
 }
 const editable=data?.editable&&!data?.conflict;
 const menuEnabled=data?.client?.modules?.restaurantMenu===true;
 return <main className="a1-customer"><header className="a1-customer-top"><a className="a1-customer-logo" href={admin?'/platform':'/client-area'}>AvatarOne</a><a href={admin?'/platform/client-access':'/client-area'}>← {admin?'Accessi clienti':'I miei avatar'}</a></header><p className="a1-customer-kicker">CONOSCENZA / BOZZA / PUBBLICAZIONE</p><h1>{data?.client?.spoken_avatar_name||data?.client?.avatar_name||'La conoscenza del tuo avatar'}</h1><p>{data?.portalKnowledge?'Prepara i contenuti, salva la bozza e pubblica le fonti che Esmeralda può usare nel gestionale.':'Prepara i contenuti, salva la bozza e prova le risposte. La pubblicazione aggiorna l’avatar pubblico.'}</p>{error?<p className="a1-customer-error" role="alert">{error}</p>:null}{message?<p className="a1-customer-success" role="status">{message}</p>:null}{!data?<p>{error?'Non è stato possibile aprire questo spazio. Verifica l’avatar assegnato.':'Caricamento dei contenuti…'}</p>:<>
 <div className="a1-workspace-toolbar"><div><strong>{menuPending?'Menu da aggiungere alla bozza':dirty?'Modifiche da salvare':data.revision===0?'Prepara la tua prima bozza':'Bozza salvata / pronta da modificare'}</strong><small>{data.editable?'Le modifiche diventano pubbliche solo con “Pubblica aggiornamenti”.':'Accesso in sola consultazione.'}</small></div><button disabled={busy||!editable||menuPending||(!dirty&&data.revision>0)} onClick={save}>Salva bozza</button><button className="a1-customer-primary" disabled={busy||!editable||dirty||menuPending||!draft.length||data.revision===0} onClick={publish}>Pubblica aggiornamenti</button><a href={data.client.slug==='new-digital-app'?'/mia':`/avatar/${data.client.slug}`} target="_blank" rel="noreferrer">Avatar pubblico ↗</a></div>
 {data.conflict?<div className="a1-customer-error">La conoscenza è stata modificata fuori da questa bozza. Per proteggere i contenuti, la pubblicazione è bloccata. Puoi scartare la bozza e ripartire dai contenuti pubblicati. <button disabled={busy||!data.editable} onClick={()=>{if(window.confirm("Scartare la bozza e ripartire dalla versione pubblicata?"))run(async()=>{await api("reset",{revision:data.revision});await load();setMessage("Bozza riallineata ai contenuti pubblicati.");});}}>Ricarica contenuti pubblicati</button></div>:null}
 <section className="a1-customer-panel"><div className="a1-panel-heading"><h2>Contenuti della bozza <small>({draft.length}/50)</small></h2><button disabled={!editable||busy} onClick={()=>add({id:crypto.randomUUID(),type:'text',title:'Nuove informazioni',content:'',url:'',metadata:{}})}>＋ Aggiungi testo o FAQ</button></div><p className="a1-customer-muted">Puoi modificare orari, servizi e informazioni utili. Per eliminare una fonte dalle risposte, rimuovila dalla bozza e pubblica.</p>{draft.map((s,index)=><details className="a1-source" key={s.id} open={draft.length===1||!s.content}><summary>{s.title||'Fonte senza titolo'} <small>{s.type==='website'?'Sito':s.metadata?.menu?'Menu':s.type==='pdf'?'PDF':'Testo'} · {s.content.length.toLocaleString('it-IT')} caratteri{data.portalKnowledge&&s.metadata?.ethrasol_access==='portal'?' · Fonte per Esmeralda':''}</small></summary><label>Titolo<input maxLength={180} value={s.title} disabled={!editable||busy} onChange={e=>change(draft.map((v,i)=>i===index?{...v,title:e.target.value}:v))}/></label>{s.url?<p className="a1-customer-muted">Fonte: {s.url}</p>:null}{s.metadata?.menu?<><p>{s.metadata.menu.length} voci nel menu.</p><button disabled={!editable||busy||!menuEnabled} onClick={()=>{setMenu(s.metadata.menu);setMenuId(s.id);setMenuPending(false);document.getElementById('menu-editor')?.scrollIntoView({behavior:'smooth'});}}>Modifica nel gestore menu</button></>:<label>Testo letto dall’AI<textarea rows={6} maxLength={45000} value={s.content} disabled={!editable||busy} onChange={e=>change(draft.map((v,i)=>i===index?{...v,content:e.target.value}:v))}/></label>}{data.portalKnowledge&&(s.type==='pdf'||s.metadata?.ethrasol_access==='portal'||data.published.some(item=>item.id===s.id&&item.metadata?.ethrasol_access==='portal'))?<label className="a1-check"><input type="checkbox" checked={s.metadata?.ethrasol_access==='portal'} disabled={!editable||busy} onChange={event=>setPortalSource(s.id,event.target.checked)}/>{portalLabel}</label>:null}<button className="a1-danger" disabled={!editable||busy} onClick={()=>{if(window.confirm(`Rimuovere “${s.title}” dalla bozza?`))change(draft.filter((_,i)=>i!==index));}}>Rimuovi dalla bozza</button></details>)}{!draft.length?<p>Nessuna fonte. Inizia con un testo, un sito o un PDF.</p>:null}</section>
 <section className="a1-customer-grid"><article className="a1-customer-panel"><h2>Aggiungi un sito</h2><form onSubmit={website}><label>Indirizzo del sito<input name="url" type="url" placeholder="https://www.azienda.it" required disabled={!editable||busy}/></label><button disabled={!editable||busy}>{busy?'Elaborazione…':'Importa nella bozza'}</button></form><p className="a1-customer-muted">Importiamo il testo leggibile di alcune pagine. Per aggiornarlo, reimporta il sito e rimuovi la vecchia fonte prima di pubblicare.</p></article><article className="a1-customer-panel"><h2>Aggiungi un PDF</h2><form onSubmit={pdf}><label>PDF con testo, fino a 10 MB<input name="pdf" type="file" accept="application/pdf,.pdf" required disabled={!editable||busy}/></label>{data.portalKnowledge?<><label className="a1-check"><input name="portal" type="checkbox" disabled={!editable||busy}/>{portalLabel}</label><p className="a1-customer-muted">Seleziona solo materiale per gli utenti ETHRASOL. Allega i documenti di un cliente nella sua pratica.</p></>:null}<button disabled={!editable||busy}>{busy?'Elaborazione…':'Leggi e aggiungi alla bozza'}</button></form><p className="a1-customer-muted">Scansioni e fotografie richiedono una trascrizione. Se l’importazione fallisce, la conoscenza pubblicata resta invariata.</p></article></section>
 {menuEnabled ? <section className="a1-customer-panel" id="menu-editor">
  <h2>Menu del ristorante</h2>
  <p className="a1-customer-muted">Ogni categoria diventa una sezione del totem. Aggiungi i piatti alla bozza, salvala e pubblica il menu.</p>
  <form onSubmit={saveMenu}>
   {menu.map((row,index)=><fieldset className="a1-menu-row" key={index} disabled={!editable||busy}>
    <legend>Piatto {index+1}</legend>
    <div className="a1-customer-form">
     {menuFields.map(([key,label,maxLength])=><label key={key}>{label}
      <input value={row[key]||''} maxLength={maxLength} required={key==='name'} inputMode={key==='price'?'decimal':undefined} onChange={event=>updateMenuRow(index,key,event.target.value)} />
     </label>)}
     <div className="a1-menu-photo">
      <label>{row.imageUrl?'Sostituisci foto del piatto':'Carica foto del piatto'}
       <input type="file" accept={menuPhotoTypes} onChange={event=>uploadMenuPhoto(event,index)} />
       <small>{photoRow===index?'Caricamento in corso…':'PNG, JPG o WebP · massimo 3 MB'}</small>
      </label>
      {row.imageUrl?<div className="a1-menu-photo-preview">
       <img alt={row.name?'Foto di '+row.name:'Foto del piatto'} src={row.imageUrl} width="96" height="72" loading="lazy" />
       <button type="button" onClick={()=>updateMenuRow(index,'imageUrl','')}>Rimuovi foto</button>
      </div>:null}
     </div>
     <label className="a1-check"><input type="checkbox" checked={row.available} onChange={event=>updateMenuRow(index,'available',event.target.checked)} />Disponibile</label>
    </div>
    <button type="button" className="a1-danger" disabled={menu.length===1} onClick={()=>{setMenuPending(true);setMenu(menu.filter((_,i)=>i!==index));}}>Rimuovi piatto</button>
   </fieldset>)}
   <div className="a1-customer-actions">
    <button type="button" disabled={!editable||busy||menu.length>=200} onClick={()=>{setMenuPending(true);setMenu([...menu,blankMenu()]);}}>＋ Aggiungi piatto</button>
    <button disabled={!editable||busy}>Aggiungi / aggiorna menu nella bozza</button>
   </div>
  </form>
 </section> : null}
 <section className="a1-customer-grid"><article className="a1-customer-panel"><h2>Prova la bozza</h2><p className="a1-customer-muted">Prova testuale sui contenuti salvati. Voce e integrazioni si verificano nell’avatar pubblico.</p><form onSubmit={e=>{e.preventDefault();const question=e.currentTarget.elements.question.value;run(async()=>{const d=await api('preview',{question});setReply(d.reply);});}}><label>Fai una domanda<input name="question" maxLength={1500} placeholder="Quanto costa la carbonara?" required disabled={busy||!editable}/></label><button disabled={busy||dirty||menuPending||!editable||!draft.length||data.revision===0}>Prova i contenuti salvati</button>{dirty?<small>Salva prima le modifiche alla bozza.</small>:null}</form>{reply?<p className="a1-preview-answer" role="status">{reply}</p>:null}</article><article className="a1-customer-panel"><h2>Versioni pubblicate</h2><p className="a1-customer-muted">Un ripristino prepara una nuova bozza: non cambia subito le risposte pubbliche.</p>{data.releases.length?data.releases.map(r=><div className="a1-release" key={r.id}><span>{r.label}<small>{new Date(r.created_at).toLocaleString('it-IT',{timeZone:'Europe/Rome'})}</small></span><button disabled={busy||!editable} onClick={()=>restore(r.id)}>Carica in bozza</button></div>):<p>Lo storico inizierà con la prima pubblicazione.</p>}</article></section>
 </>}</main>;
}

