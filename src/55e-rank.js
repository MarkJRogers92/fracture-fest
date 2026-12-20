// ================= RIDER RANK =================
// One XP total across every mode. Crash Arcade pays for the score, Safety Trials for the condition, medal and the
// judges, Career for contract stars. Each rank pays Gear credits, and some unlock a colour for the air trails.
const Rank = (() => {
  const KEY = 'ff-rank-v1';
  const RANKS = [
    ['Intern', 0], ['Orderly', 120], ['Porter', 300], ['Paramedic', 550], ['Crash Test Dummy', 900], ['Stunt Patient', 1350],
    ['Frequent Flyer', 1900], ['Bone Collector', 2600], ['Trauma Regular', 3450], ['Head of Ortho', 4500], ['Chief of Crash', 6000],
  ];
  // air trail colours: 'classic' follows the air controls (see Trails); the rest unlock at a rank
  const TRAILS = [
    { id: 'classic', name: 'Classic', rank: 0, swatch: ['#ffd45d', '#7cf0ff'] },
    { id: 'ember', name: 'Ember', rank: 2, color: 0xff7a3d, swatch: ['#ff7a3d', '#ffcf4a'] },
    { id: 'toxic', name: 'Toxic', rank: 4, color: 0x9dff4a, swatch: ['#9dff4a', '#3fd17a'] },
    { id: 'ultraviolet', name: 'Ultraviolet', rank: 6, color: 0xb36bff, swatch: ['#b36bff', '#ff6bd8'] },
    { id: 'siren', name: 'Siren', rank: 8, colors: [0xff3b3b, 0x3b7bff], swatch: ['#ff3b3b', '#3b7bff'] },
    { id: 'rainbow', name: 'Rainbow', rank: 10, rainbow: true, swatch: ['#ff5a5a', '#5affc8'] },
  ];
  const credits = i => 30 + 20 * i;
  let store = { xp: 0, trail: 'classic' };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Number.isFinite(s.xp)) store = { xp: Math.max(0, s.xp), trail: s.trail || 'classic' }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
  addEventListener('storage', e => { if (e.key === KEY) { try { const s = JSON.parse(e.newValue); if (s && Number.isFinite(s.xp)) store = s; } catch {} } });

  const index = (xp = store.xp) => RANKS.reduce((n, [, need], i) => xp >= need ? i : n, 0);
  // progress inside the current rank, 0..1 (1 at the top rank)
  function progress(xp = store.xp) {
    const i = index(xp);
    if (i >= RANKS.length - 1) return 1;
    return (xp - RANKS[i][1]) / (RANKS[i + 1][1] - RANKS[i][1]);
  }
  const title = (i = index()) => RANKS[i][0];
  const trailUnlocked = t => index() >= t.rank;
  const trail = () => TRAILS.find(t => t.id === store.trail && trailUnlocked(t)) ?? TRAILS[0];
  function chooseTrail(id) {
    const t = TRAILS.find(x => x.id === id);
    if (!t || !trailUnlocked(t)) return false;
    store.trail = id; save(); return true;
  }

  // XP for one run, as labelled parts
  function arcadeParts(total, newBest, firstClears=0) {
    const parts = [['Run', 10], ['Score', Math.min(60, Math.round(total / 750))]];
    if(firstClears>0)parts.push(['New challenge'+(firstClears===1?'':'s'),5*firstClears]);
    if (newBest) parts.push(['Course best', 15]);
    return parts;
  }
  function safetyParts(result, condition, judges, skillCredits) {
    const parts = [['Run', 10], ['Condition', Math.round(condition / 10)]];
    if (result.passed) parts.push([`${result.medal} medal`, { Bronze: 10, Silver: 20, Gold: 30 }[result.medal] ?? 0]);
    if (judges) parts.push(['Judges', Math.round(judges.total)]);
    if (skillCredits) parts.push(['Skills', Math.round(skillCredits / 2)]);
    return parts;
  }
  function careerParts(career) {
    if (!career) return [];
    return [['Contract', 5 * (career.thisRun ?? 0) + 20 * (career.gained ?? 0)]];
  }

  // add a run's XP; returns what the report shows. Replays and the tutorial pay nothing.
  function award(parts) {
    const kept = parts.filter(([, xp]) => xp > 0);
    const gained = kept.reduce((sum, [, xp]) => sum + xp, 0);
    const before = store.xp, from = index(before);
    store.xp = before + gained; save();
    const to = index();
    const ups = [];
    for (let i = from + 1; i <= to; i++) {
      const paid = Gear.grant(credits(i));
      const t = TRAILS.find(x => x.rank === i);
      ups.push({ i, title: RANKS[i][0], credits: paid, trail: t?.name ?? null });
    }
    return { gained, parts: kept, before, after: store.xp, from, to, ups, html: reportHTML(kept, gained, before, ups) };
  }

  function reportHTML(parts, gained, before, ups) {
    const i = index(), top = i >= RANKS.length - 1;
    const fromP = ups.length ? 0 : progress(before), toP = progress();
    const toGo = top ? '' : `${RANKS[i + 1][1] - store.xp} XP to ${RANKS[i + 1][0]}`;
    const up = ups.at(-1);
    return `<section class="rank-card${ups.length ? ' up' : ''}"><div class="rank-head"><span>Rider Rank ${i + 1}</span><b>${title(i)}</b><em>+${gained} XP</em></div>
      <div class="rank-bar" style="--from:${fromP.toFixed(3)};--to:${toP.toFixed(3)}"><i></i></div>
      <p>${up ? `<strong>Rank up!</strong> +${ups.reduce((s, u) => s + u.credits, 0)} Gear credits${ups.some(u => u.trail) ? ` · <strong>${ups.filter(u => u.trail).map(u => u.trail).join(', ')}</strong> trail unlocked` : ''}` :
        parts.map(([label, xp]) => `${label} +${xp}`).join(' · ')}${toGo ? ` <small>${toGo}</small>` : ''}</p></section>`;
  }

  // the badge on the title screen, with the trail colours once any are unlocked
  function badgeHTML() {
    const i = index(), top = i >= RANKS.length - 1, cur = trail().id;
    const next = TRAILS.find(t => !trailUnlocked(t));
    return `<div class="rank-line"><span class="rank-num">${i + 1}</span><b>${title(i)}</b>
        <div class="rank-bar" style="--from:${progress().toFixed(3)};--to:${progress().toFixed(3)}" title="${store.xp} XP"><i></i></div>
        <small>${top ? 'Top rank' : `${RANKS[i + 1][1] - store.xp} XP to ${RANKS[i + 1][0]}`}</small></div>
      <div class="rank-trails" role="group" aria-label="Air trail colour"><span>Trail</span>${TRAILS.map(t => {
        const open = trailUnlocked(t);
        return `<button type="button" data-trail="${t.id}" aria-pressed="${t.id === cur}" ${open ? '' : 'disabled'} style="--a:${t.swatch[0]};--b:${t.swatch[1]}"
          title="${t.name}${open ? '' : ` · unlocks at Rank ${t.rank + 1}`}" aria-label="${t.name} trail${open ? '' : `, locked until rank ${t.rank + 1}`}"></button>`;
      }).join('')}${next ? `<small>${next.name} at Rank ${next.rank + 1}</small>` : ''}</div>`;
  }

  return { RANKS, TRAILS, index, progress, title, trail, chooseTrail, award, arcadeParts, safetyParts, careerParts, badgeHTML, xp: () => store.xp };
})();
{
  const style = document.createElement('style');
  style.textContent = `
    #rank-badge { margin: 2px 0 10px; }
    #rank-badge .rank-line { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #dfe6ef; }
    #rank-badge .rank-num { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: #ffd23f; color: #1b1200; font-weight: 900; font-size: 12px; }
    #rank-badge .rank-line b { font-weight: 900; letter-spacing: .02em; }
    #rank-badge .rank-line small { color: #aab4c3; font-size: 11px; }
    #rank-badge .rank-bar { width: 110px; height: 6px; }
    .rank-bar { position: relative; height: 8px; border-radius: 999px; background: rgba(120,135,160,.3); overflow: hidden; }
    .rank-bar i { position: absolute; inset: 0; transform-origin: 0 50%; background: linear-gradient(90deg, #ffb52e, #ffd23f); transform: scaleX(var(--to)); }
    .rank-trails { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
    .rank-trails span { font-size: 10px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #c8d0db; margin-right: 3px; }
    .rank-trails small { font-size: 10px; color: #aab4c3; margin-left: 2px; }
    .rank-trails button { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #39445a; padding: 0; cursor: pointer;
      background: linear-gradient(135deg, var(--a) 0 50%, var(--b) 50% 100%); }
    .rank-trails button[aria-pressed=true] { border-color: #ffd23f; box-shadow: 0 0 0 2px rgba(255,210,63,.35); }
    .rank-trails button:disabled { cursor: not-allowed; filter: saturate(.2) brightness(.55); }
    .rank-trails button:focus-visible { outline: 2px solid #ffd23f; outline-offset: 2px; }
    .rank-card { margin: 10px 0; padding: 9px 12px 10px; border-radius: 8px; background: rgba(40,60,70,.07); border-left: 4px solid #e2b100; }
    .rank-card .rank-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
    .rank-card .rank-head span { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; opacity: .7; }
    .rank-card .rank-head b { font-size: 15px; }
    .rank-card .rank-head em { margin-left: auto; font-style: normal; font-weight: 900; color: #2f9e6e; }
    .rank-card p { margin: 6px 0 0 !important; font-size: 12px; }
    .rank-card p small { opacity: .7; margin-left: 4px; }
    .rank-card strong { color: #b07d00; }
    .rank-card.up { background: rgba(255,210,63,.16); }
    .rank-card .rank-bar i { animation: rank-fill 1.1s .5s cubic-bezier(.3,.8,.3,1) both; }
    @keyframes rank-fill { from { transform: scaleX(var(--from)); } to { transform: scaleX(var(--to)); } }
    @media (prefers-reduced-motion: reduce) { .rank-card .rank-bar i { animation: none; } }
  `;
  document.head.append(style);
}
