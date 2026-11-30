'use strict';
const $ = selector => document.querySelector(selector);
const regions = ['全部', '亚洲', '欧洲', '非洲', '北美洲', '南美洲', '大洋洲'];
const state = { countries: [], region: '全部', query: '', sort: 'curated', onlyFavorites: false, limit: 12, current: null };
let favorites = new Set();
try { favorites = new Set(JSON.parse(localStorage.getItem('echoes-favorites') || '[]')); } catch { /* Browsing remains available when storage is disabled. */ }
const escapeHTML = text => String(text ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
const h = escapeHTML;
const cardDates = { kp:'1947 · 词曲选定', cn:'1949 · 成为代国歌', jp:'1999 · 法律确立', in:'1950 · 正式采用', kr:'1948 · 官方使用', id:'1945 · 独立时采用', sg:'1965 · 独立后沿用', au:'1984 · 正式确立', nz:'1977 · 双国歌之一', fr:'1795 · 首次采用', de:'1991 · 统一后确认', gb:'19 世纪初 · 惯例形成', it:'2017 · 法律确认', es:'1997 · 现行规范', nl:'1932 · 正式采用', us:'1931 · 正式采用', ca:'1980 · 正式采用', mx:'1943 · 官方定版', br:'1890 · 确认曲调', ar:'1813 · 正式采用', cl:'1847 · 更新歌词', za:'1997 · 合并版本', ke:'1963 · 独立时采用', ng:'2024 · 恢复使用', eg:'1979 · 正式采用' };
const playIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13l11-6.5z"/></svg>';
let toastTimer;
function toast(message) { $('#toast').textContent = message; $('#toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 2500); }
function updateFavoriteCount() { $('#favorite-count').textContent = favorites.size; }
function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
  try { localStorage.setItem('echoes-favorites', JSON.stringify([...favorites])); } catch { toast('已在本次浏览中收藏；浏览器暂不允许保存到本地。'); }
  updateFavoriteCount();
  const button = document.querySelector('.dialog-favorite');
  if (button && state.current === id) { button.setAttribute('aria-pressed', favorites.has(id)); button.textContent = favorites.has(id) ? '♥ 已加入我的收藏' : '♡ 收藏这段旋律'; }
  renderGrid();
}
function filteredCountries() {
  const query = state.query.trim().toLocaleLowerCase();
  let countries = state.countries.filter(country => (state.region === '全部' || country.region === state.region) && (!state.onlyFavorites || favorites.has(country.id)) && (!query || [country.country, country.english, country.id, country.title, country.originalTitle, ...(country.aliases || []), country.summary, country.storyTitle, country.theme, country.language, country.composer, country.lyricist, ...country.story, ...(country.details || []).flatMap(section => [section.title, ...section.paragraphs]), country.lyrics?.text, ...(country.lyrics?.meaning || [])].join(' ').toLocaleLowerCase().includes(query)));
  if (state.sort === 'year') countries.sort((a,b) => a.year - b.year);
  if (state.sort === 'name') countries.sort((a,b) => a.english.localeCompare(b.english));
  return countries;
}
function renderRegions() {
  $('#region-filters').innerHTML = regions.map(region => `<button data-region="${region}" aria-pressed="${state.region === region}">${region}<span>${region === '全部' ? state.countries.length : state.countries.filter(country => country.region === region).length}</span></button>`).join('');
}
function renderGrid() {
  const countries = filteredCountries();
  $('#results-count').textContent = `${state.onlyFavorites ? '我的收藏 · ' : ''}${countries.length} 段旋律`;
  $('#favorites-filter').setAttribute('aria-pressed', state.onlyFavorites);
  $('#country-grid').innerHTML = countries.slice(0, state.limit).map(country => `<article class="country-card">
    <div class="card-top"><span class="country-flag" aria-hidden="true">${country.flag}</span><div class="card-country">${h(country.country)}<span>${h(country.english)}</span></div><span class="card-region">${country.region}</span></div>
    <button class="card-title" data-country="${country.id}" aria-label="阅读${h(country.country)}《${h(country.title)}》的故事"><h3>${h(country.title)}</h3></button>
    <p class="card-original" title="${h(country.originalTitle)}">${h(country.originalTitle)}</p><p class="card-summary">${h(country.summary)}</p>
    <div class="card-bottom"><span class="card-year">${h(country.cardDate || cardDates[country.id] || country.adopted)}</span><div class="card-actions"><button class="bookmark" data-favorite="${country.id}" aria-label="${favorites.has(country.id) ? '取消收藏' : '收藏'}${h(country.country)}国歌" aria-pressed="${favorites.has(country.id)}">${favorites.has(country.id) ? '♥' : '♡'}</button><button class="card-play" data-play="${country.id}" aria-label="聆听${h(country.country)}国歌">${playIcon}</button></div></div>
  </article>`).join('');
  $('#country-grid').setAttribute('aria-busy', 'false');
  $('#empty-state').hidden = countries.length > 0;
  $('#empty-title').textContent = state.onlyFavorites && !favorites.size ? '收藏夹，等你放进第一段旋律' : '还没有找到这段旋律';
  $('#empty-description').textContent = state.onlyFavorites && !favorites.size ? '点亮国歌卡片上的爱心，把想再听的旋律留在这里。' : '换个关键词，或去另一片大陆看看。';
  $('#load-more').hidden = countries.length <= state.limit;
  $('#load-more').innerHTML = `继续翻阅 · 还有 ${Math.max(0,countries.length - state.limit)} 首 <span aria-hidden="true">↓</span>`;
}
const readingTabs = [['story', '背景故事'], ['lyrics', '歌词与释义'], ['timeline', '时间线'], ['sources', '参考资料']];
function paragraphHTML(paragraphs) { return paragraphs.map(text => `<p class="story-paragraph">${h(text)}</p>`).join(''); }
function readingHTML(country) {
  const lyrics = country.lyrics;
  const sections = country.details || [{ title: country.storyTitle, paragraphs: country.story }];
  const sourceLink = source => `<a href="${h(source.url)}" target="_blank" rel="noopener noreferrer">${h(source.title)} ↗</a>`;
  const facts = `<dl class="facts"><div><dt>采用与沿革</dt><dd>${h(country.adopted)}</dd></div><div><dt>演唱语言</dt><dd>${h(country.language)}</dd></div><div><dt>作曲</dt><dd>${h(country.composer)}</dd></div><div><dt>作词</dt><dd>${h(country.lyricist)}</dd></div></dl>`;
  const lyricsHTML = lyrics ? `<div class="lyrics-heading"><span class="reading-kicker">WORDS & MEANING</span><h3>${lyrics.status === 'none' ? '没有官方歌词的国歌' : '歌词原文'}</h3><p class="lyrics-version">${h(lyrics.label)}${lyrics.status === 'none' ? '' : ' · ' + h(lyrics.language)}</p></div>
    ${lyrics.text ? `<div class="lyrics-sheet" dir="auto">${h(lyrics.text)}</div>` : ''}
    <p class="version-note">${h(lyrics.note)}</p>
    <a class="lyrics-source" href="${h(lyrics.source.url)}" target="_blank" rel="noopener noreferrer">${lyrics.status === 'none' ? '查看官方国歌说明' : '查看完整歌词来源'} ↗</a>
    <h3>${lyrics.status === 'none' ? '如何理解这段旋律' : '歌词在唱什么'}</h3>${paragraphHTML(lyrics.meaning)}
    <details class="lyrics-rights"><summary>版本与收录说明</summary><p>${h(lyrics.rightsNote)}</p>${lyrics.rightsSource ? sourceLink(lyrics.rightsSource) : ''}</details>` : `<p class="story-paragraph">歌词资料请参阅来源页面。</p>`;
  const panels = {
    story: facts + sections.map((section, index) => `<section class="story-chapter"><p class="chapter-number">${String(index + 1).padStart(2, '0')} / BEHIND THE ANTHEM</p><h3>${h(section.title)}</h3>${paragraphHTML(section.paragraphs)}</section>`).join(''),
    lyrics: lyricsHTML,
    timeline: `<p class="reading-kicker">MOMENTS THAT SHAPED THE SONG</p><h3>旋律的时间线</h3><p class="version-note">创作、首次采用与版本修订，是不同的历史节点。</p><ol class="timeline">${country.timeline.map(event => `<li><strong>${h(event.year)}</strong><span>${h(event.event)}</span></li>`).join('')}</ol>`,
    sources: `<p class="reading-kicker">READ FURTHER</p><h3>继续读下去</h3><p class="version-note">背景、版本与歌词依据以下公开资料整理；中文释义为本站的内容解读。</p><ol class="reading-sources">${country.sources.map(source => `<li>${sourceLink(source)}</li>`).join('')}</ol>`
  };
  return `<div class="reading-tabs" id="reading-tabs" role="tablist" aria-label="国歌详细资料">${readingTabs.map(([id, label], index) => `<button id="reading-tab-${id}" data-reading-tab="${id}" role="tab" aria-controls="reading-panel-${id}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${label}</button>`).join('')}</div>
    ${readingTabs.map(([id], index) => `<section class="reading-panel" id="reading-panel-${id}" role="tabpanel" aria-labelledby="reading-tab-${id}" tabindex="0" ${index ? 'hidden' : ''}>${panels[id]}</section>`).join('')}`;
}
function selectReadingTab(id, focus = false) {
  if (!readingTabs.some(([name]) => name === id)) return;
  readingTabs.forEach(([name]) => {
    const tab = $(`#reading-tab-${name}`);
    tab.setAttribute('aria-selected', name === id);
    tab.tabIndex = name === id ? 0 : -1;
    $(`#reading-panel-${name}`).hidden = name !== id;
  });
  $('#country-dialog').scrollTop = 0;
  if (focus) $(`#reading-tab-${id}`).focus({ preventScroll: true });
}
function openCountry(id, play = false) {
  const country = state.countries.find(item => item.id === id);
  if (!country) { toast('图鉴正在加载，请稍后再试。'); return; }
  document.querySelector('audio')?.pause();
  state.current = id;
  const recording = country.audio;
  $('#dialog-content').innerHTML = `<div class="dialog-layout"><div class="dialog-main">
    <div class="dialog-country"><span class="country-flag" aria-hidden="true">${country.flag}</span><div><strong>${h(country.country)}</strong><small>${h(country.english)} / ${country.region}</small></div></div>
    <h2 id="dialog-title">${h(country.title)}</h2><p class="dialog-original">${h(country.originalTitle)}</p>
    ${readingHTML(country)}
    </div><aside class="listen-panel" aria-label="国歌聆听"><p class="listen-label">PRESS PLAY, MEET THE WORLD</p><div class="mini-record" aria-hidden="true"><div class="mini-record-center">${country.flag}</div></div><p class="listen-country">${h(country.country)}</p><p class="listen-title">${h(recording?.title || country.title)}</p>
    ${recording ? `<audio class="audio-element" controls preload="none" aria-label="${h(country.title)}录音" src="${h(recording.url)}"></audio><p id="audio-status" class="audio-note" hidden></p>` : '<p class="audio-note">前往录音来源页，聆听这段旋律。</p>'}
    <a class="listen-external" href="${h(country.listenUrl)}" target="_blank" rel="noopener noreferrer">${recording ? '在来源页聆听' : '聆听国歌'} ↗</a>
    <details class="audio-details"><summary>录音来源与说明</summary>${recording ? `<p class="audio-credit">${h(recording.credit)}<br>${h(recording.license)}${recording.licenseUrl ? `<br><a href="${h(recording.licenseUrl)}" target="_blank" rel="noopener noreferrer">查看许可条款 ↗</a>` : ''}<br><a href="${h(recording.source)}" target="_blank" rel="noopener noreferrer">录音来源与使用说明 ↗</a></p>` : '<p class="audio-credit">外部录音的版本、可用性与使用说明<br>以来源网站为准。</p>'}</details>
    <button class="dialog-favorite" data-favorite="${id}" aria-pressed="${favorites.has(id)}">${favorites.has(id) ? '♥ 已加入我的收藏' : '♡ 收藏这段旋律'}</button><button class="random-in-dialog" data-random>再偶遇一个国家 ↗</button></aside></div>`;
  const dialog = $('#country-dialog');
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  document.body.classList.add('dialog-open');
  const audio = document.querySelector('audio');
  if (audio) {
    audio.addEventListener('play', () => $('.mini-record')?.classList.add('is-playing'));
    ['pause', 'ended'].forEach(event => audio.addEventListener(event, () => $('.mini-record')?.classList.remove('is-playing')));
    audio.addEventListener('error', () => { const status = $('#audio-status'); if(status) { status.hidden = false; status.textContent = '这份录音暂时无法加载，请使用下方来源页。'; } });
    if (play) audio.play().catch(() => { const status = $('#audio-status'); if(status && !audio.error) { status.hidden = false; status.textContent = '点击播放器，即可开始聆听。'; } });
  }
}
function clearFilters() { state.region='全部'; state.query=''; state.onlyFavorites=false; state.limit=12; $('#search').value=''; renderRegions(); renderGrid(); }
document.addEventListener('click', event => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.favorite) toggleFavorite(target.dataset.favorite);
  else if (target.dataset.readingTab) selectReadingTab(target.dataset.readingTab);
  else if (target.dataset.country) openCountry(target.dataset.country);
  else if (target.dataset.play) openCountry(target.dataset.play, true);
  else if (target.hasAttribute('data-random')) {
    const options=state.countries.filter(country => country.id !== state.current);
    if(options.length) openCountry(options[Math.floor(Math.random()*options.length)].id);
  } else if (target.dataset.region) { state.region=target.dataset.region; state.limit=12; renderRegions(); renderGrid(); }
});
$('#search').addEventListener('input', event => { state.query=event.target.value; state.limit=12; renderGrid(); });
$('#sort').addEventListener('change', event => { state.sort=event.target.value; renderGrid(); });
$('#favorites-filter').addEventListener('click', () => { state.onlyFavorites=!state.onlyFavorites; state.limit=12; renderGrid(); });
$('#nav-favorites').addEventListener('click', () => { clearFilters(); state.onlyFavorites=true; renderGrid(); $('#collection').scrollIntoView({behavior:'smooth'}); });
$('#load-more').addEventListener('click', () => { const oldCount=Math.min(state.limit,filteredCountries().length); state.limit+=12; renderGrid(); document.querySelectorAll('.card-title')[oldCount]?.focus({preventScroll:true}); });
$('#clear-filters').addEventListener('click',clearFilters);
$('#dialog-close').addEventListener('click', () => $('#country-dialog').close());
$('#country-dialog').addEventListener('close', () => { document.querySelector('audio')?.pause(); document.body.classList.remove('dialog-open'); });
$('#country-dialog').addEventListener('click', event => { if(event.target === $('#country-dialog')) { const box=event.target.getBoundingClientRect(); if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) event.target.close(); } });
document.addEventListener('keydown', event => {
  if(event.key === '/' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName) && !$('#country-dialog').open) { event.preventDefault(); $('#search').focus(); }
  const tab = event.target.closest('[data-reading-tab]');
  if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const current = readingTabs.findIndex(([id]) => id === tab.dataset.readingTab);
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? readingTabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + readingTabs.length) % readingTabs.length;
  selectReadingTab(readingTabs[next][0], true);
});
async function init() {
  updateFavoriteCount();
  try {
    if (Array.isArray(window.ECHOES_COUNTRIES)) {
      state.countries = window.ECHOES_COUNTRIES;
    } else {
      const response = await fetch('countries.json');
      if(!response.ok) throw new Error('Collection unavailable');
      state.countries = await response.json();
    }
    document.querySelectorAll('[data-country-count]').forEach(element => { element.textContent = state.countries.length; });
    favorites = new Set([...favorites].filter(id => state.countries.some(country => country.id === id)));
    updateFavoriteCount(); renderRegions(); renderGrid();
  } catch {
    $('#country-grid').innerHTML='<div class="loading-state">图鉴暂时没有加载成功。<br><button id="retry-load" class="text-button">重新加载 ↗</button></div>';
    $('#country-grid').setAttribute('aria-busy','false'); $('#results-count').textContent=''; $('#retry-load').addEventListener('click',init);
  }
}
init();
