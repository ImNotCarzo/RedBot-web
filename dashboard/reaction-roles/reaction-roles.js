(function () {
  const {
    $,
    t,
    escapeHtml,
    copyText,
    sanitizeSlug,
    PRESET_EMOJIS,
    populateSelect,
    formatEmojiHtml,
    formatDiscordInline,
    getActiveBotColor,
    openConfirmModal,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  const urlParams = new URLSearchParams(window.location.search);
  let selectedPanelId = urlParams.get('panel') || 'juegos';
  let currentPanel = null;
  let simRoles = new Set();
  let simSelectOpen = false;
  let studioCtx = null;

  function findRoleMeta(roleId) {
    return (studioCtx?.snapshot?.roles || []).find((r) => r.id === roleId) || null;
  }

  function renderPanelList() {
    const list = $('rrPanelList');
    if (!list) return;
    const panels = studioCtx?.snapshot?.reactionPanels || [];
    list.innerHTML = panels.map((p) => `
      <button type="button" class="item-chip${p.panelId === currentPanel.panelId ? ' active' : ''}" data-rr-select="${escapeHtml(p.panelId)}">
        ${escapeHtml(p.panelId)} · ${p.entries?.length ?? 0}
      </button>
    `).join('');
  }

  function buildEmojiOptions(selectedEmoji) {
    const customEmojis = studioCtx?.snapshot?.emojis || [];
    let html = `<option value="">${escapeHtml(t('Elegir emoji...', 'Pick emoji...'))}</option>`;
    for (const em of PRESET_EMOJIS) {
      html += `<option value="${em}"${selectedEmoji === em ? ' selected' : ''}>${em}</option>`;
    }
    for (const ce of customEmojis) {
      html += `<option value="${escapeHtml(ce.identifier)}"${selectedEmoji === ce.identifier ? ' selected' : ''}>:${escapeHtml(ce.name)}:</option>`;
    }
    return html;
  }

  function renderRoleRows() {
    const entries = currentPanel.entries || [];
    $('rrCountNum').textContent = String(entries.length);
    const roles = studioCtx?.snapshot?.roles || [];

    $('rrItems').innerHTML = entries.map((entry, idx) => {
      const opts = [`<option value="">${escapeHtml(t('Selecciona rol...', 'Select role...'))}</option>`];
      for (const r of roles) {
        const warn = r.manageable === false ? t(' (sobre RedBot)', ' (above RedBot)') : '';
        opts.push(`<option value="${escapeHtml(r.id)}"${entry.roleId === r.id ? ' selected' : ''}>@${escapeHtml(r.name)}${escapeHtml(warn)}</option>`);
      }
      if (entry.roleId && !roles.some((r) => r.id === entry.roleId)) {
        opts.push(`<option value="${escapeHtml(entry.roleId)}" selected>@${escapeHtml(entry.roleId)}</option>`);
      }

      return `
        <div class="rr-row-card" data-idx="${idx}">
          <div class="rr-row-top">
            <span class="rr-row-idx">#${idx + 1}</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="icon-btn" data-rr-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="${escapeHtml(t('Subir', 'Move up'))}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg>
              </button>
              <button type="button" class="icon-btn" data-rr-move="down" data-idx="${idx}" ${idx === entries.length - 1 ? 'disabled' : ''} aria-label="${escapeHtml(t('Bajar', 'Move down'))}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <button type="button" class="icon-btn danger" data-rr-del="${idx}" aria-label="${escapeHtml(t('Eliminar fila', 'Remove row'))}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label>${escapeHtml(t('Rol de Discord', 'Discord role'))}</label>
              <select class="ctrl-select" data-rr-field="roleId" data-idx="${idx}">${opts.join('')}</select>
            </div>
            <div class="field">
              <label>${escapeHtml(t('Etiqueta del botón', 'Button label'))}</label>
              <input type="text" class="ctrl-input" maxlength="80" data-rr-field="label" data-idx="${idx}" value="${escapeHtml(entry.label || '')}">
            </div>
            <div class="field full">
              <label>${escapeHtml(t('Emoji (opcional)', 'Emoji (optional)'))}</label>
              <div class="emoji-row">
                <input type="text" class="ctrl-input" maxlength="64" data-rr-field="emoji" data-idx="${idx}" value="${escapeHtml(entry.emoji || '')}" placeholder="🎯">
                <select class="ctrl-select" data-rr-emoji-pick="${idx}">${buildEmojiOptions(entry.emoji || '')}</select>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function resolvePanelAccent() {
    const raw = String(currentPanel?.color || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
    return getActiveBotColor(studioCtx?.snapshot);
  }

  function renderPreview() {
    const entries = currentPanel.entries || [];
    const card = $('rrPreviewCard');
    card.style.borderLeftColor = resolvePanelAccent();

    const title = escapeHtml(currentPanel.title || 'Roles');
    const desc = currentPanel.description ? `<div class="dc-v2-text">${formatDiscordInline(currentPanel.description)}</div>` : '';
    const listHtml = entries.length
      ? entries.map((e) => {
          const meta = findRoleMeta(e.roleId);
          const rName = meta ? meta.name : (e.label || e.roleId || 'Rol');
          const rColor = meta?.color || '#99aab5';
          const emojiPart = e.emoji ? `${formatEmojiHtml(e.emoji)} ` : '• ';
          return `<div class="dc-v2-line">${emojiPart}<strong>${escapeHtml(e.label || rName)}</strong> → <span class="dc-role-pill" style="background:${rColor}24;color:${rColor};">@${escapeHtml(rName)}</span></div>`;
        }).join('')
      : `<div class="dc-v2-sub">${escapeHtml(t('Añade roles para ver cómo lucirá el panel.', 'Add roles to preview the panel.'))}</div>`;

    let controlsHtml = '';
    if (currentPanel.displayType === 'select' && entries.length) {
      const opts = entries.slice(0, 25).map((entry) => {
        const active = simRoles.has(entry.roleId);
        return `<button type="button" class="dc-select-opt" data-sim-role="${escapeHtml(entry.roleId)}">` +
          `${entry.emoji ? `<span class="dc-select-opt-emoji">${formatEmojiHtml(entry.emoji)}</span>` : ''}` +
          `<span class="dc-select-opt-title">${escapeHtml(entry.label || 'Rol')}${active ? ' ✓' : ''}</span>` +
        `</button>`;
      }).join('');
      controlsHtml =
        `<div class="dc-select-wrap">` +
          `<button type="button" class="dc-select-btn" id="rrSimSelectTrigger" aria-expanded="${simSelectOpen ? 'true' : 'false'}">` +
            `<span>${escapeHtml(t('Selecciona un rol...', 'Select a role...'))}</span><span>▾</span>` +
          `</button>` +
          `<div class="dc-select-menu${simSelectOpen ? ' open' : ''}">${opts}</div>` +
        `</div>`;
    } else {
      const rowsHtml = [];
      for (let i = 0; i < entries.length; i += 5) {
        const chunk = entries.slice(i, i + 5);
        rowsHtml.push(
          `<div class="dc-btn-row">${chunk.map((entry) => {
            const active = simRoles.has(entry.roleId);
            return `<button type="button" class="dc-btn${active ? ' is-active' : ''}" data-sim-role="${escapeHtml(entry.roleId)}">${entry.emoji ? `${formatEmojiHtml(entry.emoji)} ` : ''}${escapeHtml(entry.label || 'Rol')}</button>`;
          }).join('')}</div>`
        );
      }
      controlsHtml = rowsHtml.join('');
    }

    card.innerHTML = `<div class="dc-v2-h3">${title}</div>${desc}<div class="dc-v2-sep"></div><div class="dc-v2-text">${listHtml}</div>${controlsHtml}`;

    const simBox = $('rrSimRoles');
    if (!simRoles.size) {
      simBox.textContent = t('Roles simulados activos: ninguno', 'Simulated active roles: none');
    } else {
      const pills = [...simRoles].map((rid) => {
        const meta = findRoleMeta(rid);
        return `<span class="dc-role-pill" style="background:${meta?.color || '#5865f2'}24;color:${meta?.color || '#c9cdfb'};">@${escapeHtml(meta?.name || rid)}</span>`;
      }).join(' ');
      simBox.innerHTML = `<span>${escapeHtml(t('Tus roles:', 'Your roles:'))}</span> ${pills}`;
    }
  }

  function syncFormFromPanel() {
    if (!currentPanel) return;
    $('rrPanelId').value = currentPanel.panelId || '';
    $('rrMode').value = currentPanel.mode || 'normal';
    $('rrDisplayType').value = currentPanel.displayType === 'select' ? 'select' : 'buttons';
    const rawCol = /^#[0-9a-f]{6}$/i.test(currentPanel.color || '') ? currentPanel.color.toLowerCase() : '';
    $('rrColorHex').value = rawCol;
    $('rrColorPicker').value = rawCol || getActiveBotColor(studioCtx?.snapshot);
    $('rrDurationField').hidden = currentPanel.mode !== 'temp';
    $('rrDuration').value = String(currentPanel.durationMs || 3600000);
    populateSelect($('rrChannel'), studioCtx?.snapshot?.channels?.text, currentPanel.channelId || '', t('Selecciona un canal', 'Select a channel'), '#');
    $('rrTitle').value = currentPanel.title || '';
    $('rrMessageId').value = currentPanel.messageId || '';
    $('rrDescription').value = currentPanel.description || '';
    renderPanelList();
    renderRoleRows();
    renderPreview();
  }

  function resolveClientRoleToken(token) {
    const clean = String(token || '').trim();
    if (!clean) return null;
    const mentionOrId = clean.match(/^<@&(\d{17,22})>$/)?.[1] || (/^\d{17,22}$/.test(clean) ? clean : null);
    const roles = studioCtx?.snapshot?.roles || [];
    if (mentionOrId) return roles.find((r) => r.id === mentionOrId) || { id: mentionOrId, name: mentionOrId, color: '#99aab5' };
    const low = clean.toLowerCase();
    return roles.find((r) => r.name.toLowerCase() === low) || roles.find((r) => r.name.toLowerCase().includes(low)) || null;
  }

  function importBulk() {
    const raw = $('rrBulkText').value || '';
    const lines = raw.split(/\r?\n|;/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;
    let added = 0;
    for (const line of lines) {
      if ((currentPanel.entries || []).length >= 25) break;
      const parts = line.split('|').map((s) => s.trim());
      let emoji = null;
      let roleToken = '';
      let label = '';
      if (parts.length >= 2) {
        const firstLooksRole = Boolean(parts[0].match(/^<@&\d+>$/) || /^\d{17,22}$/.test(parts[0]));
        if (firstLooksRole) {
          roleToken = parts[0];
          label = parts[1] || '';
          emoji = parts[2] || null;
        } else {
          emoji = parts[0] || null;
          roleToken = parts[1];
          label = parts[2] || '';
        }
      } else {
        const toks = line.split(/\s+/);
        roleToken = toks[0];
        label = toks.slice(1).join(' ');
      }
      const resolved = resolveClientRoleToken(roleToken);
      if (!resolved || currentPanel.entries.some((e) => e.roleId === resolved.id)) continue;
      currentPanel.entries.push({
        key: `r_${Date.now().toString(36)}_${added}`,
        emoji: emoji || null,
        label: (label || resolved.name || 'Rol').slice(0, 80),
        roleId: resolved.id
      });
      added++;
    }
    if (added > 0) $('rrBulkText').value = '';
    renderRoleRows();
    renderPreview();
    setStatus($('rrStatus'), added ? t(`Importados ${added} roles al panel.`, `Imported ${added} roles into panel.`) : t('No se encontraron roles válidos.', 'No valid roles found.'), added ? 'ok' : 'err');
  }

  function generatePrefixCommand() {
    const pid = sanitizeSlug($('rrPanelId').value, 32) || 'roles';
    const chId = $('rrChannel').value || 'CANAL_ID';
    const mode = $('rrMode').value || 'normal';
    const header = `.rr quick ${pid} <#${chId}> ${mode === 'normal' ? '' : `${mode} `}${$('rrTitle').value.trim()}`.trim();
    const lines = (currentPanel.entries || []).map((e) => `${e.emoji || '•'} | ${e.roleId} | ${e.label || findRoleMeta(e.roleId)?.name || 'Rol'}`);
    return [header, ...lines].join('\n');
  }

  async function savePanel(publish) {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('rrStatus'), t('Modo demo activo. Inicia sesión arriba para guardar en Discord.', 'Demo mode active. Sign in above to save in Discord.'), 'ok');
      return;
    }
    const panelId = sanitizeSlug($('rrPanelId').value, 32);
    if (!panelId) {
      setStatus($('rrStatus'), t('Indica un ID corto válido para el panel.', 'Enter a valid short panel ID.'), 'err');
      return;
    }
    const rawColor = $('rrColorHex').value.trim();
    const payload = {
      panelId,
      mode: $('rrMode').value,
      displayType: $('rrDisplayType').value === 'select' ? 'select' : 'buttons',
      color: rawColor || null,
      durationMs: $('rrMode').value === 'temp' ? Number($('rrDuration').value) : null,
      channelId: $('rrChannel').value || null,
      title: $('rrTitle').value,
      description: $('rrDescription').value,
      messageId: $('rrMessageId').value.trim() || null,
      entries: (currentPanel.entries || []).filter((e) => e.roleId),
      publish
    };
    setStatus($('rrStatus'), publish ? t('Guardando y publicando en Discord...', 'Saving and publishing to Discord...') : t('Guardando panel...', 'Saving panel...'));
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/reaction-roles`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (!res.ok || !res.data?.panel) {
      setStatus($('rrStatus'), res.data?.error || t('No se pudo guardar el panel.', 'Could not save panel.'), 'err');
      return;
    }
    const saved = res.data.panel;
    const panels = studioCtx.snapshot.reactionPanels || [];
    const idx = panels.findIndex((p) => p.panelId === saved.panelId);
    if (idx >= 0) panels[idx] = saved;
    else panels.push(saved);
    currentPanel = structuredClone(saved);
    selectedPanelId = saved.panelId;
    studioCtx.syncSnapshotCache?.();
    syncFormFromPanel();
    setStatus($('rrStatus'), res.data.published ? t('Panel guardado y publicado en Discord.', 'Panel saved and published to Discord.') : t('Panel guardado.', 'Panel saved.'), 'ok');
  }

  function loadSnapshot(snap) {
    const panels = snap.reactionPanels || [];
    const found = panels.find((p) => p.panelId === selectedPanelId) || panels[0] || {
      panelId: 'roles',
      channelId: snap.channels?.text?.[0]?.id || '',
      messageId: null,
      title: 'Roles',
      description: '',
      color: null,
      displayType: 'buttons',
      mode: 'normal',
      durationMs: null,
      entries: []
    };
    currentPanel = structuredClone(found);
    selectedPanelId = currentPanel.panelId;
    simRoles.clear();
    syncFormFromPanel();
  }

  $('rrPanelList')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-rr-select]');
    if (!chip) return;
    const found = (studioCtx.snapshot.reactionPanels || []).find((p) => p.panelId === chip.dataset.rrSelect);
    if (found) {
      currentPanel = structuredClone(found);
      selectedPanelId = found.panelId;
      simRoles.clear();
      syncFormFromPanel();
    }
  });

  $('rrNewBtn')?.addEventListener('click', () => {
    const nextIdx = (studioCtx.snapshot.reactionPanels?.length || 0) + 1;
    currentPanel = {
      panelId: `panel-${nextIdx}`,
      channelId: studioCtx.snapshot.channels?.text?.[0]?.id || '',
      messageId: null,
      title: t(`Roles #${nextIdx}`, `Roles #${nextIdx}`),
      description: '',
      color: null,
      displayType: 'buttons',
      mode: 'normal',
      durationMs: null,
      entries: []
    };
    selectedPanelId = currentPanel.panelId;
    simRoles.clear();
    syncFormFromPanel();
  });

  $('rrDeleteBtn')?.addEventListener('click', async () => {
    const pid = sanitizeSlug($('rrPanelId').value, 32);
    if (!pid) return;
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('rrStatus'), t('Modo demo activo.', 'Demo mode active.'), 'ok');
      return;
    }
    const ok = await openConfirmModal({
      title: t(`¿Eliminar panel "${pid}"?`, `Delete panel "${pid}"?`),
      desc: t('Se borrará la configuración del panel. El mensaje ya enviado en Discord no se eliminará.', 'This removes the panel configuration. Existing Discord messages remain.'),
      confirmLabel: t('Eliminar', 'Delete')
    });
    if (!ok) return;
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/reaction-roles/${encodeURIComponent(pid)}/delete`, { method: 'POST' });
    if (res.ok) {
      studioCtx.snapshot.reactionPanels = studioCtx.snapshot.reactionPanels.filter((p) => p.panelId !== pid);
      studioCtx.syncSnapshotCache?.();
      loadSnapshot(studioCtx.snapshot);
      setStatus($('rrStatus'), t(`Panel "${pid}" eliminado.`, `Panel "${pid}" deleted.`), 'ok');
    } else {
      setStatus($('rrStatus'), res.data?.error || t('No se pudo eliminar.', 'Could not delete.'), 'err');
    }
  });

  $('rrMode')?.addEventListener('change', (e) => {
    currentPanel.mode = e.target.value;
    $('rrDurationField').hidden = e.target.value !== 'temp';
    simRoles.clear();
    renderPreview();
  });
  $('rrDisplayType')?.addEventListener('change', (e) => {
    currentPanel.displayType = e.target.value === 'select' ? 'select' : 'buttons';
    simSelectOpen = false;
    renderPreview();
  });
  $('rrColorPicker')?.addEventListener('input', (e) => {
    currentPanel.color = e.target.value;
    $('rrColorHex').value = e.target.value;
    renderPreview();
  });
  $('rrColorHex')?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    currentPanel.color = val || null;
    if (/^#[0-9a-f]{6}$/i.test(val)) $('rrColorPicker').value = val;
    renderPreview();
  });
  $('rrColorResetBtn')?.addEventListener('click', () => {
    currentPanel.color = null;
    $('rrColorHex').value = '';
    $('rrColorPicker').value = getActiveBotColor(studioCtx?.snapshot);
    renderPreview();
  });
  $('rrTitle')?.addEventListener('input', (e) => { currentPanel.title = e.target.value; renderPreview(); });
  $('rrDescription')?.addEventListener('input', (e) => { currentPanel.description = e.target.value; renderPreview(); });

  $('rrAddRowBtn')?.addEventListener('click', () => {
    if ((currentPanel.entries || []).length >= 25) return;
    const fallback = (studioCtx.snapshot.roles || []).find((r) => !(currentPanel.entries || []).some((e) => e.roleId === r.id));
    currentPanel.entries.push({
      key: `r_${Date.now().toString(36)}`,
      emoji: PRESET_EMOJIS[currentPanel.entries.length % PRESET_EMOJIS.length],
      label: fallback?.name || 'Nuevo Rol',
      roleId: fallback?.id || ''
    });
    renderRoleRows();
    renderPreview();
  });

  $('rrToggleBulkBtn')?.addEventListener('click', () => {
    $('rrBulkBox').hidden = !$('rrBulkBox').hidden;
  });
  $('rrApplyBulkBtn')?.addEventListener('click', importBulk);

  $('rrItems')?.addEventListener('input', (e) => {
    const idx = Number(e.target.dataset.idx);
    const field = e.target.dataset.rrField;
    if (Number.isNaN(idx) || !field || !currentPanel.entries[idx]) return;
    currentPanel.entries[idx][field] = e.target.value;
    renderPreview();
  });

  $('rrItems')?.addEventListener('change', (e) => {
    const idxPick = e.target.dataset.rrEmojiPick;
    if (idxPick !== undefined) {
      const idx = Number(idxPick);
      if (currentPanel.entries[idx] && e.target.value) {
        currentPanel.entries[idx].emoji = e.target.value;
        renderRoleRows();
        renderPreview();
      }
      return;
    }
    const idx = Number(e.target.dataset.idx);
    const field = e.target.dataset.rrField;
    if (Number.isNaN(idx) || !field || !currentPanel.entries[idx]) return;
    currentPanel.entries[idx][field] = e.target.value;
    if (field === 'roleId' && !currentPanel.entries[idx].label) {
      const meta = findRoleMeta(e.target.value);
      if (meta) {
        currentPanel.entries[idx].label = meta.name;
        renderRoleRows();
      }
    }
    renderPreview();
  });

  $('rrItems')?.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-rr-del]');
    if (delBtn) {
      currentPanel.entries.splice(Number(delBtn.dataset.rrDel), 1);
      renderRoleRows();
      renderPreview();
      return;
    }
    const mvBtn = e.target.closest('[data-rr-move]');
    if (mvBtn) {
      const idx = Number(mvBtn.dataset.idx);
      const target = mvBtn.dataset.rrMove === 'up' ? idx - 1 : idx + 1;
      if (target >= 0 && target < currentPanel.entries.length) {
        [currentPanel.entries[idx], currentPanel.entries[target]] = [currentPanel.entries[target], currentPanel.entries[idx]];
        renderRoleRows();
        renderPreview();
      }
    }
  });

  $('rrPreviewCard')?.addEventListener('click', (e) => {
    if (e.target.closest('#rrSimSelectTrigger')) {
      simSelectOpen = !simSelectOpen;
      renderPreview();
      return;
    }
    const btn = e.target.closest('[data-sim-role]');
    if (!btn) return;
    simSelectOpen = false;
    const rid = btn.dataset.simRole;
    if (!rid) return;
    const mode = $('rrMode').value;
    if (mode === 'unique') {
      const had = simRoles.has(rid);
      simRoles.clear();
      if (!had) simRoles.add(rid);
    } else if (mode === 'verify') {
      simRoles.add(rid);
    } else {
      if (simRoles.has(rid)) simRoles.delete(rid);
      else simRoles.add(rid);
    }
    renderPreview();
  });

  $('rrSavePublishBtn')?.addEventListener('click', () => savePanel(true));
  $('rrSaveOnlyBtn')?.addEventListener('click', () => savePanel(false));
  $('rrCopyPrefixBtn')?.addEventListener('click', async () => {
    const ok = await copyText(generatePrefixCommand());
    setStatus($('rrStatus'), ok ? t('Comando .rr copiado.', '.rr command copied.') : t('No se pudo copiar.', 'Could not copy.'), ok ? 'ok' : 'err');
  });

  studioCtx = initStudio({
    onSnapshot(snap) { loadSnapshot(snap); },
    onLangChange() { syncFormFromPanel(); }
  });
})();
