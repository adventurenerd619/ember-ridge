import { DEFAULT_BET_INDEX, STARTING_BALANCE, DENOMINATIONS, DEFAULT_DENOM_INDEX, BET_CREDITS } from '../config/math';
import { kv } from './platform';
import { newStats, upgradeStats, type StatsBlock } from './stats';

export interface Settings {
  master: number; music: number; amb: number; sfx: number; muted: boolean; turbo: boolean;
  denomIndex: number; moneyMode: 'credits' | 'dollars';
  /** reduced motion: 'auto' follows the system setting */
  motion: 'auto' | 'on' | 'off';
}
export interface SaveData {
  version: number;
  /** wallet, in dollars (10,000 credits at the 1¢ denomination = $100) */
  balance: number;
  betIndex: number;
  settings: Settings;
  /** play records: this session (since New session) and all time */
  session: StatsBlock;
  allTime: StatsBlock;
  sessionStart: string;
}

const KEY = 'ember-save';
const BAK = 'ember-save.bak';
/** A save string is usable if it parses and has a numeric balance. */
const isValidSave = (text: string | null): text is string => {
  if (!text) return false;
  try { const o = JSON.parse(text); return !!o && typeof o === 'object' && Number.isFinite(o.balance); } catch { return false; }
};
/** Last good save written (becomes the backup on the next write) — browser only. */
let lastGood: string | null = null;
const api = (window as any).emberRidge as undefined | {
  loadSave(): Promise<{ data: string | null; status: LoadStatus }>; writeSave(d: string): Promise<boolean>; writeSaveSync(d: string): boolean;
};

/** How the save was loaded: fresh install, normal, restored from the backup, or unreadable and reset. */
export type LoadStatus = 'ok' | 'new' | 'recovered' | 'reset';
export let loadStatus: LoadStatus = 'new';

export function defaultSave(): SaveData {
  return {
    version: 1,
    balance: STARTING_BALANCE,
    betIndex: DEFAULT_BET_INDEX,
    settings: { master: 0.8, music: 0.5, amb: 0.7, sfx: 0.8, muted: false, turbo: false, denomIndex: DEFAULT_DENOM_INDEX, moneyMode: 'credits', motion: 'auto' },
    session: newStats(STARTING_BALANCE),
    allTime: newStats(STARTING_BALANCE),
    sessionStart: new Date().toISOString(),
  };
}

export async function loadSave(): Promise<SaveData> {
  let raw: string | null = null;
  try {
    if (api) {
      const r = await api.loadSave();
      raw = r.data; loadStatus = r.status;
    } else {
      // browser: same backup-and-recover behavior as the desktop save file
      const main = await kv.get(KEY);
      if (isValidSave(main)) { raw = main; loadStatus = 'ok'; }
      else {
        const bak = await kv.get(BAK);
        if (isValidSave(bak)) {
          if (main) await kv.set(`${KEY}.corrupt-${Date.now()}`, main);
          raw = bak; loadStatus = 'recovered';
        } else if (main) {
          await kv.set(`${KEY}.corrupt-${Date.now()}`, main);
          raw = null; loadStatus = 'reset';
        } else { raw = null; loadStatus = 'new'; }
      }
      lastGood = raw;
    }
  } catch { raw = null; loadStatus = 'reset'; }
  const d = defaultSave();
  if (!raw) return d;
  try {
    const s = JSON.parse(raw);
    const out: SaveData = { ...d, ...s };
    out.settings = { ...d.settings, ...(s.settings || {}) };
    if (!(out.settings.denomIndex >= 0 && out.settings.denomIndex < DENOMINATIONS.length)) out.settings.denomIndex = DEFAULT_DENOM_INDEX;
    if (out.settings.moneyMode !== 'dollars') out.settings.moneyMode = 'credits';
    if (!(out.betIndex >= 0 && out.betIndex < BET_CREDITS.length)) out.betIndex = DEFAULT_BET_INDEX;
    if (!Number.isFinite(out.balance) || out.balance < 0) out.balance = STARTING_BALANCE;
    if (!['auto', 'on', 'off'].includes(out.settings.motion)) out.settings.motion = 'auto';
    // saves from before the stats book start fresh records from the current balance
    out.session = upgradeStats(s.session, out.balance);
    out.allTime = upgradeStats(s.allTime, out.balance);
    if (typeof out.sessionStart !== 'string') out.sessionStart = new Date().toISOString();
    return out;
  } catch {
    loadStatus = 'reset';
    return d;
  }
}

let pending: number | null = null;
export function writeSave(data: SaveData, immediate = false) {
  const doWrite = () => {
    pending = null;
    const json = JSON.stringify(data);
    try {
      if (api) {
        if (immediate) api.writeSaveSync(json); else api.writeSave(json);
      } else {
        // previous good save becomes the backup, then the new one is stored
        if (lastGood && lastGood !== json) kv.set(BAK, lastGood);
        kv.set(KEY, json);
        lastGood = json;
      }
    } catch (e) { console.error('save failed', e); }
  };
  if (immediate) { if (pending) clearTimeout(pending); doWrite(); return; }
  if (pending) return;
  pending = window.setTimeout(doWrite, 400);
}
