import { LOCAL_QWEN_TRIAL_MODEL } from '../local-qwen-trial.js';

type Row = {role:string; content?:unknown};
const maxBytes = 256 * 1024;

// Only change the wire copy. Always retain system instructions, tool schemas and
// the entire latest user turn, including any outstanding tool-call/result pairs.
export function encodeChatRequest(body:{model:string;messages:Row[];[key:string]:unknown}, hosted:boolean):string {
  const raw = JSON.stringify(body);
  if (!hosted || body.model !== LOCAL_QWEN_TRIAL_MODEL || Buffer.byteLength(raw) <= maxBytes) return raw;
  const prefix = body.messages.filter(m => m.role === 'system' || m.role === 'developer');
  const turns = body.messages.filter(m => m.role !== 'system' && m.role !== 'developer');
  const overhead = Buffer.byteLength(JSON.stringify({...body, messages:prefix}));
  let used = overhead, first = -1;
  for (let i=turns.length-1; i>=0; i--) {
    used += Buffer.byteLength(JSON.stringify(turns[i])) + Number(prefix.length>0 || i<turns.length-1);
    if (used > maxBytes) break;
    if (turns[i].role === 'user') first = i;
  }
  if (first < 0) throw new Error('[[gw:request_too_large]]');
  return JSON.stringify({...body,messages:[...prefix,...turns.slice(first)]});
}
