// Exercise retained handlers in isolation. The public title must keep these entries hidden.
// Only the initial action is synthetic. Use the actual dialog and game controls thereafter.
const entries = {
  safety: '[data-mode="safety"]', circuit: '#circuitbtn', care: '#carebtn', hall: '#hh-open',
  spotlight: '#tonight-pill', skill: '#pick-skill', iron: '#pick-iron', drill: '#pick-drill',
  lanes: '#partybtn', studio: '#companybtn', rescue: '#crashrescuebtn', dispatch: '#dispatchbtn',
  ghost: '#mode-ghost', tv: '#mode-tv', chain: '#pick-chain', book: '#mode-book',
  drive: '#mode-drive', party: '#multiplayerbtn',
};
module.exports = async function legacyMode(page, mode) {
  await page.evaluate(({ selector, mode }) => {
    const button = document.querySelector(selector);
    if (FF.G.state !== 'title' || !button || button.disabled || button.getClientRects().length) {
      throw Error('Expected an off-menu action on the title screen for ' + mode);
    }
    button.click();
    if (mode === 'safety' && FF.mode !== mode) throw Error('Safety Trials did not start');
  }, { selector: entries[mode], mode });
};
