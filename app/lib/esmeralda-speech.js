export function esmeraldaSpeech(text){
 const plain=String(text||'')
  .replace(/https?:\/\/\S+/gi,'')
  .replace(/\b(?:CAT[-_][A-Z0-9._-]+|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\b/gi,'')
  .replace(/\b(?=[A-Z0-9_.-]*[A-Z])(?=[A-Z0-9_.-]*\d)[A-Z0-9_.-]{16,}\b/g,'')
  .replace(/\s+/g,' ').trim();
 if(plain.length<=420)return plain;
 const cut=plain.slice(0,390);
 const end=[...cut.matchAll(/[.!?](?=\s|$)/g)].at(-1)?.index;
 return end>=30?cut.slice(0,end+1)+' Trovi il resto in chat.':cut.replace(/\s+\S*$/,'')+'… Trovi il resto in chat.';
}
