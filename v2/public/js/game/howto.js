// « Comment ça se joue » — pour ceux qui découvrent la Pyramide à table.
const t = (k) => (window.t ? window.t(k) : k);

export function howtoHTML(mode) {
  const keys = mode === 'oral'
    ? ['how.deal', 'how.memorize', 'how.oral.pyramid', 'how.oral.liar']
    : ['how.deal', 'how.memorize', 'how.classic.pyramid', 'how.classic.liar', 'how.classic.end'];
  return `<ol class="install-steps">${keys.map((k) => `<li data-i18n="${k}">${t(k)}</li>`).join('')}</ol>`;
}
