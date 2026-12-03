"use strict";
(async () => {
  const status = document.getElementById("restaurantBoot");
  const shell = document.getElementById("restaurantSurface");
  const slug = new URLSearchParams(location.search).get("client") || "";
  const setVideo = (id,url,poster) => {
    const video = document.getElementById(id);
    video.poster = poster || "";
    if(url) video.src = url;
  };
  const load = src => new Promise((resolve,reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.body.append(script);
  });

  try {
    if (!/^mia-restaurant-[a-z0-9-]{1,52}$/.test(slug)) throw new Error("Link del totem non valido.");
    const response = await fetch("/api/restaurant-public/"+encodeURIComponent(slug), {cache:"no-store"});
    if(!response.ok) throw new Error(response.status===404?"Totem non disponibile.":"Il menu è momentaneamente indisponibile.");
    const profile = await response.json();
    window.restaurantProfile = {...profile,slug};

    document.title = profile.company+" · Mia Restaurant";
    document.getElementById("restaurantCompany").textContent=profile.company;
    document.getElementById("restaurantEyebrow").textContent=profile.company;
    document.getElementById("avatarName").textContent="Ciao, sono "+profile.name;
    document.getElementById("response").textContent=profile.items.length ?
      (profile.welcome || "Ti aiuto a sfogliare il menu e a preparare il tuo ordine.") :
      "Il menu è in preparazione. Torna quando il locale avrà pubblicato i prodotti.";
    document.getElementById("restaurantInput").value=profile.company;
    document.getElementById("avatarInput").value=profile.name;
    document.getElementById("colorInput").value=profile.accent;
    document.getElementById("chatInput").setAttribute("aria-label","Chiedi a "+profile.name);
    document.getElementById("chatInput").placeholder="Scrivi a "+profile.name+"…";
    document.getElementById("voiceButton").setAttribute("aria-label","Ascolta la risposta di "+profile.name);
    if(profile.logo){
      const logo=document.getElementById("greenBarLogo");
      logo.src=profile.logo;
      logo.addEventListener("error",()=>{logo.hidden=true;},{once:true});
      logo.hidden=false;
    }
    document.documentElement.style.setProperty("--accent",profile.accent);
    setVideo("mia-idle",profile.idle,profile.poster);
    setVideo("mia-talk",profile.talking,profile.poster);
    await load("/mia-restaurant/media.js");
    await load("/mia-restaurant/totem.js");
    status.hidden=true;
    shell.hidden=false;
  }catch(error){
    status.textContent=error instanceof Error?error.message:"Il totem non è disponibile.";
  }
})();
