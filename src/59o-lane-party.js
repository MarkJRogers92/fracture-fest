// Pass the same device after each rack. A match never edits campaign, solo
// records or contracts. Only the end-of-run report can bank a throw.
const LaneParty = (() => {
  const frames = 3;
  let match = null;
  const total = row => row.reduce((a,b) => a + b, 0);
  const next = () => match.turn % match.rows.length;
  const frame = () => 1 + Math.floor(match.turn / match.rows.length);
  const complete = () => match.turn === match.rows.length * frames;
  function start(players) {
    if (activeCourse.id !== 'bowling' || isSafety() || G.state !== 'title' || Career.viewing ||
        Circuit.active || ![2,3,4].includes(players)) return;
    match = { rows: Array.from({length:players},()=>[]), turn: 0 };
    enableGameAudio();
    showLayer('title', false);
    startRun();
  }
  function scoreLabel() {
    return `P${next()+1} · FRAME ${frame()}/${frames}`;
  }
  function hint() {
    return `<span class="tour-objective">Player ${next()+1} · Aim for the pins</span>`;
  }
  const points = () => (RUN.pinCount ?? 0) + (RUN.pinCount === 10 ? 3 : 0);
  function report() {
    if (!match || match.last === RUN) return;
    const who = next(), count = RUN.pinCount ?? 0;
    const score = points();
    const round = frame();
    match.last = RUN;
    match.rows[who].push(score);
    match.turn++;
    Replay.finish(score);
    const done = complete(), best = Math.max(...match.rows.map(total));
    const leaders = match.rows.map((row,i)=>total(row)===best ? i+1 : 0).filter(Boolean);
    const title = done ? leaders.length>1 ? 'Tie · ' + leaders.map(n=>'P'+n).join(' + ') :
      `Player ${leaders[0]} wins!` : `Player ${who+1} · ${count===10?'Strike!':count===0?'Gutter ball':count+' pin'+(count===1?'':'s')}`;
    const playerRows=match.rows.map((row,i)=>`<tr class="${done && total(row)===best?'winner':i===who?'latest':''}">
      <th scope="row">Player ${i+1}</th>${Array.from({length:frames},(_,f)=>`<td>${row[f]===13?'<b aria-label="Strike, 13 points">X</b>':row[f]??'–'}</td>`).join('')}
      <td>${total(row)}</td></tr>`).join('');
    $('report').innerHTML=`<div class="board party-board"><div class="paper" tabindex="-1">
      <div class="lane-kicker">Gutterball Lanes · ${done?'Final scores':'Frame '+round+' of '+frames}</div>
      <h2>${title}</h2>
      <table aria-label="Lane Party scores"><thead><tr><th>Bowler</th><th>1</th><th>2</th><th>3</th><th>PTS</th></tr></thead>
      <tbody>${playerRows}</tbody></table>
      <p>${done?'Player '+(who+1)+' scored '+score+' · ':''}1 point per pin · X = 10 pins + 3 bonus</p>
      <div class="totals"><div class="report-actions">
        <button type="button" class="btn" data-pad-default id="againbtn">${done?'Rematch':'Pass to Player '+(next()+1)}</button>
        ${Replay.reportButtons()}<button type="button" class="quiet" id="coursesbtn">${done?'Courses':'End match'}</button>
      </div></div></div></div>`;
    showReportLayer();
    $('againbtn').focus({preventScroll:true});
  }
  function advance() {
    if (!match || !complete()) return;
    match.turn = 0;
    match.rows.forEach(row=>{row.length=0});
  }
  $('lane-party').addEventListener('click',e=>{
    const b=e.target.closest('[data-bowlers]');
    if(b) start(Number(b.dataset.bowlers));
  });
  return {get active(){ return !!match; }, scoreLabel, hint, points, report, advance, leave(){match=null} };
})();
