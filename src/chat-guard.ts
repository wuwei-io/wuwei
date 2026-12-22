import {LOCAL_QWEN_TRIAL_MODEL} from './local-qwen-trial.js';

export function rejectsChatImage(model:string, imageInput?:boolean) {
  return model === LOCAL_QWEN_TRIAL_MODEL || imageInput === false;
}

export function chatErrorKey(raw:string) {
  if (/\bunsupported_image\b/i.test(raw)) return 'err.textOnlyModel';
  if (/\brequest_too_large\b|\b413\s*(?:[:：]|payload too large|request entity too large)/i.test(raw)) return 'err.requestTooLarge';
  if (/\bfree_daily_cap_reached\b/i.test(raw)) return 'err.dailyCap';
  return undefined;
}

// The daily cap is shared by the free pool. Closing the panel or switching
// free models must not restart the automatic upsell in the same minute.
export function repeatFreeCap(last:{user:string;at:number}|null,user:string,now:number) {
  return last?.user===user && now>=last.at && now-last.at<60000;
}

export type DailyCap = { owner:string; at:number };

// A guest cap can also be IP based. Recheck after 30 min or Beijing
// midnight, whichever comes first. Never cache provider 429s or paid caps.
export function dailyCapFor(code:string,owner:string,free:boolean,at:number):DailyCap|null {
  if (!free || (code !== 'free_daily_cap_reached' && !(code === 'daily_cap_reached' && owner === 'guest'))) return null;
  return {owner,at};
}
export function dailyCapActive(cap:DailyCap|null,owner:string,now:number) {
  const day = (time:number) => Math.floor((time+8*3600000)/86400000);
  return !!cap && cap.owner===owner && now>=cap.at && now-cap.at<1800000 && day(now)===day(cap.at);
}
