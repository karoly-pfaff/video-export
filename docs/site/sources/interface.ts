function requiredElement(identifier: string): HTMLElement {
  const element = document.getElementById(identifier);
  if (!element) throw Error('Missing documentation element: ' + identifier);
  return element;
}

function initializeDocumentation(): void {
  requiredElement('theme-toggle').addEventListener('click', toggleTheme);
  requiredElement('api-search').addEventListener('input', filterReference);
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]'))
    button.addEventListener('click', () => {
      void copySnippet(button);
    });
  requiredElement('request-planner').addEventListener('input', updatePlanner);
  updatePlanner();
}

function toggleTheme(): void {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  requiredElement('theme-toggle').setAttribute('aria-pressed', String(dark));
  requiredElement('theme-toggle').textContent = dark ? 'Light theme' : 'Dark theme';
}

function filterReference(): void {
  const input = requiredElement('api-search');
  if (!(input instanceof HTMLInputElement)) return;
  const query = input.value.trim().toLowerCase();
  let visible = 0;
  for (const entry of document.querySelectorAll<HTMLElement>('[data-api-symbol]')) {
    entry.hidden = !entry.textContent.toLowerCase().includes(query);
    if (!entry.hidden) visible++;
  }
  requiredElement('api-search-status').textContent = 'Matching API entries: ' + String(visible);
}

async function copySnippet(button: HTMLButtonElement): Promise<void> {
  const text = button.parentElement?.querySelector('code')?.textContent;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    button.replaceChildren('Copied');
  } catch {
    button.replaceChildren('Select text to copy');
  }
}

function plannerValue(identifier: string): string {
  const element = requiredElement(identifier);
  if (!(element instanceof HTMLSelectElement)) throw Error('Invalid planner control');
  return element.value;
}

function updatePlanner(): void {
  const [width, height] = plannerValue('planner-size').split('x').map(Number);
  const [numerator, denominator] = plannerValue('planner-rate').split('/').map(Number);
  const frameCount = Math.round((Number(numerator) / Number(denominator)) * 10);
  const settings = {
    width,
    height,
    frameCount,
    frameRate: { numerator, denominator },
    encoding: {
      version: 'h264-aac-v1',
      quality: plannerValue('planner-quality'),
      speed: plannerValue('planner-speed'),
      mode: plannerValue('planner-mode'),
    },
    threads: 2,
  };
  requiredElement('planner-code').textContent =
    'const settings = ' + JSON.stringify(settings, null, 2) + ' as const;';
  requiredElement('planner-status').textContent =
    String(frameCount) +
    ' frames; actual duration ' +
    ((frameCount * Number(denominator)) / Number(numerator)).toFixed(3) +
    ' seconds. Supply tools, outputPath and a frame producer in your Node.js/Electron host.';
}

initializeDocumentation();
