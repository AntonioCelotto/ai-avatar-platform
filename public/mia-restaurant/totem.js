const $=id=>document.getElementById(id);const profile=window.restaurantProfile;
const dishes=profile.items.map(item=>({...item,price:item.cents/100}));
const categories=[...new Set(dishes.map(item=>item.category))];
const categoryName=name=>name;
let category="Tutti",cart={},restaurant=profile.company,avatar=profile.name,lastSpeech="",recentDish;
const euro=n=>new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR"}).format(n);
function say(text){$("response").textContent=text;lastSpeech=text}
function toast(t){$("toast").textContent=t;$("toast").style.display="block";setTimeout(()=>$("toast").style.display="none",2700)}
function menu(open=true){$("shell").classList.toggle("ordering",open);$("menuButton").textContent=open?"← Torna a Mia":"🍽 Sfoglia il menu";render()}
const escapeHtml = text => String(text).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const normalizeMenu = text => text.toLocaleLowerCase("it-IT").normalize("NFD").replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g," ").trim();
const matches = dishes.map(dish=>[normalizeMenu(dish.name),dish]);
for(const [alias,name] of [["espresso","caffè"],["cappuccini","cappuccino"],["cornetti","cornetto"]]){
  const dish=dishes.find(item=>normalizeMenu(item.name)===normalizeMenu(name));
  if(dish)matches.push([alias,dish]);
}
matches.sort((a,b)=>b[0].length-a[0].length);

function render(){
  const tabs=["Tutti",...categories];
  $("filters").innerHTML=tabs.map(x=>'<button data-cat="'+escapeHtml(x)+'" class="'+(x===category?"selected":"")+'" aria-pressed="'+(x===category)+'">'+escapeHtml(categoryName(x))+'</button>').join("");
  const items=dishes.filter(x=>category==="Tutti"||x.category===category);
  const groups=new Map();
  for(const dish of items){
    const name=dish.category;
    if(!groups.has(name)) groups.set(name,[]);
    groups.get(name).push(dish);
  }
  $("cards").innerHTML=dishes.length ? Array.from(groups,([title,products])=>{
    const heading=category==="Tutti" ? '<h3 class="green-menu-heading">'+escapeHtml(title)+'</h3>' : '';
    return heading+products.map(x=>{
      const photo=x.photo ? '<div class="photo"><img loading="lazy" decoding="async" src="'+escapeHtml(x.photo)+'" alt="">'+(x.example?'<span class="green-photo-tag">Foto illustrativa</span>':'')+'</div>' : '';
      const add='<button data-add="'+x.id+'" aria-label="Aggiungi '+escapeHtml(x.name)+'">+ Aggiungi</button>';
      const allergens='<button class="green-allergens" data-allergens="'+x.id+'" aria-label="Allergeni per '+escapeHtml(x.name)+'">Allergeni</button>';
      return '<article class="dish">'+photo+'<div class="details"><h3>'+escapeHtml(x.name)+'</h3><div class="bottom"><strong>'+euro(x.price)+'</strong>'+add+'</div>'+allergens+'</div></article>';
    }).join("");
  }).join("") : "<p>Il locale sta preparando il menu.</p>";
  const selected=dishes.filter(x=>cart[x.id]);
  $("cartItems").innerHTML=selected.length?selected.map(x=>'<div class="cart-line"><span>'+escapeHtml(x.name)+' × '+cart[x.id]+'</span><span>'+euro(x.cents*cart[x.id]/100)+' <button data-remove="'+x.id+'" aria-label="Rimuovi una unità di '+escapeHtml(x.name)+'">−</button></span></div>').join(""):"Nessun prodotto selezionato.";
  $("total").textContent=euro(cartTotal());
  $("orderCount").textContent=cartCount()+" "+(cartCount()===1?"articolo":"articoli");
  $("barTotal").textContent=euro(cartTotal());
  $("startOrder").textContent=cartCount()?"Rivedi →":"Inizia →";
  $("checkout").disabled=!cartCount();
  if($("paymentDialog").open&&!$("paymentChoice").hidden)renderPaymentSummary();
}
function adjustCart(dish, delta) {
  const before=cart[dish.id]||0;
  const after=Math.max(0,Math.min(99,before+delta));
  if(after) cart[dish.id]=after;
  else delete cart[dish.id];
  render();
  return Math.abs(after-before);
}
$("filters").onclick=event=>{
  const button=event.target.closest("[data-cat]");
  if(button){
    category=button.dataset.cat;
    render();
  }
};
$("cards").onclick=event=>{
  const allergens=event.target.closest("[data-allergens]");
  const add=event.target.closest("[data-add]");
  const dish=dishes.find(item=>item.id===Number((allergens||add)?.dataset.allergens??add?.dataset.add));
  if(!dish)return;
  recentDish=dish;
  if(allergens){
    $("allergenText").textContent=restaurantAllergenAnswer(dish);
    $("allergenDialog").showModal();
    return;
  }
  if(adjustCart(dish,1)){
    say("Ho aggiunto "+dish.name+" al tuo ordine. Totale "+euro(cartTotal())+".");
    toast(dish.name+" aggiunto");
  }else toast("Quantità massima raggiunta");
};
$("cartItems").onclick=event=>{
  const button=event.target.closest("[data-remove]");
  const dish=dishes.find(item=>item.id===Number(button?.dataset.remove));
  if(dish)adjustCart(dish,-1);
};
$("menuButton").onclick=()=>menu(!$("shell").classList.contains("ordering"));
function cartTotal(){return dishes.reduce((sum,dish)=>sum+(cart[dish.id]||0)*dish.cents,0)/100}
function cartCount(){return Object.values(cart).reduce((a,b)=>a+b,0)}

function matchingDish(text) {
  const query=" "+normalizeMenu(text)+" ";
  const candidates=matches.filter(([name])=>query.includes(" "+name+" "));
  if(!candidates.length)return undefined;
  const longest=candidates[0][0].length;
  const strongest=candidates.filter(([name])=>name.length===longest);
  return strongest.find(([,item])=>item.category===category)||strongest[0];
}

function quantityFromSpeech(text, itemName) {
  const value=normalizeMenu(text).split(itemName)[0];
  const digit=value.match(/\b([1-9]\d?)\b/);
  if(digit)return Number(digit[1]);
  const words={un:1,uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10};
  const match=value.split(" ").find(word=>Object.hasOwn(words,word));
  return match?words[match]:1;
}

const paymentMethods={
  cassa:{label:"Paga alla cassa",instructions:"Il riepilogo è pronto da mostrare al personale. In questa demo l’ordine resta sul totem."},
  carta:{label:"Paga con carta",instructions:"Qui il cliente userebbe il POS. In questa demo non viene richiesto alcun dato della carta."},
  satispay:{label:"Paga con Satispay",instructions:"Qui il cliente autorizzerebbe il pagamento nell’app Satispay. Questa è una simulazione."},
};
let paymentMethod="";

function renderPaymentSummary(){
  const summary=$("paymentSummary");
  summary.replaceChildren();
  for(const dish of dishes.filter(item=>cart[item.id])){
    const line=document.createElement("div");
    const name=document.createElement("span");
    const price=document.createElement("strong");
    name.textContent=cart[dish.id]+" × "+dish.name;
    price.textContent=euro(dish.cents*cart[dish.id]/100);
    line.append(name,price);
    summary.append(line);
  }
  $("paymentTotal").textContent=euro(cartTotal());
  $("paymentConfirm").disabled=!paymentMethod||!cartCount();
}
function selectPayment(method){
  paymentMethod=Object.hasOwn(paymentMethods,method)?method:"";
  for(const button of $("paymentOptions").querySelectorAll("[data-method]")){
    button.setAttribute("aria-pressed",String(button.dataset.method===paymentMethod));
  }
  $("paymentStatus").textContent=paymentMethod?paymentMethods[paymentMethod].instructions:"";
  $("paymentConfirm").disabled=!paymentMethod||!cartCount();
}
function openPayment(method){
  if(!cartCount()){
    say("Il carrello è vuoto. Scegli un prodotto prima di procedere al pagamento.");
    return;
  }
  const dialog=$("paymentDialog");
  $("paymentTitle").textContent="Come vuoi pagare?";
  $("paymentReceipt").hidden=true;
  $("paymentChoice").hidden=false;
  selectPayment(method);
  renderPaymentSummary();
  if(!dialog.open)dialog.showModal();
  say(method ? "Hai scelto "+paymentMethods[method].label+". Controlla il totale e conferma sullo schermo per completare la prova." :
    "Il totale è "+euro(cartTotal())+". Scegli se pagare alla cassa, con carta o con Satispay. I pagamenti sono dimostrativi.");
}
$("checkout").onclick=()=>openPayment();
$("paymentOptions").onclick=event=>{
  const button=event.target.closest("[data-method]");
  if(button)selectPayment(button.dataset.method);
};
$("paymentClose").onclick=$("paymentDone").onclick=()=>$("paymentDialog").close();
$("paymentConfirm").onclick=()=>{
  if(!paymentMethod||!cartCount())return;
  const method=paymentMethods[paymentMethod];
  const total=euro(cartTotal());
  const summary=dishes.filter(dish=>cart[dish.id]).map(dish=>cart[dish.id]+" × "+dish.name).join(", ");
  $("paymentTitle").textContent="Ordine di prova";
  $("paymentResult").textContent=method.label+" · "+total+". "+summary+". Nessun pagamento eseguito.";
  $("paymentChoice").hidden=true;
  $("paymentReceipt").hidden=false;
  cart={};
  render();
  $("paymentDone").focus();
};

function restaurantAllergenAnswer(dish){
  if (!dish) return "Dimmi il nome esatto del prodotto per cui vuoi informazioni sugli allergeni.";
  if (!dish.allergens) return dish.name+": non ho una scheda allergeni confermata. Chiedi al personale di consultare il registro del locale, anche per le possibili tracce.";
  return dish.name+": nel menu il locale dichiara "+dish.allergens+". Per ulteriori informazioni o possibili tracce, chiedi al personale.";
}
function handleQuestion(raw){
  const text=raw.trim();
  const normalized=normalizeMenu(text);
  if(!normalized)return false;

  const found=matchingDish(normalized);
  const dish=found?.[1];
  const asksIngredients=/allerg|intoller|celiac|ingredient|contiene|contengono|tracce|contaminazion/.test(normalized);
  const asksDiet=/\b(senza|ce|c e|ci sono|ha|hanno|avete)\b.*\b(glutine|lattosio|latte|uova|nocciole|noci|pistacchi|mandorle|arachidi|soia|frutta a guscio|pesce|crostacei|molluschi|senape|sesamo|sedano|lupini|solfiti|anidride solforosa|vegano|vegana|vegetariano|vegetariana)\b/.test(normalized);
  if(asksIngredients||asksDiet){
    if(dish)recentDish=dish;
    say(restaurantAllergenAnswer(dish||recentDish));
    return true;
  }
  if(dish&&/\b(quanto costa|quanto costano|prezzo|costa|costano)\b/.test(normalized)){
    recentDish=dish;
    say(dish.name+": "+euro(dish.price)+".");
    return true;
  }
  const removing=/\b(togli|rimuovi|elimina|cancella|leva)\b/.test(normalized);
  const adding=/\b(aggiungi|metti|vorrei|prendo|prendere|ordina|ordinami|portami|dammi|desidero|voglio)\b/.test(normalized);
  if(dish&&(removing||adding)){
    recentDish=dish;
    const qty=quantityFromSpeech(normalized,found[0]);
    const changed=adjustCart(dish,removing?-qty:qty);
    if(!changed){
      say(removing?dish.name+" non è nel carrello.":"Hai raggiunto la quantità massima per "+dish.name+".");
      return true;
    }
    if(!removing){category=dish.category;menu(true)}
    say((removing?"Ho tolto ":"Ho aggiunto ")+changed+" × "+dish.name+". Il totale è "+euro(cartTotal())+".");
    return true;
  }
  if(/\b(satispay|satyspey|pos|carta|bancomat|cassa|contanti|paga|pagare|pago|pagamento|checkout|conferma|finito)\b/.test(normalized)){
    const method=/\b(satispay|satyspey)\b/.test(normalized)?"satispay":/\b(carta|bancomat|pos)\b/.test(normalized)?"carta":/\b(cassa|contanti)\b/.test(normalized)?"cassa":undefined;
    openPayment(method);
    return true;
  }
  if(/\b(totale|conto|carrello|riepilogo)\b|cosa ho preso/.test(normalized)){
    if(!cartCount()){say("Il carrello è vuoto. Vuoi vedere il menu?");return true}
    const summary=dishes.filter(item=>cart[item.id]).map(item=>cart[item.id]+" × "+item.name).join(", ");
    menu(true);
    say("Nel carrello hai "+summary+". Il totale è "+euro(cartTotal())+".");
    return true;
  }
  const exactCategory=categories
    .slice().sort((a,b)=>b.length-a.length)
    .find(label=>(" "+normalized+" ").includes(" "+normalizeMenu(label)+" "));
  const synonyms=[
    [/\b(primi|primo|pranzo)\b/,/primi|pranzo/], [/\b(secondi|secondo)\b/,/secondi/],
    [/\b(aperitivo|aperitivi|cocktail)\b/,/aperitiv|cocktail/],
    [/\b(bevande|bibite)\b/,/bevand|bibit/], [/\b(dolci|dessert)\b/,/dolc|dessert/],
    [/\b(caffetteria|colazione)\b/,/caffett|colazion/]
  ];
  const matchedCategory=exactCategory || synonyms
    .flatMap(([question,categoryPattern])=>question.test(normalized)?categories.filter(name=>categoryPattern.test(normalizeMenu(name))):[])[0];
  if(matchedCategory){
    category=matchedCategory;
    menu(true);
    say("Ecco il menu "+category+" di "+restaurant+". Dimmi cosa vuoi aggiungere.");
    return true;
  }
  if(dish){
    recentDish=dish;
    say(dish.name+", "+euro(dish.price)+". Puoi chiedermi di aggiungerlo al carrello oppure chiedere informazioni sugli allergeni.");
    return true;
  }
  if(/\b(menu|piatti|mangiare|vedere|mostra)\b|cosa avete|cosa propon/.test(normalized)){
    category="Tutti";menu(true);
    say("Ecco il nostro menu. Seleziona una categoria oppure chiedimi un piatto.");
    return true;
  }
  if(/\b(ciao|buongiorno|buonasera|salve|mia)\b/.test(normalized)&&!adding){
    say("Benvenuto al "+restaurant+"! Sono "+avatar+". Posso mostrarti il menu e aiutarti a preparare l’ordine.");
    return true;
  }
  say("Dimmi il nome del prodotto da aggiungere, oppure chiedimi di mostrarti una categoria.");
  return true;
}
$("chatForm").onsubmit=e=>{e.preventDefault();const question=$("chatInput").value.trim();if(!question)return;$("chatInput").value="";handleQuestion(question);speakResponse();};
let currentAudio=null,speechRequest=0,releaseAudio=null;
async function speakResponse(){
 const request=++speechRequest;
 window.dispatchEvent(new Event('avatar-voice-unlock'));
 if(releaseAudio)releaseAudio();
 document.querySelector('.avatar').classList.remove('speaking');
 const text=lastSpeech||$('response').textContent;
 try{
  const response=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,tenantSlug:profile.slug})});
  if(!response.ok)throw Error('Voce non disponibile');
  const blob=await response.blob();if(request!==speechRequest)return;
  const url=URL.createObjectURL(blob),audio=new Audio(url);currentAudio=audio;
  let released=false;
  const cleanup=()=>{if(released)return;released=true;audio.pause();URL.revokeObjectURL(url);if(currentAudio===audio){currentAudio=null;releaseAudio=null;document.querySelector('.avatar').classList.remove('speaking');window.dispatchEvent(new Event('avatar-voice-stop'));}};
  releaseAudio=cleanup;audio.onended=cleanup;audio.onerror=cleanup;
  window.dispatchEvent(new CustomEvent('avatar-voice-audio',{detail:{audio}}));
  await audio.play();if(request===speechRequest)document.querySelector('.avatar').classList.add('speaking');
 }catch(error){if(request!==speechRequest)return;if(releaseAudio)releaseAudio();document.querySelector('.avatar').classList.remove('speaking');toast('Voce Francesca non disponibile: riprova');}
}
$("voiceButton").onclick=speakResponse;
let listening=false,listenStream=null,activeRecorder=null,listenGeneration=0;
function micLabel(){ $("micButton").textContent=listening?"⏹ Ferma "+avatar:"🎤 Parla con "+avatar;$("micButton").setAttribute("aria-pressed",String(listening))}
function stopListening(){listening=false;listenGeneration++;if(activeRecorder&&activeRecorder.state!=="inactive")activeRecorder.stop();activeRecorder=null;if(listenStream){listenStream.getTracks().forEach(t=>t.stop());listenStream=null}micLabel();toast("Ascolto di Mia disattivato")}
async function listenLoop(token){
while(listening&&token===listenGeneration){
try{
if(document.hidden){stopListening();break}
const preferred=["audio/webm;codecs=opus","audio/webm","audio/mp4"].find(t=>MediaRecorder.isTypeSupported(t));
const recorder=new MediaRecorder(listenStream,preferred?{mimeType:preferred}:undefined);activeRecorder=recorder;const chunks=[];
recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
const finished=new Promise((resolve,reject)=>{recorder.onerror=()=>reject(Error("Errore microfono"));recorder.onstop=resolve});
recorder.start();
await new Promise(resolve=>setTimeout(resolve,4000));
if(recorder.state!=="inactive")recorder.stop();
await finished;activeRecorder=null;
if(!listening||token!==listenGeneration)break;
const blob=new Blob(chunks,{type:recorder.mimeType||"audio/webm"});
if(blob.size<1800)continue;
const response=await fetch("/api/restaurant-transcribe?client="+encodeURIComponent(profile.slug),{method:"POST",headers:{"Content-Type":blob.type},body:blob});
if(!listening||token!==listenGeneration)break;
if(!response.ok)throw Error("Trascrizione non disponibile");
const data=await response.json();
const spoken=(data.text||"").trim();
if(!spoken||/^(grazie|sottotitoli|musica|silenzio|you|thank you)[.! ]*$/i.test(spoken))continue;
$("chatInput").value=spoken;handleQuestion(spoken);
if(!listening||token!==listenGeneration)break;
await speakResponse();
if(currentAudio){const audio=currentAudio;await new Promise(resolve=>{if(audio.ended||audio.paused){resolve();return}const done=()=>{audio.removeEventListener('ended',done);audio.removeEventListener('pause',done);audio.removeEventListener('error',done);resolve()};audio.addEventListener('ended',done);audio.addEventListener('pause',done);audio.addEventListener('error',done)})}
}catch(e){if(listening){toast("Ascolto interrotto: "+(e.message||"riprova"));stopListening()}break}
}
}
async function toggleListening(){
if(listening){stopListening();return}
if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("Microfono non supportato da questo browser");return}
try{
listenStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
listening=true;const token=++listenGeneration;micLabel();toast("Mia è in ascolto. Premi Ferma Mia per disattivarla.");listenLoop(token);
}catch(e){toast("Autorizza il microfono per attivare Mia");micLabel()}
}
$("micButton").onclick=toggleListening;
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(listening)stopListening();speechRequest++;if(releaseAudio)releaseAudio()}});
window.addEventListener("pagehide",()=>{if(listening)stopListening()});
micLabel();
$("settingsButton").onclick=()=>$("settings").classList.add("open");$("closeSettings").onclick=()=>$("settings").classList.remove("open");$("saveSettings").onclick=()=>{restaurant=$("restaurantInput").value.trim()||restaurant;avatar=$("avatarInput").value.trim()||avatar;$("avatarName").textContent="Ciao, sono "+avatar+"!";document.documentElement.style.setProperty("--accent",$("colorInput").value);$("settings").classList.remove("open");toast("Personalizzazione applicata")};render();

$("categoryTiles").innerHTML=categories.map(label=>{
  const first=dishes.find(item=>item.category===label && item.photo);
  const photo=first?'<img src="'+escapeHtml(first.photo)+'" alt="">':"";
  return '<button class="category-tile" data-category="'+escapeHtml(label)+'">'+photo+'<span>'+escapeHtml(label)+'</span></button>';
}).join("");
$("categoryTiles").onclick=e=>{const b=e.target.closest("[data-category]");if(b){category=b.dataset.category;menu(true);document.getElementById("menuPanel").scrollIntoView({behavior:"smooth",block:"start"})}};
$("orderSummary").onclick=()=>{menu(true);$("orderPanel").scrollIntoView({behavior:"smooth",block:"start"})};
$("startOrder").onclick=()=>{menu(true);$(cartCount()?"orderPanel":"menuPanel").scrollIntoView({behavior:"smooth",block:"start"})};
$("settingsButton").addEventListener("click",()=>$("closeSettings").focus());
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("settings").classList.contains("open")){$("settings").classList.remove("open");$("settingsButton").focus()}});

