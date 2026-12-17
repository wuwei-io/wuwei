import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeChatRequest} from '../src/agent/trial-request.js';
import {hostedModelImageInput} from '../src/model-image-input.js';
import {chatErrorKey,rejectsChatImage,repeatFreeCap} from '../src/chat-guard.js';
import {signedInDefaultModel} from '../src/free-first.js';
import type {ModelChoice} from '../src/model-selection.js';
import {readFileSync,readdirSync} from 'node:fs';

const model='qwen3-4b-local-trial';
test('trial limits count UTF-8 bytes and retain complete assistant/tool pairs and system',()=>{
 const messages=[{role:'system',content:'rules'},{role:'user',content:'文'.repeat(90000)},{role:'assistant',content:'old'},{role:'user',content:'latest'},{role:'assistant',tool_calls:[{id:'x'}]},{role:'tool',tool_call_id:'x',content:'done'}];
 const body={model,messages,tools:[{name:'tool'}]};
 const raw=encodeChatRequest(body,true);
 assert.ok(Buffer.byteLength(raw)<=262144);
 assert.deepEqual(JSON.parse(raw),{...body,messages:[messages[0],...messages.slice(3)]});
 assert.equal(messages.length,6);
 assert.equal(encodeChatRequest(body,false),JSON.stringify(body));
 assert.equal(encodeChatRequest({...body,model:'other'},true),JSON.stringify({...body,model:'other'}));
 assert.throws(()=>encodeChatRequest({...body,messages:messages.slice(0,2)},true),/request_too_large/);
});
test('text-only models, legacy 413 forms and translations',()=>{
 assert.equal(hostedModelImageInput(model,'vision',['image']),false);
 assert.ok(rejectsChatImage(model));
 assert.ok(rejectsChatImage('glm-4.7-flash',false));
 assert.ok(!rejectsChatImage('other',true));
 assert.equal(chatErrorKey('[[gw:unsupported_image]]'), 'err.textOnlyModel');
 assert.equal(chatErrorKey('Error 413: {"error":{"code":"request_too_large"}}'),'err.requestTooLarge');
 assert.equal(chatErrorKey('413 Payload Too Large'),'err.requestTooLarge');
 assert.equal(chatErrorKey('[[gw:free_daily_cap_reached]] other language'),'err.dailyCap');
 assert.equal(chatErrorKey('429'), undefined);
 for(const file of readdirSync('src/localization/locales').filter(f=>f.endsWith('.json'))){
  const {messages}=JSON.parse(readFileSync('src/localization/locales/'+file,'utf8'));
  for (const key of ['err.textOnlyModel','err.requestTooLarge','err.dailyCap']) assert.ok(messages[key]?.trim());
 }
});
test('free retry cooldown is account-scoped and expires',()=>{
 const last={user:'A',at:100};
 assert.ok(repeatFreeCap(last,'A',55100));
 assert.ok(!repeatFreeCap(last,'B',110));
 assert.ok(!repeatFreeCap(last,'A',60100));
});
test('login prefers free auto and respects only this account’s saved choice',()=>{
 const choices=[{free:true,modelId:'trial'},{providerId:'p',free:false,modelId:'paid'},{free:true,modelId:'openrouter-auto-free',needsLogin:true}] as ModelChoice[];
 const settings={modelPreferences:{old:{providerId:'p',modelId:'paid'}}};
 assert.equal(signedInDefaultModel(choices,settings,'new'),choices[2]);
 assert.equal(signedInDefaultModel(choices,settings,'old'),choices[1]);
});
