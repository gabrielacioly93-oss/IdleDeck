const STORAGE = 'idledeck.desktop.v1';
const EXAMPLE = `async () => {
  const ESPERA_TROCA = 500;
  const normalBall = "Ultra Ball";
  const shinyBall = "Ultra Ball";
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  let ultimoRowShiny = null;
  async function tick() {
    try {
      const row = document.querySelector(".cap-row");
      if (!row) return;
      const throwBtn = row.querySelector(".cap-throw:not([disabled])");
      if (!throwBtn) return;
      const ehShiny = row.querySelector(".cap-name .cap-tier") !== null;
      const bolaAlvo = ehShiny ? shinyBall : normalBall;
      const chip = document.querySelector('.cap-chip[title="' + bolaAlvo + '"]');
      if (!chip) { console.warn('[Capture] Bola "' + bolaAlvo + '" não encontrada.'); return; }
      if (ehShiny) {
        if (ultimoRowShiny !== row) {
          const nome = row.querySelector(".cap-name")?.textContent.trim() || "";
          console.log("[Capture] Shiny detectado:", nome);
          ultimoRowShiny = row;
        }
      } else { ultimoRowShiny = null; }
      if (!chip.classList.contains("on")) { chip.click(); await sleep(ESPERA_TROCA); }
      throwBtn.click();
    } catch (e) { console.error("[Capture] Erro:", e); }
  }
  setInterval(tick, 100);
}`;
const saved = JSON.parse(localStorage.getItem(STORAGE) || 'null');
let tabs = saved?.tabs || [{ id: crypto.randomUUID(), name: 'Poke Idle World', url: 'https://poke.idleworld.online/play', code: EXAMPLE }];
tabs.forEach((tab, index) => {
  if (!tab.partition) tab.partition = index === 0 ? 'persist:idledeck' : 'persist:idledeck-' + tab.id;
  if (!Number.isFinite(Number(tab.zoom))) tab.zoom = 1;
});
let active = saved?.active || tabs[0].id;
let layoutCount = Math.max(1, Math.min(6, Number(saved?.layoutCount) || 1));
let layoutMode = saved?.layoutMode === 'row' ? 'row' : 'grid';
let economyMode = saved?.economyMode === true;
let cleanMode = saved?.cleanMode === true;
let fullscreenTabId = null;
const views = new Map();
const panes = new Map();
const paneBodies = new Map();
const $ = id => document.getElementById(id);
function persist() { localStorage.setItem(STORAGE, JSON.stringify({ tabs, active, layoutCount, layoutMode, economyMode, cleanMode })); }
function current() { return tabs.find(t => t.id === active); }
function getGameSettings(tab) {
  if (!tab.settings || typeof tab.settings !== 'object') tab.settings = { hiddenSelectors: [], hiddenSections: {}, ballSelector: 'auto', xpSelector: 'auto', captureAlerts: false };
  if (!Array.isArray(tab.settings.hiddenSelectors)) tab.settings.hiddenSelectors = [];
  if (!tab.settings.hiddenSections || typeof tab.settings.hiddenSections !== 'object') tab.settings.hiddenSections = {};
  for (const key of ['chat', 'xp', 'profile']) tab.settings.hiddenSections[key] = tab.settings.hiddenSections[key] === true;
  if (typeof tab.settings.ballSelector !== 'string') tab.settings.ballSelector = 'auto';
  if (typeof tab.settings.xpSelector !== 'string' || !tab.settings.xpSelector) tab.settings.xpSelector = 'auto';
  if (typeof tab.settings.captureAlerts !== 'boolean') tab.settings.captureAlerts = false;
  return tab.settings;
}
function showPaneStats(tab) {
  const pane = panes.get(tab.id); if (!pane) return;
  let stats = pane.querySelector('.pane-stats');
  if (!stats) { stats = document.createElement('div'); stats.className = 'pane-stats'; pane.querySelector('.panehead').appendChild(stats); }
  const balls = Number.isFinite(tab.stats?.balls) ? tab.stats.balls.toLocaleString('pt-BR') : '—';
  const hunt = tab.hunt;
  const elapsed = hunt?.startedAt ? Math.max(0, Math.floor((Date.now() - hunt.startedAt) / 1000)) : 0;
  const clock = elapsed ? [Math.floor(elapsed / 3600), Math.floor(elapsed % 3600 / 60), elapsed % 60].map(n => String(n).padStart(2, '0')).join(':') : 'aguardando XP';
  const gained = Math.max(0, Math.floor(hunt?.gainedXp || 0)).toLocaleString('pt-BR');
  stats.textContent = 'Pokébolas: ' + balls + '   ·   Hunt: ' + clock + '   ·   XP: +' + gained;
  stats.title = 'Total de pokébolas detectadas na página; o cronômetro inicia ao detectar ganho de XP.';
}
function applyHiddenSelectors(tab) {
  const view = views.get(tab.id); if (!view) return;
  const settings = getGameSettings(tab);
  const presets = {
    chat: ['#chat', '.chat-box', '[data-pgchat]', '[id*="chat" i]', '[class*="chat" i]', '[aria-label*="chat" i]'],
    xp: ['[id*="xp" i]', '[class*="xp" i]', '[id*="experience" i]', '[class*="experience" i]', '[aria-label*="experience" i]'],
    profile: ['[id*="profile" i]', '[class*="profile" i]', '[id*="account" i]', '[class*="account" i]', '[class*="trainer" i]']
  };
  const selectors = [...settings.hiddenSelectors, ...Object.keys(presets).filter(key => settings.hiddenSections[key]).flatMap(key => presets[key])];
  const code = `(()=>{let s=document.getElementById('idledeck-hidden-style');if(!s){s=document.createElement('style');s.id='idledeck-hidden-style';(document.head||document.documentElement).appendChild(s)}s.textContent=${JSON.stringify(selectors.map(x => `${x}{display:none!important}`).join('\n'))}})()`;
  view.executeJavaScript(code).catch(error => output('Não foi possível aplicar os elementos ocultos: ' + error.message, true));
}
function drawHiddenSelectors() {
  const tab = current(), list = $('hiddenSelectorList'); if (!tab || !list) return;
  list.replaceChildren();
  getGameSettings(tab).hiddenSelectors.forEach((selector, index) => {
    const chip = document.createElement('span'); chip.className = 'selector-chip';
    const text = document.createElement('span'); text.textContent = selector;
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.title = 'Mostrar novamente';
    remove.onclick = () => { getGameSettings(tab).hiddenSelectors.splice(index, 1); persist(); applyHiddenSelectors(tab); drawHiddenSelectors(); };
    chip.append(text, remove); list.appendChild(chip);
  });
  if (!list.childElementCount) { const empty = document.createElement('span'); empty.className = 'muted'; empty.textContent = 'Nenhum elemento oculto.'; list.appendChild(empty); }
}
function openGameSettings(tab = current()) {
  if (!tab) return;
  active = tab.id; render();
  const settings = getGameSettings(tab);
  $('hideChat').checked = settings.hiddenSections.chat;
  $('hideXp').checked = settings.hiddenSections.xp;
  $('hideProfile').checked = settings.hiddenSections.profile;
  $('ballSelector').value = settings.ballSelector || 'auto';
  $('xpSelector').value = settings.xpSelector || 'auto';
  drawHiddenSelectors(); $('gameSettings').showModal();
}
const PICK_PREFIX = 'IDLEDECK_PICK:';
let pickerDialogWasOpen = false;
function startElementPicker(mode) {
  const view = views.get(active); if (!view) { output('Abra o jogo desta aba antes de selecionar um elemento.', true); return; }
  pickerDialogWasOpen = $('gameSettings').open;
  if (pickerDialogWasOpen) $('gameSettings').close();
  const code = `(()=>{window.__idleDeckPickerCleanup?.();let oldCursor=document.documentElement.style.cursor;document.documentElement.style.cursor='crosshair';let previous=null;const selectorFor=el=>{if(el.id){const id='#'+CSS.escape(el.id);if(document.querySelectorAll(id).length===1)return id}const parts=[];let node=el;while(node&&node.nodeType===1&&node!==document.documentElement){let part=node.localName;if(node.id){part+='#'+CSS.escape(node.id);parts.unshift(part);break}const siblings=[...node.parentElement.children].filter(x=>x.localName===node.localName);if(siblings.length>1)part+=':nth-of-type('+(siblings.indexOf(node)+1)+')';parts.unshift(part);node=node.parentElement;const test=parts.join(' > ');try{if(document.querySelectorAll(test).length===1)break}catch{}}return parts.join(' > ')};const over=e=>{if(previous)previous.style.outline=previous.dataset.idleDeckOutline||'';previous=e.target;previous.dataset.idleDeckOutline=previous.style.outline;previous.style.outline='2px solid #4affcd'};const click=e=>{if(e.target===document.documentElement||e.target===document.body)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const payload={mode:${JSON.stringify(mode)},selector:selectorFor(e.target),preview:(e.target.innerText||e.target.textContent||'').trim().slice(0,90)};cleanup();console.log(${JSON.stringify(PICK_PREFIX)}+JSON.stringify(payload))};const key=e=>{if(e.key==='Escape'){cleanup();console.log(${JSON.stringify(PICK_PREFIX)}+JSON.stringify({mode:'cancel'}))}};function cleanup(){window.removeEventListener('click',click,true);window.removeEventListener('pointerover',over,true);window.removeEventListener('keydown',key,true);if(previous)previous.style.outline=previous.dataset.idleDeckOutline||'';document.documentElement.style.cursor=oldCursor;delete window.__idleDeckPickerCleanup}window.__idleDeckPickerCleanup=cleanup;window.addEventListener('click',click,true);window.addEventListener('pointerover',over,true);window.addEventListener('keydown',key,true)})()`;
  view.executeJavaScript(code).then(() => output('Seleção ativa: clique no elemento do jogo. Esc cancela.')).catch(error => output('Não foi possível iniciar a seleção: ' + error.message, true));
}
function handlePickedElement(message) {
  if (!message.startsWith(PICK_PREFIX)) return false;
  let picked; try { picked = JSON.parse(message.slice(PICK_PREFIX.length)); } catch { return true; }
  if (picked.mode === 'cancel') { output('Seleção cancelada.'); if (pickerDialogWasOpen) $('gameSettings').showModal(); pickerDialogWasOpen = false; return true; }
  const tab = current(); if (!tab) return true;
  const settings = getGameSettings(tab);
  if (picked.mode === 'hide') {
    if (!settings.hiddenSelectors.includes(picked.selector)) settings.hiddenSelectors.push(picked.selector);
    applyHiddenSelectors(tab); drawHiddenSelectors(); output('Elemento ocultado: ' + picked.selector);
  } else if (picked.mode === 'balls') {
    settings.ballSelector = picked.selector; $('ballSelector').value = picked.selector; output('Seletor das pokébolas definido: ' + picked.selector);
  } else if (picked.mode === 'xp') {
    settings.xpSelector = picked.selector; $('xpSelector').value = picked.selector; output('Seletor de XP definido: ' + picked.selector);
  }
  persist();
  if (pickerDialogWasOpen) { drawHiddenSelectors(); $('gameSettings').showModal(); }
  pickerDialogWasOpen = false;
  return true;
}
function parseDisplayedNumber(text) {
  const match = String(text || '').match(/\d[\d.,]*/);
  if (!match) return null;
  let value = match[0];
  if (value.includes('.') && value.includes(',')) value = value.lastIndexOf('.') > value.lastIndexOf(',') ? value.replace(/,/g, '') : value.replace(/\./g, '').replace(',', '.');
  else if (value.includes(',') && /,\d{3}$/.test(value)) value = value.replace(',', '');
  else if (value.includes('.') && /\.\d{3}$/.test(value)) value = value.replace('.', '');
  else value = value.replace(',', '.');
  const number = Number.parseFloat(value); return Number.isFinite(number) ? number : null;
}
const statsInProgress = new Set();
async function updateTabStats(tab) {
  const view = views.get(tab.id); if (!view || statsInProgress.has(tab.id)) return;
  const settings = getGameSettings(tab);
  const query = `(()=>{
    const parse=n=>{let s=String(n||'').trim().replace(/[^\\d.,kKmMbB]/g,'');const suffix=/[kKmMbB]$/.test(s)?s.slice(-1).toLowerCase():'';if(suffix)s=s.slice(0,-1);if(s.includes('.')&&s.includes(','))s=s.lastIndexOf('.')>s.lastIndexOf(',')?s.replace(/,/g,''):s.replace(/\\./g,'').replace(',','.');else if(s.includes(',')&&/,\\d{3}$/.test(s))s=s.replace(',','');else if(s.includes('.')&&/\\.\\d{3}$/.test(s))s=s.replace('.','');else s=s.replace(',','.');const v=Number.parseFloat(s);return Number.isFinite(v)?v*({k:1e3,m:1e6,b:1e9}[suffix]||1):null};
    const text=e=>{const visible=String(e.innerText||e.textContent||'').trim();const labels=[e.getAttribute('title'),e.getAttribute('aria-label'),e.getAttribute('alt')].filter(Boolean).filter(v=>!visible.toLowerCase().includes(v.toLowerCase()));return[visible,...labels].filter(Boolean).join(' ').trim()};
    const amount=e=>{for(const k of ['data-count','data-amount','data-quantity','data-total','aria-valuenow']){const raw=e.getAttribute(k);if(raw&&Number.isFinite(Number(raw)))return Number(raw)}return parse(text(e).match(/\\d[\\d.,]*[kKmMbB]?/)?.[0])};
    const ballRe=/pok[eé]\\s*balls?|pok[eé]bolas?|ultra\\s*balls?|great\\s*balls?|master\\s*balls?|safari\\s*balls?|heavy\\s*balls?|quick\\s*balls?|luxury\\s*balls?|net\\s*balls?|dusk\\s*balls?|timer\\s*balls?|premier\\s*balls?/i;
    let balls=null;try{const selector=${JSON.stringify(settings.ballSelector)};const nodes=selector&&selector!=='auto'?[...document.querySelectorAll(selector)]:[...document.querySelectorAll('.cap-chip')];if(nodes.length)balls=nodes.reduce((sum,e)=>sum+(amount(e)||0),0)}catch{}
    let autoBalls=0;const found=new Set();for(const el of document.querySelectorAll('[title],[aria-label],[alt],[data-item],button,[role="button"]')){if(!ballRe.test(text(el)))continue;let node=el;for(let i=0;i<4&&node;i++,node=node.parentElement){const raw=text(node);const nums=[...raw.matchAll(/\\d[\\d.,]*[kKmMbB]?/g)];if(nums.length&&raw.length<220){if(!found.has(node)){found.add(node);autoBalls+=nums.reduce((sum,m)=>sum+(parse(m[0])||0),0)}break}}}if(autoBalls>0)balls=Math.max(balls||0,autoBalls);if(balls===null&&autoBalls===0)balls=null;
    let xp=null;try{const selector=${JSON.stringify(settings.xpSelector)};if(selector&&selector!=='auto'){const e=document.querySelector(selector);if(e)xp=amount(e)}}catch{}
    if(xp===null){try{const candidates=[...document.querySelectorAll('[class*="xp" i],[id*="xp" i],[class*="experience" i],[id*="experience" i],[aria-label*="experience" i],[title*="experience" i]')].map(e=>({e,t:text(e)})).filter(x=>/(\\bxp\\b|\\bexp\\b|experience)/i.test(x.t)&&/\\d/.test(x.t)&&x.t.length<100).sort((a,b)=>a.t.length-b.t.length);if(candidates.length)xp=amount(candidates[0].e)}catch{}}
    if(xp===null){const m=(document.body.innerText||'').match(/(?:XP|EXP|experience)[^\\d]{0,16}(\\d[\\d.,]*[kKmMbB]?)/i);if(m)xp=parse(m[1])}
    return{balls,xp}
  })()`;
  statsInProgress.add(tab.id);
  try {
    const result = await view.executeJavaScript(query);
    if (!views.has(tab.id)) return;
    if (!tab.stats) tab.stats = {};
    tab.stats.balls = result?.balls;
    if (Number.isFinite(result?.xp)) {
      if (!tab.hunt) tab.hunt = { startedAt: null, lastXp: null, gainedXp: 0 };
      if (Number.isFinite(tab.hunt.lastXp)) {
        const delta = result.xp - tab.hunt.lastXp;
        if (delta > 0) { if (!tab.hunt.startedAt) tab.hunt.startedAt = Date.now(); tab.hunt.gainedXp = (tab.hunt.gainedXp || 0) + delta; persist(); }
      }
      tab.hunt.lastXp = result.xp;
    }
    showPaneStats(tab);
  } catch { /* página carregando ou seletor inválido */ }
  finally { statsInProgress.delete(tab.id); }
}
const ALERT_PREFIX = 'IDLEDECK_CAPTURE_ALERT:';
function updateCaptureMonitor(tab) {
  const view = views.get(tab.id); if (!view) return;
  const enabled = getGameSettings(tab).captureAlerts;
  const code = `(()=>{window.__idleDeckCaptureObserver?.disconnect();window.__idleDeckCaptureObserver=null;if(!${JSON.stringify(enabled)})return;const seen=window.__idleDeckCaptureSeen||(window.__idleDeckCaptureSeen=new Set());const scan=()=>{const rows=new Set(document.querySelectorAll('.cap-row,[data-capture-row],[class*="capture-row" i],[class*="catch-row" i],[data-testid*="capture" i]'));for(const node of document.querySelectorAll('[role="alert"],[aria-live],[class*="toast" i],[class*="notification" i]')){const t=(node.innerText||node.textContent||'').trim();if(/captur|caught|captured|shiny/i.test(t))rows.add(node)}for(const row of rows){const text=(row.innerText||row.textContent||'').trim();const name=(row.querySelector('.cap-name')?.textContent||'').trim()||text.split('\\n')[0].slice(0,80)||'Pokémon';const shiny=!!row.querySelector('.cap-name .cap-tier,.cap-tier,[data-tier*="shiny" i]')||/\\bshiny\\b|✨/i.test(text);const ivMatch=text.match(/\\b(?:total\\s*)?IV\\b[^\\d]{0,16}(\\d{3})\\b/i)||text.match(/\\bIV\\s*(\\d{3})\\b/i);const iv=ivMatch?Number(ivMatch[1]):null;const kind=shiny?'shiny':iv!==null&&iv>170?'iv':'';if(!kind)continue;const key=[name,kind,iv||''].join('|');if(seen.has(key))continue;seen.add(key);if(seen.size>300)seen.clear();console.log(${JSON.stringify(ALERT_PREFIX)}+JSON.stringify({kind,name,iv}))}};let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;setTimeout(()=>{queued=false;scan()},300)});window.__idleDeckCaptureObserver=observer;observer.observe(document.body||document.documentElement,{childList:true,subtree:true,characterData:true});scan()})()`;
  view.executeJavaScript(code).catch(error => output('Não foi possível iniciar o reconhecimento de capturas: ' + error.message, true));
}
function handleGameAlert(tab, message) {
  if (!message.startsWith(ALERT_PREFIX)) return false;
  let data; try { data = JSON.parse(message.slice(ALERT_PREFIX.length)); } catch { return true; }
  const shiny = data.kind === 'shiny';
  const title = shiny ? '✨ Pokémon shiny detectado' : 'Pokémon com IV alto detectado';
  const details = `${data.name || 'Pokémon'}${Number.isFinite(data.iv) ? ' · IV ' + data.iv : ''} · ${tab.name}`;
  output(title + ': ' + details);
  window.idledeck.notify({ title, body: details }).catch(() => {});
  return true;
}
function toggleCaptureAlerts(tab) {
  const settings = getGameSettings(tab); settings.captureAlerts = !settings.captureAlerts;
  persist(); updateCaptureMonitor(tab); render();
  output(settings.captureAlerts ? 'Reconhecimento de shiny e IV acima de 170 ativado para ' + tab.name + '.' : 'Alertas de captura desativados para ' + tab.name + '.');
}
function output(message, error = false) {
  const line = document.createElement('div');
  if (error) line.className = 'error';
  line.textContent = '[' + new Date().toLocaleTimeString() + '] ' + message;
  $('output').appendChild(line); $('output').scrollTop = $('output').scrollHeight;
}
function setAddressValue(value) { if (active) $('address').value = value || ''; }
function makePane(tab) {
  const pane = document.createElement('section');
  pane.className = 'gamepane';
  const header = document.createElement('div');
  header.className = 'panehead';
  const title = document.createElement('button');
  title.className = 'panetitle';
  title.title = 'Ativar esta aba para controles e console';
  title.textContent = tab.name;
  title.onclick = () => { active = tab.id; render(); };
  const settingsButton = document.createElement('button'); settingsButton.className = 'pane-action'; settingsButton.type = 'button'; settingsButton.textContent = '⚙'; settingsButton.title = 'Configurar interface e indicadores';
  settingsButton.onclick = () => openGameSettings(tab);
  const fullButton = document.createElement('button'); fullButton.className = 'pane-action fullscreen-btn'; fullButton.type = 'button'; fullButton.textContent = '⛶'; fullButton.title = 'Abrir este jogo em janela compacta (~800×600)';
  fullButton.onclick = () => fullscreenTabId === tab.id ? exitFullscreen() : enterFullscreen(tab.id);
  const alertsButton = document.createElement('button'); alertsButton.className = 'pane-action alerts-btn'; alertsButton.type = 'button'; alertsButton.textContent = '🔔'; alertsButton.title = 'Ativar reconhecimento de shiny e IV alto';
  alertsButton.onclick = () => toggleCaptureAlerts(tab);
  const stats = document.createElement('div'); stats.className = 'pane-stats';
  const body = document.createElement('div');
  body.className = 'panecontent';
  header.append(title, settingsButton, fullButton, alertsButton, stats); pane.append(header, body); $('browserarea').appendChild(pane);
  panes.set(tab.id, pane); paneBodies.set(tab.id, body);
  showPaneStats(tab);
  return pane;
}
function showPaneMessage(tab, heading, message, buttonLabel = '', action = null) {
  const body = paneBodies.get(tab.id);
  if (!body || views.has(tab.id)) return;
  body.replaceChildren();
  const card = document.createElement('div'); card.className = 'pane-message';
  const title = document.createElement('strong'); title.textContent = heading;
  const description = document.createElement('span'); description.textContent = message;
  card.append(title, description);
  if (buttonLabel && action) {
    const button = document.createElement('button'); button.className = 'primary'; button.textContent = buttonLabel; button.onclick = action; card.append(button);
  }
  body.appendChild(card);
}
function makeView(tab) {
  const pane = panes.get(tab.id) || makePane(tab);
  const body = paneBodies.get(tab.id);
  const title = pane.querySelector('.panetitle');
  const view = document.createElement('webview');
  view.className = 'gameview'; view.setAttribute('partition', tab.partition || ('persist:idledeck-' + tab.id));
  view.setAttribute('allowpopups', '');
  view.addEventListener('dom-ready', () => {
    try { view.setZoomFactor(tab.zoom || 1); } catch (error) { output('Não foi possível aplicar o zoom: ' + error.message, true); }
    applyHiddenSelectors(tab); updateTabStats(tab); updateCaptureMonitor(tab);
  });
  view.addEventListener('focus', () => { if (active !== tab.id) { active = tab.id; render(); } });
  view.src = tab.url;
  view.addEventListener('page-title-updated', e => { tab.name = e.title || tab.name; title.textContent = tab.name; persist(); drawTabs(); });
  view.addEventListener('did-navigate', e => { tab.url = e.url; persist(); if (active === tab.id) setAddressValue(e.url); if (/accounts[.]google[.]com/i.test(e.url)) output('O Google bloqueia o login dentro de navegador integrado. Use Navegador comum e continue o login no Chrome/Edge.', true); });
  view.addEventListener('did-navigate-in-page', e => { tab.url = e.url; persist(); if (active === tab.id) setAddressValue(e.url); });
  view.addEventListener('console-message', e => { if (handlePickedElement(e.message) || handleGameAlert(tab, e.message)) return; if (active === tab.id) output('[página] ' + e.message, e.level >= 2); });
  view.addEventListener('did-fail-load', e => { if (active === tab.id && e.errorCode !== -3) output('Falha ao carregar: ' + e.errorDescription, true); });
  body.replaceChildren(view);
  views.set(tab.id, view); return view;
}
function drawTabs() {
  const host = $('tabs'); host.replaceChildren();
  for (const tab of tabs) {
    const button = document.createElement('div'); button.className = 'tab' + (tab.id === active ? ' active' : '');
    const title = document.createElement('span'); title.className = 'tabname'; title.textContent = tab.name;
    const close = document.createElement('span'); close.className = 'tabx'; close.title = 'Fechar'; close.textContent = '×';
    button.append(title, close);
    button.onclick = e => { if (e.target === close) closeTab(tab.id); else { active = tab.id; render(); } };
    host.appendChild(button);
  }
}
function render() {
  const known = new Set(tabs.map(t => t.id));
  for (const [id] of panes) if (!known.has(id)) {
    views.get(id)?.remove(); panes.get(id)?.remove();
    views.delete(id); panes.delete(id); paneBodies.delete(id);
  }
  const activeIndex = tabs.findIndex(tab => tab.id === active);
  const ordered = activeIndex < 0 ? tabs : tabs.slice(activeIndex).concat(tabs.slice(0, activeIndex));
  const visible = ordered.slice(0, layoutCount);
  const visibleIds = new Set(visible.map(tab => tab.id));
  for (const tab of tabs) {
    if (!panes.has(tab.id)) makePane(tab);
    if (!tab.url) {
      const oldView = views.get(tab.id);
      if (oldView) { oldView.remove(); views.delete(tab.id); }
      showPaneMessage(tab, 'Nova aba', 'Abra um jogo por este endereço.', 'Usar esta aba', () => { active = tab.id; render(); $('address').focus(); });
    } else if (economyMode && !visibleIds.has(tab.id)) {
      const oldView = views.get(tab.id);
      if (oldView) { oldView.remove(); views.delete(tab.id); }
      showPaneMessage(tab, 'Modo econômico', 'Esta aba será recarregada quando entrar na grade. O jogo pode pausar enquanto isso.');
    } else if (!views.has(tab.id)) {
      makeView(tab);
    }
  }
  for (const [id, pane] of panes) {
    const isFocusPane = id === fullscreenTabId;
    pane.classList.toggle('visible', fullscreenTabId ? isFocusPane : visibleIds.has(id));
    pane.classList.toggle('focus-pane', isFocusPane);
    pane.classList.toggle('active', id === active);
    const fullButton = pane.querySelector('.fullscreen-btn');
    if (fullButton) { fullButton.textContent = isFocusPane ? '↙' : '⛶'; fullButton.title = isFocusPane ? 'Sair do modo foco e restaurar o tamanho anterior' : 'Abrir este jogo em janela compacta (~800×600)'; }
    const alertsButton = pane.querySelector('.alerts-btn');
    const tabForPane = tabs.find(item => item.id === id);
    if (alertsButton && tabForPane) {
      const enabled = getGameSettings(tabForPane).captureAlerts;
      alertsButton.classList.toggle('selected', enabled); alertsButton.setAttribute('aria-pressed', String(enabled));
      alertsButton.title = enabled ? 'Desativar reconhecimento de capturas' : 'Ativar reconhecimento de shiny e IV alto';
    }
  }
  const columns = layoutMode === 'row' ? Math.max(1, visible.length) : visible.length <= 2 ? Math.max(1, visible.length) : visible.length <= 4 ? 2 : 3;
  $('browserarea').style.setProperty('--grid-columns', String(columns));
  $('browserarea').style.setProperty('--grid-rows', String(Math.max(1, Math.ceil(visible.length / columns))));
  drawTabs();
  const tab = current();
  $('address').value = tab?.url || ''; $('script').value = tab?.code || '';
  $('context').textContent = tab?.url || 'Aguardando jogo';
  $('back').disabled = !views.has(active); $('forward').disabled = !views.has(active);
  $('layoutCount').value = String(layoutCount); $('layoutMode').value = layoutMode;
  $('economyMode').classList.toggle('selected', economyMode);
  $('economyMode').setAttribute('aria-pressed', String(economyMode));
  $('cleanToggle').textContent = cleanMode ? '▣ Sair tela limpa' : '▣ Tela limpa';
  document.body.classList.toggle('clean-mode', cleanMode);
  document.body.classList.toggle('focus-mode', fullscreenTabId !== null);
  $('exitClean').classList.toggle('hide', !cleanMode);
  $('zoomLabel').textContent = Math.round((tab?.zoom || 1) * 100) + '%';
  $('zoomOut').disabled = !views.has(active); $('zoomIn').disabled = !views.has(active); $('zoomReset').disabled = !views.has(active);
  persist();
}
function enterFullscreen(id) {
  if (!views.has(id)) { output('Abra um jogo nesta aba antes de colocá-lo em modo foco.', true); return; }
  fullscreenTabId = id; active = id; render(); window.idledeck.setFocusMode(true);
}
function exitFullscreen() {
  if (fullscreenTabId === null) return;
  fullscreenTabId = null; render(); window.idledeck.setFocusMode(false);
}
function newTab() { const id = crypto.randomUUID(); const tab = { id, name: 'Nova aba', url: '', code: '', partition: 'persist:idledeck-' + id }; tabs.push(tab); active = tab.id; render(); }
function closeTab(id) {
  if (fullscreenTabId === id) { fullscreenTabId = null; window.idledeck.setFocusMode(false); }
  if (tabs.length === 1) { tabs = [{ id: crypto.randomUUID(), name: 'Nova aba', url: '', code: '' }]; active = tabs[0].id; }
  else { tabs = tabs.filter(t => t.id !== id); if (active === id) active = tabs[Math.max(0, tabs.length - 1)].id; }
  render();
}
function normaliseUrl(text) {
  let value = text.trim(); if (!value) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value;
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}
function navigate() {
  const value = normaliseUrl($('address').value); if (value === null) { output('URL inválida. Use um endereço http:// ou https://.', true); return; }
  if (!value) return; const tab = current(); tab.url = value;
  if (tab.name === 'Nova aba') tab.name = new URL(value).hostname;
  const existingView = views.get(tab.id);
  if (existingView) existingView.src = value;
  render();
}
$('newtab').onclick = newTab; $('go').onclick = navigate;
$('layoutCount').addEventListener('change', () => { layoutCount = Math.max(1, Math.min(6, Number($('layoutCount').value) || 1)); render(); });
$('layoutMode').addEventListener('change', () => { layoutMode = $('layoutMode').value === 'row' ? 'row' : 'grid'; render(); });
$('economyMode').onclick = () => {
  economyMode = !economyMode;
  if (economyMode) output('Modo econômico: abas fora da grade são descarregadas e recarregadas quando selecionadas. O progresso local do jogo pode pausar.');
  else output('Modo econômico desligado: todas as abas abertas permanecem carregadas.');
  render();
};
$('cleanToggle').onclick = () => { cleanMode = !cleanMode; render(); };
$('exitClean').onclick = () => { cleanMode = false; render(); };
window.addEventListener('keydown', e => { if (e.key === 'Escape' && fullscreenTabId !== null) exitFullscreen(); });
$('pickHide').onclick = () => startElementPicker('hide');
$('pickBalls').onclick = () => startElementPicker('balls');
$('pickXp').onclick = () => startElementPicker('xp');
$('closeSettings').onclick = () => $('gameSettings').close();
$('resetHunt').onclick = () => {
  const tab = current(); if (!tab) return;
  tab.hunt = { startedAt: null, lastXp: tab.hunt?.lastXp ?? null, gainedXp: 0 };
  persist(); showPaneStats(tab); output('Contador de hunt zerado para ' + tab.name + '.');
};
$('saveSettings').onclick = () => {
  const tab = current(); if (!tab) return;
  const settings = getGameSettings(tab);
  settings.hiddenSections.chat = $('hideChat').checked;
  settings.hiddenSections.xp = $('hideXp').checked;
  settings.hiddenSections.profile = $('hideProfile').checked;
  settings.ballSelector = $('ballSelector').value.trim() || 'auto';
  settings.xpSelector = $('xpSelector').value.trim() || 'auto';
  persist(); applyHiddenSelectors(tab); updateTabStats(tab); $('gameSettings').close();
  output('Configurações salvas para ' + tab.name + '.');
};
function changeZoom(delta) {
  const tab = current(), view = views.get(active);
  if (!tab || !view) return;
  tab.zoom = Math.max(0.5, Math.min(2, Math.round(((tab.zoom || 1) + delta) * 10) / 10));
  try { view.setZoomFactor(tab.zoom); }
  catch (error) { output('Não foi possível alterar o zoom: ' + error.message, true); return; }
  $('zoomLabel').textContent = Math.round(tab.zoom * 100) + '%';
  persist();
}
$('zoomOut').onclick = () => changeZoom(-0.1);
$('zoomIn').onclick = () => changeZoom(0.1);
$('zoomReset').onclick = () => { const tab = current(); if (tab) { tab.zoom = 1; changeZoom(0); } };
$('openExternal').onclick = async () => {
  const tab = current();
  if (!tab?.url) { output('Abra um jogo antes de usar o navegador comum.', true); return; }
  const result = await window.idledeck.openExternal(tab.url);
  if (result.ok) output('Jogo aberto no navegador padrão. A sessão desse navegador é independente das abas do IdleDeck.');
  else output(result.message, true);
};
let updateReady = false;
let updateTimeout;
let updateReset;
function setUpdateButton(label, title = '') {
  $('checkUpdates').textContent = label;
  $('checkUpdates').title = title || label;
}
function resetUpdateButton(delay = 5000) {
  clearTimeout(updateReset);
  updateReset = setTimeout(() => {
    if (!updateReady) { setUpdateButton('⟳ Atualizações', 'Verificar atualizações'); $('checkUpdates').disabled = false; }
  }, delay);
}
async function checkUpdates() {
  if (updateReady) {
    $('checkUpdates').disabled = true;
    setUpdateButton('Reiniciando…', 'Fechando o IdleDeck para aplicar a atualização');
    output('Aplicando atualização e reiniciando o IdleDeck…');
    window.idledeck.installUpdate();
    return;
  }
  $('checkUpdates').disabled = true;
  setUpdateButton('Verificando…', 'Consultando GitHub Releases');
  output('Verificando atualizações…');
  clearTimeout(updateTimeout);
  updateTimeout = setTimeout(() => {
    $('checkUpdates').disabled = false;
    setUpdateButton('Tentar novamente', 'A verificação demorou mais que o esperado');
  }, 45000);
  let result;
  try { result = await window.idledeck.checkUpdates(); }
  catch (error) { result = { status: 'error', message: error?.message || String(error) }; }
  if (result.status === 'unconfigured') {
    clearTimeout(updateTimeout); $('checkUpdates').disabled = false;
    setUpdateButton('Sem configuração', 'O repositório de atualizações não está configurado');
    output('A verificação de atualizações funciona na versão instalada do IdleDeck.', true); resetUpdateButton();
  } else if (result.status === 'error') {
    clearTimeout(updateTimeout); $('checkUpdates').disabled = false;
    setUpdateButton('Falha ao verificar', result.message || 'Falha na verificação');
    output('Falha na atualização: ' + (result.message || 'Erro desconhecido'), true); resetUpdateButton();
  }
}
$('checkUpdates').onclick = checkUpdates;
window.idledeck.onUpdateStatus(data => {
  if (data.status === 'checking') return;
  if (data.status === 'available') {
    clearTimeout(updateTimeout); updateReady = false;
    setUpdateButton('Baixando ' + data.version + '…', 'Nova versão encontrada');
    output('Nova versão ' + data.version + ' encontrada; baixando…');
  }
  else if (data.status === 'downloading') {
    setUpdateButton('Baixando ' + data.percent + '%', 'Download da atualização');
  }
  else if (data.status === 'downloaded') {
    clearTimeout(updateTimeout); updateReady = false; $('checkUpdates').disabled = true;
    setUpdateButton('Aplicando ' + data.version + '…', 'O IdleDeck vai reiniciar automaticamente para concluir a atualização');
    output('Download concluído. O IdleDeck vai reiniciar e aplicar a versão ' + data.version + ' automaticamente.');
  } else if (data.status === 'current') {
    clearTimeout(updateTimeout); updateReady = false; $('checkUpdates').disabled = false;
    setUpdateButton('Atualizado ' + data.version, 'Você já está na versão mais recente');
    output('IdleDeck já está atualizado (' + data.version + ').'); resetUpdateButton();
  } else if (data.status === 'error') {
    clearTimeout(updateTimeout); updateReady = false; $('checkUpdates').disabled = false;
    setUpdateButton('Falha ao verificar', data.message || 'Falha na atualização');
    output('Falha na atualização: ' + (data.message || 'Erro desconhecido'), true); resetUpdateButton();
  }
});
window.idledeck.onPerformanceMetrics(data => {
  $('metrics').textContent = 'RAM ' + data.memoryMb + ' MB · CPU ' + Number(data.cpuPercent).toFixed(1) + '%';
  $('metrics').title = 'Soma da memória dos processos do IdleDeck; CPU normalizada pelo total de núcleos.';
});
$('address').addEventListener('keydown', e => { if (e.key === 'Enter') navigate(); });
$('back').onclick = () => views.get(active)?.goBack(); $('forward').onclick = () => views.get(active)?.goForward(); $('reload').onclick = () => views.get(active)?.reload();
$('script').addEventListener('input', () => { const tab = current(); if (tab) { tab.code = $('script').value; persist(); } });
$('save').onclick = () => { const tab = current(); if (tab) { tab.code = $('script').value; persist(); output('Código salvo para esta aba.'); } };
function normaliseScript(code) {
  const source = code.trim();
  // Aceita a função async sem parênteses de abertura, mas com o fechamento de IIFE: async () => { ... })();
  if (/^async\s*\(\s*\)\s*=>\s*\{/.test(source) && /\}\s*\)\s*\(\s*\)\s*;?$/.test(source)) {
    return source.replace(/\}\s*\)\s*\(\s*\)\s*;?$/, '}');
  }
  return source;
}
$('run').onclick = async () => {
  const view = views.get(active), code = $('script').value;
  if (!view) { output('Abra um jogo antes de executar código.', true); return; }
  if (!code.trim()) { output('Cole um código JavaScript primeiro.', true); return; }
  try {
    const source = normaliseScript(code);
    const task = `(async()=>{const src=${JSON.stringify(source)};let value;try{value=(0,eval)('('+src+')')}catch(e){const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;return await new AsyncFunction(src)()}if(typeof value==='function')return await value();return await value})()`;
    const result = await view.executeJavaScript(task);
    output(result === undefined ? 'Executado.' : (typeof result === 'string' ? result : JSON.stringify(result)));
  } catch (error) {
    const message = error?.message || String(error);
    output(/SyntaxError|Unexpected token|Invalid or unexpected token/i.test(message)
      ? 'Erro de sintaxe no código: ' + message
      : 'Falha ao executar código: ' + message, true);
  }
};
$('clear').onclick = () => $('output').replaceChildren();
$('collapse').onclick = () => { $('bottom').classList.toggle('closed'); $('collapse').textContent = $('bottom').classList.contains('closed') ? 'Mostrar' : 'Ocultar'; };
$('toggleConsole').onclick = () => $('bottom').classList.toggle('closed');
setInterval(() => { for (const tab of tabs) updateTabStats(tab); }, 3000);
render();




