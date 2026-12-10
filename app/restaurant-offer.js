"use client";
import { RESTAURANT_DEMO, RESTAURANT_LABEL } from "./lib/restaurant-profile.js";
import "./restaurant-offer.css";

function QuoteLink() {
  return <a className="a1-restaurant-cta" href="#contatti" onClick={()=>window.dispatchEvent(new CustomEvent("avatarone:plan-interest",{detail:{plan:RESTAURANT_LABEL}}))}>Richiedi un preventivo</a>;
}

export function RestaurantPromotion() {
  return <section className="section a1-restaurant-section" id="mia-restaurant" aria-labelledby="mia-restaurant-title">
    <article className="a1-restaurant-offer">
      <div className="a1-restaurant-copy">
        <p className="eyebrow">Ristorazione · Box e totem</p>
        <h2 id="mia-restaurant-title">Mia Restaurant</h2>
        <p>Il cliente sfoglia il menu, parla con Mia e prepara l’ordine dal totem. Ogni locale ha il proprio logo, menu e link da condividere.</p>
        <ul><li>Ordini da schermo e a voce</li><li>Menu, prezzi e allergeni gestiti dal locale</li><li>Integrazioni con cassa e pagamenti su progetto</li></ul>
        <div className="a1-restaurant-links"><QuoteLink /><a href={RESTAURANT_DEMO} target="_blank" rel="noreferrer">Prova la demo Green Bar</a></div>
      </div>
      <div className="a1-restaurant-visual">
        <img className="a1-restaurant-totem" src="/experience-hardware/totem-ristorazione.webp" alt="Totem AvatarOne Restaurant con Sofia, il menu digitale e il riepilogo dell’ordine" width={653} height={980} loading="lazy" />
      </div>
    </article>
  </section>;
}

export function RestaurantPackage() {
  return <article className="price-card a1-restaurant-package">
    <p className="eyebrow">Mia Restaurant</p><h3>Su preventivo</h3>
    <p>Totem personalizzato per ristoranti e locali, con menu digitale e carrello vocale.</p>
    <QuoteLink />
  </article>;
}
