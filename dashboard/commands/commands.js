(function () {
  const {
    $,
    t,
    escapeHtml,
    formatDiscordInline,
    populateSelect,
    renderEmbedMockHtml,
    renderVarValues,
    registerDirtyChecker,
    openConfirmModal,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  let studioCtx = null;
  let currentCmd = null;
  let originalTrigger = null;
  let dirty = false;
  let serverOverrideResult = null;
  registerDirtyChecker(() => Boolean(dirty && studioCtx?.authenticated));

  function evaluateTagScriptClient(template, argsStr) {
    const snap = studioCtx?.snapshot;
    const user = studioCtx?.user;
    const args = String(argsStr || '').trim().split(/\s+/).filter(Boolean);
    const locals = {};
    let out = String(template || '');

    for (let i = 0; i < 9; i++) {
      out = out.split(`{${i + 1}}`).join(args[i] ?? '');
    }
    out = out.split('{args}').join(args.join(' '));
    out = renderVarValues(out, snap, user);

    out = out.replace(/\{set\(([a-zA-Z0-9_]+)\):([^{}]*)\}/gi, (_, k, v) => {
      locals[k] = v.trim();
      return '';
    });
    for (const [k, v] of Object.entries(locals)) {
      out = out.split(`{${k}}`).join(v);
    }

    out = out.replace(/\{rand:(-?\d+)\.\.(-?\d+)\}/gi, (_, a, b) => {
      const lo = Math.min(Number(a), Number(b));
      const hi = Math.max(Number(a), Number(b));
      return String(lo + Math.floor(Math.random() * (hi - lo + 1)));
    });
    out = out.replace(/\{choose:([^{}]+)\}/gi, (_, list) => {
      const opts = list.split('|').map((s) => s.trim()).filter(Boolean);
      return opts.length ? opts[Math.floor(Math.random() * opts.length)] : '';
    });

    out = out.replace(/\{if\(([^()]+)\):([^{}]*)\}/gi, (_, cond, branch) => {
      const pipeIdx = branch.indexOf('|');
      const thenText = pipeIdx >= 0 ? branch.slice(0, pipeIdx) : branch;
      const elseText = pipeIdx >= 0 ? branch.slice(pipeIdx + 1) : '';
      let ok = false;
      const eq = cond.match(/^(.*?)\s*==\s*(.*)$/);
      const neq = cond.match(/^(.*?)\s*!=\s*(.*)$/);
      const cont = cond.match(/^(.*?)\s+contains\s+(.*)$/i);
      if (cont) ok = cont[1].trim().toLowerCase().includes(cont[2].trim().toLowerCase());
      else if (neq) ok = neq[1].trim() !== neq[2].trim();
      else if (eq) ok = eq[1].trim() === eq[2].trim();
      else ok = Boolean(cond.trim());
      return ok ? thenText : elseText;
    });

    const actions = { dm: null, addRoles: [], removeRoles: [], reactions: [], deleteTrigger: false, embedNames: [] };
    out = out.replace(/\{dm:([^{}]+)\}/gi, (_, m) => { actions.dm = m.trim(); return ''; });
    out = out.replace(/\{addrole:(\d{17,22})\}/gi, (_, id) => { actions.addRoles.push(id); return ''; });
    out = out.replace(/\{removerole:(\d{17,22})\}/gi, (_, id) => { actions.removeRoles.push(id); return ''; });
    out = out.replace(/\{react:([^{}\s]+)\}/gi, (_, em) => { actions.reactions.push(em.trim()); return ''; });
    out = out.replace(/\{embed:([a-zA-Z0-9_-]{1,64})\}/gi, (_, name) => { actions.embedNames.push(name.toLowerCase()); return ''; });
    out = out.replace(/\{delete\}/gi, () => { actions.deleteTrigger = true; return ''; });

    return { text: out.trim(), actions };
  }

  function renderList() {
    const cmds = studioCtx?.snapshot?.customCommands || [];
    $('cmdList').innerHTML = cmds.map((c) => `
      <button type="button" class="item-chip${c.trigger === originalTrigger ? ' active' : ''}" data-cmd-select="${escapeHtml(c.trigger)}">
        ${escapeHtml(c.trigger)}
      </button>
    `).join('');
  }

  function renderPreview() {
    const resp = $('cmdResponse').value;
    const argsStr = $('cmdTestArgs').value;
    const tplName = $('cmdTemplate').value;
    const evalRes = serverOverrideResult || evaluateTagScriptClient(resp, argsStr);
    serverOverrideResult = null;

    const textHtml = evalRes.text
      ? `<div class="dc-plain-content">${formatDiscordInline(evalRes.text)}</div>`
      : '';

    const tplNames = [...new Set([tplName, ...(evalRes.actions?.embedNames || [])].filter(Boolean))];
    const embedsHtml = tplNames.map((name) => {
      const tpl = (studioCtx?.snapshot?.embedTemplates || []).find((x) => x.name === name);
      return tpl ? renderEmbedMockHtml(tpl, { snapshot: studioCtx?.snapshot, user: studioCtx?.user }) : '';
    }).join('');

    const actList = [];
    if (evalRes.actions?.deleteTrigger) actList.push(t('Borrar mensaje disparador', 'Delete trigger message'));
    if (evalRes.actions?.dm) actList.push(`${t('Enviar MD:', 'Send DM:')} "${evalRes.actions.dm}"`);
    if (evalRes.actions?.reactions?.length) actList.push(`${t('Reacciones:', 'Reactions:')} ${evalRes.actions.reactions.join(' ')}`);
    if (evalRes.actions?.addRoles?.length) actList.push(`${t('Dar roles:', 'Add roles:')} ${evalRes.actions.addRoles.join(', ')}`);
    if (evalRes.actions?.removeRoles?.length) actList.push(`${t('Quitar roles:', 'Remove roles:')} ${evalRes.actions.removeRoles.join(', ')}`);

    const actionsHtml = actList.length
      ? `<div class="ts-actions-box"><strong>${escapeHtml(t('Acciones TagScript:', 'TagScript actions:'))}</strong><ul>${actList.map((a) => `<li>• ${escapeHtml(a)}</li>`).join('')}</ul></div>`
      : '';

    $('cmdPreviewBody').innerHTML = (textHtml || embedsHtml || actionsHtml)
      ? `${textHtml}${embedsHtml}${actionsHtml}`
      : `<div class="dc-v2-sub">${escapeHtml(t('Escribe una respuesta para evaluar TagScript en vivo.', 'Enter a response to evaluate TagScript live.'))}</div>`;
  }

  function syncForm() {
    if (!currentCmd) return;
    $('cmdTrigger').value = currentCmd.trigger || '';
    $('cmdMatchType').value = currentCmd.matchType || 'exact';
    $('cmdResponse').value = currentCmd.response || '';
    $('cmdRespCounter').textContent = `${$('cmdResponse').value.length}/2000`;
    const tpls = (studioCtx?.snapshot?.embedTemplates || []).map((x) => ({ id: x.name, name: x.name }));
    populateSelect($('cmdTemplate'), tpls, currentCmd.templateName || '', t('Sin plantilla embed', 'No embed template'));
    renderList();
    renderPreview();
  }

  function loadSnapshot(snap) {
    const cmds = snap.customCommands || [];
    const matched = (originalTrigger && cmds.find((c) => c.trigger === originalTrigger)) || cmds[0] || {
      trigger: 'hola',
      matchType: 'exact',
      response: '¡Hola {user.mention}! Bienvenido a **{server}**.',
      templateName: null
    };
    currentCmd = structuredClone(matched);
    originalTrigger = currentCmd.trigger;
    dirty = false;
    syncForm();
  }

  $('cmdList')?.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-cmd-select]');
    if (!chip) return;
    if (dirty && studioCtx?.authenticated) {
      const ok = await openConfirmModal({
        title: t('¿Cambiar de comando sin guardar?', 'Switch command without saving?'),
        desc: t('Tienes cambios sin guardar en este comando.', 'You have unsaved edits on this command.'),
        confirmLabel: t('Cambiar', 'Switch')
      });
      if (!ok) return;
    }
    const found = (studioCtx.snapshot.customCommands || []).find((c) => c.trigger === chip.dataset.cmdSelect);
    if (found) {
      currentCmd = structuredClone(found);
      originalTrigger = found.trigger;
      dirty = false;
      syncForm();
    }
  });

  $('cmdNewBtn')?.addEventListener('click', () => {
    const idx = (studioCtx?.snapshot?.customCommands?.length || 0) + 1;
    currentCmd = { trigger: `cmd-${idx}`, matchType: 'exact', response: '', templateName: null };
    originalTrigger = null;
    dirty = false;
    syncForm();
  });

  for (const id of ['cmdTrigger', 'cmdMatchType', 'cmdTemplate', 'cmdResponse']) {
    $(id)?.addEventListener('input', () => {
      if (id === 'cmdResponse') $('cmdRespCounter').textContent = `${$('cmdResponse').value.length}/2000`;
      dirty = true;
      renderPreview();
    });
    $(id)?.addEventListener('change', () => { dirty = true; renderPreview(); });
  }

  $('cmdTestArgs')?.addEventListener('input', renderPreview);
  $('cmdRerollBtn')?.addEventListener('click', renderPreview);

  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.var-chip');
    if (!chip) return;
    const bar = chip.closest('[data-var-target]');
    const el = bar ? $(bar.dataset.varTarget) : null;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const token = chip.textContent || '';
    el.value = el.value.slice(0, start) + token + el.value.slice(end);
    el.focus();
    el.selectionStart = el.selectionEnd = start + token.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });

  $('cmdSaveBtn')?.addEventListener('click', async () => {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('cmdStatus'), t('Modo demo activo. Inicia sesión para guardar comandos.', 'Demo mode active. Sign in to save commands.'), 'ok');
      dirty = false;
      return;
    }
    const trigger = $('cmdTrigger').value.trim().toLowerCase();
    if (!trigger) {
      setStatus($('cmdStatus'), t('Indica un disparador válido.', 'Enter a valid trigger.'), 'err');
      return;
    }
    setStatus($('cmdStatus'), t('Guardando comando...', 'Saving command...'));
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/commands`, {
      method: 'POST',
      body: JSON.stringify({
        trigger,
        matchType: $('cmdMatchType').value,
        response: $('cmdResponse').value,
        templateName: $('cmdTemplate').value || null,
        previousTrigger: originalTrigger
      })
    });
    if (res.ok && res.data?.command) {
      const list = studioCtx.snapshot.customCommands || [];
      const filtered = list.filter((c) => c.trigger !== originalTrigger && c.trigger !== res.data.command.trigger);
      filtered.push(res.data.command);
      filtered.sort((a, b) => a.trigger.localeCompare(b.trigger));
      studioCtx.snapshot.customCommands = filtered;
      studioCtx.syncSnapshotCache?.();
      currentCmd = structuredClone(res.data.command);
      originalTrigger = res.data.command.trigger;
      dirty = false;
      syncForm();
      setStatus($('cmdStatus'), t(`Comando "${res.data.command.trigger}" guardado.`, `Command "${res.data.command.trigger}" saved.`), 'ok');
    } else {
      setStatus($('cmdStatus'), res.data?.error || t('No se pudo guardar.', 'Failed to save.'), 'err');
    }
  });

  $('cmdServerTestBtn')?.addEventListener('click', async () => {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      renderPreview();
      setStatus($('cmdStatus'), t('Evaluación local en modo demo actualizada.', 'Local demo evaluation refreshed.'), 'ok');
      return;
    }
    setStatus($('cmdStatus'), t('Evaluando en el servidor...', 'Evaluating on server...'));
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/commands/test`, {
      method: 'POST',
      body: JSON.stringify({ response: $('cmdResponse').value, args: $('cmdTestArgs').value })
    });
    if (res.ok) {
      serverOverrideResult = res.data;
      renderPreview();
      setStatus($('cmdStatus'), t('Resultado del evaluador del bot mostrado.', 'Bot evaluator result shown.'), 'ok');
    } else {
      setStatus($('cmdStatus'), res.data?.error || t('No se pudo evaluar.', 'Evaluation failed.'), 'err');
    }
  });

  $('cmdDeleteBtn')?.addEventListener('click', async () => {
    const trig = originalTrigger || $('cmdTrigger').value.trim().toLowerCase();
    if (!trig || !studioCtx?.authenticated || !studioCtx?.selectedGuildId) return;
    const ok = await openConfirmModal({
      title: t(`¿Eliminar comando "${trig}"?`, `Delete command "${trig}"?`),
      desc: t('Esta acción borrará el comando del servidor.', 'This will remove the command from your server.'),
      confirmLabel: t('Eliminar', 'Delete')
    });
    if (!ok) return;
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/commands/${encodeURIComponent(trig)}/delete`, { method: 'POST' });
    if (res.ok) {
      studioCtx.snapshot.customCommands = (studioCtx.snapshot.customCommands || []).filter((c) => c.trigger !== trig);
      studioCtx.syncSnapshotCache?.();
      originalTrigger = null;
      dirty = false;
      loadSnapshot(studioCtx.snapshot);
      setStatus($('cmdStatus'), t(`Comando "${trig}" eliminado.`, `Command "${trig}" deleted.`), 'ok');
    } else {
      setStatus($('cmdStatus'), res.data?.error || t('No se pudo eliminar.', 'Could not delete.'), 'err');
    }
  });

  studioCtx = initStudio({
    onSnapshot(snap) { loadSnapshot(snap); },
    onLangChange() { syncForm(); }
  });
})();
