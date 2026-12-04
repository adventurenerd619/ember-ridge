/**
 * Reduced motion (Menu & Settings → Motion): no screen shake, and about a third of the sparks,
 * ember bursts and fountains. 'auto' follows the system's "reduce motion" setting.
 */
export const motion = { reduced: false };

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
let setting: 'auto' | 'on' | 'off' = 'auto';
const update = () => { motion.reduced = setting === 'on' || (setting === 'auto' && !!query?.matches); };
query?.addEventListener?.('change', update);

export function setMotion(s: 'auto' | 'on' | 'off') { setting = s; update(); }

/** With reduced motion, keeps about 30% of `n` particles (rounded at random, so single sparks still appear). */
export const particles = (n: number) => (motion.reduced ? Math.floor(n * 0.3 + Math.random()) : n);
