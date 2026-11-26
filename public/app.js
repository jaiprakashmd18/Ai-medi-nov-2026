const byId = id => document.getElementById(id);
const canvas = byId('canvas');
const status = message => { byId('status').textContent = message; };
let source, name, page = 1, count = 1, busy = false, tab = 'explanation', passcode = '';
let results = new Map(), answers = new Map();
const key = () => page + ':' + byId('detail').value;
const sample = {
  explanation: 'A nerve impulse opens voltage-gated calcium channels at the presynaptic terminal. Calcium enters and triggers synaptic vesicles to fuse with the membrane. This releases neurotransmitter into the synaptic cleft. The transmitter crosses the gap and binds receptors on the postsynaptic cell.',
  notes: 'Presynaptic depolarization opens calcium channels.\nCalcium entry triggers vesicle fusion.\nNeurotransmitter crosses the synaptic cleft.\nPostsynaptic receptors detect the signal.',
  context: 'The response can be excitatory or inhibitory, depending on the receptor and the ions it affects.',
  uncertainty: '',
  labels: [{ name: 'Synaptic vesicle', x: 35, y: 43 }, { name: 'Synaptic cleft', x: 76, y: 68 }, { name: 'Postsynaptic membrane', x: 53, y: 78 }],
  steps: ['Impulse arrives', 'Calcium enters', 'Vesicles fuse', 'Transmitter binds receptors']
};

function add(parent, tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

function report(parent, result, showNotes, showAll = false) {
  if (!showNotes || showAll) {
    add(parent, 'h3', 'Explanation');
    add(parent, 'p', result.explanation);
    if (result.steps.length) {
      add(parent, 'h4', 'Simplified illustration');
      const flow = add(parent, 'ol', '', 'flow');
      result.steps.forEach(step => add(flow, 'li', step));
    }
    if (result.context) {
      add(parent, 'h4', 'Additional teaching context');
      add(parent, 'p', result.context);
    }
  }
  if (showNotes || showAll) {
    add(parent, 'h3', 'Revision notes');
    const list = add(parent, 'ul', '');
    result.notes.split('\n').filter(line => line.trim())
      .forEach(line => add(list, 'li', line.replace(/^\s*(?:[-•]\s*|\d+[.)]\s*)/, '')));
  }
  if (result.uncertainty) {
    add(parent, 'h4', 'Unclear on this slide');
    add(parent, 'p', result.uncertainty);
  }
}

function update() {
  const result = results.get(key());
  byId('workspace').hidden = !source;
  byId('empty').hidden = !!source;
  byId('filename').textContent = name || '';
  byId('page').textContent = page + ' / ' + count;
  byId('prev').disabled = busy || page === 1;
  byId('next').disabled = busy || page === count;
  for (const id of ['upload', 'sample', 'detail', 'generate', 'send']) byId(id).disabled = busy;
  byId('generate').hidden = source === 'sample';
  byId('ask').hidden = source === 'sample';
  byId('print').disabled = busy || !results.size;
  for (const view of ['explanation', 'notes']) byId(view).setAttribute('aria-pressed', String(tab === view));
  byId('result').replaceChildren();
  byId('answers').replaceChildren();
  byId('labels').replaceChildren();
  if (result) {
    report(byId('result'), result, tab === 'notes');
    result.labels.forEach((label, index) => {
      const marker = add(byId('labels'), 'span', index + 1, 'marker');
      marker.style.left = label.x + '%';
      marker.style.top = label.y + '%';
      marker.title = label.name;
    });
    if (result.labels.length && tab === 'explanation') {
      const legend = add(byId('result'), 'ol', '', 'legend');
      result.labels.forEach(label => add(legend, 'li', label.name));
    }
  } else if (source) {
    add(byId('result'), 'p', 'Select Explain slide to generate your walkthrough and revision notes.');
  }
  for (const item of answers.get(page) || []) {
    add(byId('answers'), 'h4', item.question);
    add(byId('answers'), 'p', item.answer);
  }
}

async function run(task) {
  if (busy) return;
  busy = true;
  update();
  try {
    await task();
    status('');
  } catch (error) {
    status(error.message || 'Something went wrong.');
  } finally {
    busy = false;
    update();
  }
}

async function render(pdfOrImage, number, target) {
  if (pdfOrImage.getPage) {
    const slide = await pdfOrImage.getPage(number);
    const base = slide.getViewport({ scale: 1 });
    const viewport = slide.getViewport({ scale: 1900 / Math.max(base.width, base.height) });
    target.width = Math.ceil(viewport.width);
    target.height = Math.ceil(viewport.height);
    await slide.render({ canvas: target, viewport }).promise;
    return;
  }
  const scale = Math.min(1, 1900 / Math.max(pdfOrImage.width, pdfOrImage.height));
  target.width = Math.max(1, Math.round(pdfOrImage.width * scale));
  target.height = Math.max(1, Math.round(pdfOrImage.height * scale));
  const ctx = target.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(pdfOrImage, 0, 0, target.width, target.height);
}

function copySlide(rendered) {
  canvas.width = rendered.width;
  canvas.height = rendered.height;
  canvas.getContext('2d').drawImage(rendered, 0, 0);
}

function replaceSource(next, filename, rendered) {
  if (source && source !== 'sample') {
    if (source.destroy) void source.destroy().catch(() => {});
    else source.close();
  }
  source = next;
  name = filename;
  count = next.numPages || 1;
  page = 1;
  results = new Map();
  answers = new Map();
  byId('question').value = '';
  byId('zoom').value = 100;
  byId('visual').style.width = '100%';
  copySlide(rendered);
}

byId('upload').onchange = event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  void run(async () => {
    status('Opening lecture…');
    if (file.size > 100 * 1024 * 1024) throw new Error('Choose a file under 100 MB.');
    let next;
    try {
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const pdf = await import('/vendor/pdf.mjs');
        pdf.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.mjs';
        next = await pdf.getDocument({
          data: await file.arrayBuffer(), cMapUrl: '/vendor/cmaps/', cMapPacked: true,
          standardFontDataUrl: '/vendor/standard_fonts/', wasmUrl: '/vendor/wasm/'
        }).promise;
      } else {
        next = await createImageBitmap(file);
      }
      const rendered = document.createElement('canvas');
      await render(next, 1, rendered);
      replaceSource(next, file.name, rendered);
    } catch {
      if (next?.destroy) await next.destroy().catch(() => {});
      else next?.close();
      throw new Error('Could not open that file. Try an unlocked PDF or a JPG, PNG, or WebP image.');
    }
  });
};

function sampleSlide() {
  const rendered = document.createElement('canvas');
  rendered.width = 1000;
  rendered.height = 620;
  const ctx = rendered.getContext('2d');
  ctx.fillStyle = '#fffaf1';
  ctx.fillRect(0, 0, 1000, 620);
  ctx.fillStyle = '#152d29';
  ctx.font = 'bold 47px Georgia';
  ctx.fillText('Chemical synaptic transmission', 55, 83);
  ctx.fillStyle = '#b4dfd2';
  ctx.beginPath();
  ctx.roundRect(150, 145, 700, 235, 65);
  ctx.fill();
  ctx.fillStyle = '#27695c';
  for (const [x, y] of [[350, 265], [470, 285], [592, 240], [674, 301]]) {
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c68447';
  for (const [x, y] of [[439, 400], [481, 420], [510, 397], [550, 432], [585, 410]]) {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e4bb83';
  ctx.beginPath();
  ctx.roundRect(130, 475, 740, 70, 25);
  ctx.fill();
  return rendered;
}

byId('sample').onclick = () => run(async () => {
  replaceSource('sample', 'Sample · Synaptic transmission', sampleSlide());
  for (const detail of ['short', 'detailed']) results.set('1:' + detail, sample);
  tab = 'explanation';
});

for (const [id, offset] of [['prev', -1], ['next', 1]]) {
  byId(id).onclick = () => run(async () => {
    const rendered = document.createElement('canvas');
    await render(source, page + offset, rendered);
    page += offset;
    copySlide(rendered);
  });
}

async function study(question = '') {
  if (!passcode) {
    byId('dialog').showModal();
    throw new Error('Enter your study passcode, then retry.');
  }
  const response = await fetch('/api/study', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + passcode },
    body: JSON.stringify({ image: canvas.toDataURL('image/jpeg', 0.88).split(',')[1],
      detail: byId('detail').value, page, question })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Live AI is unavailable. Open the app through Vercel or Vercel Dev.');
  return data;
}

byId('generate').onclick = () => run(async () => {
  status('Gemini is reading the slide. Claude will review the explanation and notes.');
  results.set(key(), await study());
  tab = 'explanation';
});

byId('ask').onsubmit = event => {
  event.preventDefault();
  void run(async () => {
    const question = byId('question').value.trim();
    if (!question) return;
    status('Claude is reviewing the slide and your question…');
    const { answer } = await study(question);
    answers.set(page, [...(answers.get(page) || []), { question, answer }]);
    byId('question').value = '';
  });
};

byId('settings').onclick = () => byId('dialog').showModal();
byId('dialog').onclose = () => {
  if (byId('dialog').returnValue === 'save') passcode = byId('passcode').value.trim();
  byId('dialog').returnValue = '';
  byId('passcode').value = '';
};
byId('zoom').oninput = event => { byId('visual').style.width = event.target.value + '%'; };
byId('overlay').onchange = event => { byId('labels').hidden = !event.target.checked; };
byId('detail').onchange = update;
for (const view of ['explanation', 'notes']) byId(view).onclick = () => { tab = view; update(); };

byId('print').onclick = () => run(async () => {
  const output = byId('printout');
  output.replaceChildren();
  add(output, 'h1', name);
  const slides = [...new Set([...results.keys()].map(entry => Number(entry.split(':')[0])))].sort((a, b) => a - b);
  for (const number of slides) {
    const section = add(output, 'section', '', 'printed-slide');
    add(section, 'h2', 'Slide ' + number);
    const rendered = source === 'sample' ? sampleSlide() : document.createElement('canvas');
    if (source !== 'sample') await render(source, number, rendered);
    section.append(rendered);
    const detail = byId('detail').value;
    report(section, results.get(number + ':' + detail) || results.get(number + ':' + (detail === 'short' ? 'detailed' : 'short')), false, true);
  }
  window.print();
});
