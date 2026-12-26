(function () {
  const {
    $,
    t,
    escapeHtml,
    formatDiscordInline,
    populateSelect,
    renderEmbedMockHtml,
    renderVarValues,
    openConfirmModal,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  let studioCtx = null;
  let activeTab = 'timers';
  let editingTimerId = null;

  function formatInterval(ms) {
    const mins = Math.round((Number(ms) || 60000) / 60000);
    if (mins >= 1440 && mins % 1440 === 0) return `${mins / 1440}d`;
    if (mins >= 60 && mins % 60 === 0) return `${mins / 60}h`;
    return `${mins}m`;
  }

  function resolvedIntervalMs() {
    const sel = $('tmrIntervalPreset').value;
    if (sel === 'custom') {
      const mins = Math.max(1, Math.min(43200, Math.round(Number($('tmrCustomMins').value) || 60)));
      return mins * 60000;
    }
    return Number(sel) || 3600000;
  }

  function renderPreview() {
    const snap = studioCtx?.snapshot;
    const botHeader = `
      <div class="dc-msg-head">
        <img src="/android-chrome-192x192.png" alt="RedBot" class="dc-avatar">
        <div class="dc-author-line">
          <span class="dc-author">RedBot</span>
          <span class="dc-app-tag"><svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M3 8.5L6.5 12L13.2 4.5"/></svg>APP</span>
          <span class="dc-time">${escapeHtml(t('Hoy a las 12:00', 'Today at 12:00'))}</span>
        </div>
      </div>
    `;

    if (activeTab === 'timers') {
      $('autoPrevLabel').textContent = t('Vista previa · Temporizador', 'Preview · Timer');
      const msg = $('tmrMessage').value.trim();
      const tplName = $('tmrTemplate').value;
      const tpl = tplName ? (snap?.embedTemplates || []).find((x) => x.name === tplName) : null;
      const textHtml = msg ? `<div class="dc-plain-content">${formatDiscordInline(renderVarValues(msg, snap, studioCtx?.user))}</div>` : '';
      const embedHtml = tpl ? renderEmbedMockHtml(tpl, { snapshot: snap, user: studioCtx?.user }) : '';
      $('autoPreviewBody').innerHTML = `${botHeader}${textHtml || embedHtml ? `${textHtml}${embedHtml}` : `<div class="dc-v2-sub">${escapeHtml(t('Escribe un mensaje o elige una plantilla.', 'Write a message or pick a template.'))}</div>`}`;
    } else {
      $('autoPrevLabel').textContent = t('Vista previa · Mensaje Sticky', 'Preview · Sticky Message');
      const msg = $('stkContent').value.trim();
      const tplName = $('stkTemplate').value;
      const tpl = tplName ? (snap?.embedTemplates || []).find((x) => x.name === tplName) : null;
      const textHtml = msg ? `<div class="dc-plain-content">${formatDiscordInline(renderVarValues(msg, snap, studioCtx?.user))}</div>` : '';
      const embedHtml = tpl ? renderEmbedMockHtml(tpl, { snapshot: snap, user: studioCtx?.user }) : '';
      $('autoPreviewBody').innerHTML = `
        <div style="opacity:0.6;margin-bottom:14px;padding-bottom:12px;border-bottom:1px dashed rgba(255,255,255,0.1);">
          <div class="dc-author-line"><span class="dc-author">@Miembro</span><span class="dc-time">11:59</span></div>
          <div class="dc-plain-content" style="margin-bottom:0;">${escapeHtml(t('Mensaje nuevo en el chat... RedBot moverá el sticky justo debajo.', 'New message in chat... RedBot keeps the sticky right below.'))}</div>
        </div>
        ${botHeader}
        ${textHtml || embedHtml ? `${textHtml}${embedHtml}` : `<div class="dc-v2-sub">${escapeHtml(t('Escribe el contenido del sticky.', 'Write sticky content.'))}</div>`}
      `;
    }
  }

  function renderLists() {
    const chMap = new Map((studioCtx?.snapshot?.channels?.text || []).map((c) => [c.id, `#${c.name}`]));

    const timers = studioCtx?.snapshot?.autoTimers || [];
    $('tmrList').innerHTML = timers.length
      ? timers.map((tm) => `
          <div class="studio-list-row">
            <div class="studio-list-row-main">
              <div class="studio-list-row-title">
                <span class="platform-pill mono">${escapeHtml(tm.timerId)}</span>
                <span>${escapeHtml(chMap.get(tm.channelId) || `#${tm.channelId}`)}</span>
                <span class="num-tab" style="color:var(--text-mute);">· ${escapeHtml(formatInterval(tm.intervalMs))}</span>
              </div>
              <div class="studio-list-row-sub">${escapeHtml(tm.message ? tm.message.slice(0, 80) : (tm.templateName ? `Embed: ${tm.templateName}` : ''))}</div>
            </div>
            <div class="studio-list-row-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-tmr-edit="${escapeHtml(tm.timerId)}">${escapeHtml(t('Editar', 'Edit'))}</button>
              <button type="button" class="icon-btn danger" data-tmr-del="${escapeHtml(tm.timerId)}" aria-label="${escapeHtml(t('Eliminar', 'Delete'))}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        `).join('')
      : `<p class="field-hint">${escapeHtml(t('No hay temporizadores configurados.', 'No timers configured yet.'))}</p>`;

    const stickies = studioCtx?.snapshot?.stickyMessages || [];
    $('stkList').innerHTML = stickies.length
      ? stickies.map((st) => `
          <div class="studio-list-row">
            <div class="studio-list-row-main">
              <div class="studio-list-row-title">
                <span>${escapeHtml(chMap.get(st.channelId) || `#${st.channelId}`)}</span>
                <span class="platform-pill">${escapeHtml(st.enabled ? t('Activo', 'Active') : t('Pausado', 'Paused'))}</span>
              </div>
              <div class="studio-list-row-sub">${escapeHtml(st.content ? st.content.slice(0, 80) : (st.templateName ? `Embed: ${st.templateName}` : ''))}</div>
            </div>
            <div class="studio-list-row-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-stk-edit="${escapeHtml(st.channelId)}">${escapeHtml(t('Editar', 'Edit'))}</button>
              <button type="button" class="icon-btn danger" data-stk-del="${escapeHtml(st.channelId)}" aria-label="${escapeHtml(t('Eliminar', 'Delete'))}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        `).join('')
      : `<p class="field-hint">${escapeHtml(t('No hay mensajes sticky configurados.', 'No sticky messages configured yet.'))}</p>`;
  }

  function syncForm() {
    const snap = studioCtx?.snapshot;
    const tpls = (snap?.embedTemplates || []).map((x) => ({ id: x.name, name: x.name }));
    const firstCh = snap?.channels?.text?.[0]?.id || '';
    populateSelect($('tmrChannel'), snap?.channels?.text, $('tmrChannel')?.value || firstCh, t('Selecciona canal', 'Select channel'), '#');
    populateSelect($('stkChannel'), snap?.channels?.text, $('stkChannel')?.value || firstCh, t('Selecciona canal', 'Select channel'), '#');
    populateSelect($('tmrTemplate'), tpls, $('tmrTemplate')?.value || '', t('Sin plantilla', 'No template'));
    populateSelect($('stkTemplate'), tpls, $('stkTemplate')?.value || '', t('Sin plantilla', 'No template'));
    renderLists();
    renderPreview();
  }

  document.querySelectorAll('[data-auto-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.autoTab;
      document.querySelectorAll('[data-auto-tab]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      $('timersPanel').hidden = activeTab !== 'timers';
      $('stickiesPanel').hidden = activeTab !== 'stickies';
      renderPreview();
    });
  });

  $('tmrIntervalPreset')?.addEventListener('change', (e) => {
    $('tmrCustomMinsField').hidden = e.target.value !== 'custom';
  });

  for (const id of ['tmrMessage', 'tmrTemplate', 'stkContent', 'stkTemplate']) {
    $(id)?.addEventListener('input', renderPreview);
    $(id)?.addEventListener('change', renderPreview);
  }

  $('tmrNewBtn')?.addEventListener('click', () => {
    editingTimerId = null;
    $('tmrMessage').value = '';
    $('tmrTemplate').value = '';
    $('tmrEnabled').checked = true;
    renderPreview();
  });

  $('tmrSaveBtn')?.addEventListener('click', async () => {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('autoStatus'), t('Modo demo activo. Inicia sesión para guardar temporizadores.', 'Demo mode active. Sign in to save timers.'), 'ok');
      return;
    }
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/timers`, {
      method: 'POST',
      body: JSON.stringify({
        timerId: editingTimerId,
        channelId: $('tmrChannel').value,
        intervalMs: resolvedIntervalMs(),
        message: $('tmrMessage').value,
        templateName: $('tmrTemplate').value || null,
        enabled: $('tmrEnabled').checked
      })
    });
    if (res.ok && res.data?.timer) {
      const list = studioCtx.snapshot.autoTimers || [];
      const idx = list.findIndex((x) => x.timerId === res.data.timer.timerId);
      if (idx >= 0) list[idx] = res.data.timer;
      else list.push(res.data.timer);
      studioCtx.snapshot.autoTimers = list;
      studioCtx.syncSnapshotCache?.();
      editingTimerId = res.data.timer.timerId;
      renderLists();
      setStatus($('autoStatus'), t('Temporizador guardado.', 'Timer saved.'), 'ok');
    } else {
      setStatus($('autoStatus'), res.data?.error || t('No se pudo guardar.', 'Failed to save.'), 'err');
    }
  });

  $('stkSaveBtn')?.addEventListener('click', async () => {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('autoStatus'), t('Modo demo activo. Inicia sesión para fijar mensajes sticky.', 'Demo mode active. Sign in to pin sticky messages.'), 'ok');
      return;
    }
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/stickies`, {
      method: 'POST',
      body: JSON.stringify({
        channelId: $('stkChannel').value,
        content: $('stkContent').value,
        templateName: $('stkTemplate').value || null,
        enabled: $('stkEnabled').checked
      })
    });
    if (res.ok && res.data?.sticky) {
      const list = studioCtx.snapshot.stickyMessages || [];
      const idx = list.findIndex((x) => x.channelId === res.data.sticky.channelId);
      if (idx >= 0) list[idx] = res.data.sticky;
      else list.push(res.data.sticky);
      studioCtx.snapshot.stickyMessages = list;
      studioCtx.syncSnapshotCache?.();
      renderLists();
      setStatus($('autoStatus'), t('Sticky guardado y actualizado en el canal.', 'Sticky saved and updated in channel.'), 'ok');
    } else {
      setStatus($('autoStatus'), res.data?.error || t('No se pudo guardar.', 'Failed to save.'), 'err');
    }
  });

  $('tmrList')?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-tmr-edit]');
    if (editBtn) {
      const tm = (studioCtx.snapshot.autoTimers || []).find((x) => x.timerId === editBtn.dataset.tmrEdit);
      if (tm) {
        editingTimerId = tm.timerId;
        $('tmrChannel').value = tm.channelId;
        const presetMatch = [...$('tmrIntervalPreset').options].some((o) => o.value === String(tm.intervalMs));
        if (presetMatch) {
          $('tmrIntervalPreset').value = String(tm.intervalMs);
          $('tmrCustomMinsField').hidden = true;
        } else {
          $('tmrIntervalPreset').value = 'custom';
          $('tmrCustomMins').value = String(Math.max(1, Math.round(tm.intervalMs / 60000)));
          $('tmrCustomMinsField').hidden = false;
        }
        $('tmrMessage').value = tm.message || '';
        $('tmrTemplate').value = tm.templateName || '';
        $('tmrEnabled').checked = Boolean(tm.enabled);
        renderPreview();
      }
      return;
    }
    const delBtn = e.target.closest('[data-tmr-del]');
    if (delBtn && studioCtx?.authenticated && studioCtx?.selectedGuildId) {
      const ok = await openConfirmModal({
        title: t('¿Eliminar temporizador?', 'Delete timer?'),
        desc: t('Este mensaje recurrente dejará de enviarse.', 'This recurring message will stop sending.'),
        confirmLabel: t('Eliminar', 'Delete')
      });
      if (!ok) return;
      const tid = delBtn.dataset.tmrDel;
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/timers/${encodeURIComponent(tid)}/delete`, { method: 'POST' });
      if (res.ok) {
        studioCtx.snapshot.autoTimers = (studioCtx.snapshot.autoTimers || []).filter((x) => x.timerId !== tid);
        studioCtx.syncSnapshotCache?.();
        if (editingTimerId === tid) editingTimerId = null;
        renderLists();
        setStatus($('autoStatus'), t('Temporizador eliminado.', 'Timer deleted.'), 'ok');
      }
    }
  });

  $('stkList')?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-stk-edit]');
    if (editBtn) {
      const st = (studioCtx.snapshot.stickyMessages || []).find((x) => x.channelId === editBtn.dataset.stkEdit);
      if (st) {
        $('stkChannel').value = st.channelId;
        $('stkContent').value = st.content || '';
        $('stkTemplate').value = st.templateName || '';
        $('stkEnabled').checked = Boolean(st.enabled);
        renderPreview();
      }
      return;
    }
    const delBtn = e.target.closest('[data-stk-del]');
    if (delBtn && studioCtx?.authenticated && studioCtx?.selectedGuildId) {
      const ok = await openConfirmModal({
        title: t('¿Quitar sticky del canal?', 'Remove channel sticky?'),
        desc: t('Se desanclará el mensaje fijo de este canal.', 'The pinned sticky message will be removed from this channel.'),
        confirmLabel: t('Eliminar', 'Delete')
      });
      if (!ok) return;
      const cid = delBtn.dataset.stkDel;
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/stickies/${encodeURIComponent(cid)}/delete`, { method: 'POST' });
      if (res.ok) {
        studioCtx.snapshot.stickyMessages = (studioCtx.snapshot.stickyMessages || []).filter((x) => x.channelId !== cid);
        studioCtx.syncSnapshotCache?.();
        renderLists();
        setStatus($('autoStatus'), t('Sticky eliminado.', 'Sticky removed.'), 'ok');
      }
    }
  });

  studioCtx = initStudio({
    onSnapshot() { syncForm(); },
    onLangChange() { syncForm(); }
  });
})();
