// رابط مصدر التحديثات (GitHub Pages). يتم استبداله تلقائياً أثناء البناء في GitHub Actions.
// إذا تُرك كما هو أو كان فارغاً: تُجلب التحديثات من نفس موقع اللعبة.
export const UPDATE_URL = '__UPDATE_URL__';

export const DISCORD_URL = 'https://discord.gg/u8mPVXJzPY';
export const STUDIO = 'NUQTA';

export function updateBase(): string {
  return UPDATE_URL.startsWith('http') ? UPDATE_URL : '';
}
