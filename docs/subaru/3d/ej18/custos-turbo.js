(() => {
  const form = document.getElementById('simular-turbo');
  const output = document.getElementById('custos-simulados');
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const intercooler = 124900;
  const masterPowerComWastegate = 232750 + 110656;

  function update() {
    if (!form.checkValidity()) {
      output.textContent = 'Preencha os preços com valores válidos a partir de zero.';
      return;
    }
    const cents = name => Math.round(Number(form.elements[name].value) * 100);
    const common = cents('common');
    const td = intercooler + cents('tdTurbo') + cents('tdWork') + common;
    const mp = intercooler + masterPowerComWastegate + cents('mpWork') + common;
    const money = amount => brl.format(amount / 100);
    const scope = form.elements.common.value === '' ? 'Kit turbo instalado' : 'Kit turbo com adicionais informados';
    output.textContent = `${scope} · TD04L ${money(td)} · R4449-2 ${money(mp)} · Diferença ${money(Math.abs(td - mp))}`;
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', event => event.preventDefault());
  form.hidden = false;
  update();
})();
