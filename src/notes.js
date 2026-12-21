/* Dziennik prac jest niezależny od limitu 50 ostatnich korekt. */
(function(){
  const key = 'kcnc:workNotes';
  const form = $('#work-form'), historyBox = $('#work-history'), list = $('#work-list');
  const date = $('#work-date'), machine = $('#work-machine'), part = $('#work-part');
  const body = $('#work-text'), query = $('#work-search'), download = $('#work-download');
  const correction = $('#work-correction');
  let editing = null, notes = [];

  Object.keys(MACHINES).forEach(id => machine.add(new Option(MACHINES[id].name, id)));
  machine.add(new Option('Inna maszyna', 'other'));

  function today(){
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  }
  function heading(n){
    return n.date.split('-').reverse().join('.') + ' · ' + n.machine;
  }
  function asText(n){
    return [heading(n), n.part, n.text].filter(Boolean).join('\n');
  }
  function render(){
    const terms = query.value.toLowerCase().trim().split(/\s+/);
    list.replaceChildren();
    notes.filter(n => {
      const s = (asText(n) + ' ' + n.date).toLowerCase();
      return terms.every(term => s.includes(term));
    }).forEach(n => {
      const card = document.createElement('article');
      card.className = 'anscard';
      card.innerHTML = '<span class="lab">' + esc(heading(n)) + '</span>' +
        (n.part ? '<strong>' + esc(n.part) + '</strong>' : '') +
        '<p style="white-space:pre-wrap">' + esc(n.text) + '</p>' +
        '<div class="row"><button class="btn">Edytuj</button><button class="btn danger">Usuń</button></div>';
      card.querySelector('.btn').onclick = () => openForm(n);
      card.querySelector('.danger').onclick = () => {
        if (confirm('Usunąć wpis z ' + heading(n) + '?')) persist(notes.filter(item => item !== n));
      };
      list.append(card);
    });
    download.hidden = !notes.length;
    $('#work-count').textContent = !notes.length ? 'Dodaj pierwszy wpis, żeby zapamiętać wykonane prace i pomiary.' :
      !list.childElementCount ? 'Brak pasujących wpisów.' : 'Liczba wpisów: ' + list.childElementCount;
  }
  function read(){
    const data = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(data)) throw Error('Invalid notes');
    return data;
  }
  function refresh(){
    try { notes = read(); render(); }
    catch (_) { $('#work-count').textContent = 'Nie udało się odczytać dziennika.'; }
  }
  function persist(next){
    try {
      if (JSON.stringify(read()) !== JSON.stringify(notes)){
        refresh();
        toast('Dziennik zmienił się w innym oknie. Sprawdź wpisy przed zapisem.');
        return false;
      }
      next.sort((a,b) => b.date.localeCompare(a.date));
      localStorage.setItem(key, JSON.stringify(next));
      notes = next;
      return true;
    } catch (_) {
      toast('Nie zapisano zmian. Sprawdź wolne miejsce i dostęp do pamięci.');
      return false;
    } finally { render(); }
  }
  function lastCorrection(){
    return S.log.find(e => e.m === machine.value);
  }
  machine.onchange = () => { correction.hidden = !lastCorrection(); };
  correction.onclick = () => {
    const e = lastCorrection();
    if (!e) return;
    const axis = e.c === 'fanuc' ? (e.ax === 'R' ? 'D' : 'H') : (e.ax === 'R' ? 'ΔR' : 'ΔL');
    body.value += (body.value ? '\n' : '') + [new Date(e.t).toLocaleString('pl-PL'), e.tool,
      'pomiar ' + f3(e.meas) + ' mm', 'cel ' + f3(e.tgt) + ' mm', axis + ' ' + f3(e.delta,true) + ' mm'].filter(Boolean).join(' · ');
    correction.hidden = true;
  };
  function openForm(n){
    editing = n;
    $('#work-heading').textContent = n ? 'Edytuj wpis' : 'Nowy wpis';
    date.value = n ? n.date : today();
    machine.value = n ? n.machineId : S.machine;
    machine.onchange();
    part.value = n ? n.part : '';
    body.value = n ? n.text : '';
    historyBox.hidden = true;
    form.hidden = false;
    window.scrollTo(0,0);
  }
  function closeForm(){
    form.hidden = true;
    historyBox.hidden = false;
    editing = null;
    window.scrollTo(0,0);
  }
  $('#work-new').onclick = () => openForm(null);
  $('#work-cancel').onclick = closeForm;
  form.onsubmit = event => {
    event.preventDefault();
    if (!body.value.trim()){ body.focus(); toast('Wpisz treść notatki'); return; }
    if (editing && !notes.includes(editing)){ toast('Otwórz ponownie aktualny wpis'); return; }
    const entry = {date:date.value, machineId:machine.value, machine:machine.selectedOptions[0].text,
      part:part.value.trim(), text:body.value.trim()};
    if (persist([entry, ...notes.filter(n => n !== editing)])){
      query.value = '';
      closeForm();
      render();
      toast('Zapisano wpis');
    }
  };
  query.oninput = render;
  download.onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([notes.map(asText).join('\n\n')], {type:'text/plain;charset=utf-8'}));
    link.download = 'Dziennik-CNC-' + today() + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  window.addEventListener('storage', e => { if (e.key === key && form.hidden) refresh(); });
  refresh();
})();
