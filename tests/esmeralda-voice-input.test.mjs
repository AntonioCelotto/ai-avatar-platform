import test from 'node:test';import assert from 'node:assert/strict';
import {createEsmeraldaTranscriptReader,esmeraldaMicrophoneError} from '../app/lib/esmeralda-voice-input.js';
const result=(text,final=true)=>Object.assign([{transcript:text}],{isFinal:final});
test('Esmeralda consumes new cumulative final speech results rather than repeating the first command',()=>{
 const read=createEsmeraldaTranscriptReader();
 assert.equal(read({resultIndex:0,results:[result('Imposta cliente TEST')]}),'Imposta cliente TEST');
 assert.equal(read({resultIndex:1,results:[result('Imposta cliente TEST'),result('Modifica quantità riga 1 a 12')]}),'Modifica quantità riga 1 a 12');
 assert.equal(read({resultIndex:1,results:[result('Imposta cliente TEST'),result('Modifica quantità riga 1 a 12')]}),'');
 assert.equal(read({resultIndex:2,results:[result('precedente'),result('precedente'),result('Ancora parziale',false)]}), '');
 assert.equal(read({resultIndex:2,results:[result('precedente'),result('precedente'),result('Salva la bozza')]}),'Salva la bozza');
});
test('Permissions, missing audio and network failure stop automatic restarts; silence can resume',()=>{
 for(const code of ['not-allowed','service-not-allowed','audio-capture','network']){const error=esmeraldaMicrophoneError(code);assert.equal(error.stop,true);assert.ok(error.message.length>20);}
 assert.equal(esmeraldaMicrophoneError('no-speech').stop,false);
});
