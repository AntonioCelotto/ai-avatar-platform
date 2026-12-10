export const MIA_QUOTE_FORMAT = {
  type: "json_schema",
  name: "mia_business_reply",
  strict: true,
  schema: {
    type: "object",
    properties: {
      reply: { type: "string" },
      quote: { type: ["string", "null"] }
    },
    required: ["reply", "quote"],
    additionalProperties: false
  }
};

export function miaBusinessMessage(messages) {
  const quote = [...messages].reverse().find((message) => message.role === "assistant" && message.quote)?.quote;
  const details = messages.filter((message) => message.role === "user").slice(-4)
    .map(({ content }) => String(content).trim()).filter(Boolean).join("\n");
  const heading = "Ciao Antonio, vorrei un preventivo per un progetto AvatarOne.";
  const summary = String(quote || details).trim().slice(0, 1250);
  return summary ? `${heading}\n\n${summary}` : heading;
}
