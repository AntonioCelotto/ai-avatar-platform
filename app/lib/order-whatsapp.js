const orderPhone = String(process.env.WHATSAPP_ORDER_PHONE || "393457980259").replace(/\D/g, "");

export function orderWhatsAppUrl(message) {
  return `https://wa.me/${orderPhone}?text=${encodeURIComponent(message)}`;
}
