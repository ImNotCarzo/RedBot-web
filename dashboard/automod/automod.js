(function () {
  const {
    $,
    t,
    escapeHtml,
    formatDiscordInline,
    renderVarValues,
    populateMultiSelect,
    getSelectedValues,
    createSaveDock,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  let studioCtx = null;
  let saveDock = null;

  function renderPreview() {
    const enabled = $('amEnabled').checked;
    const action = $('amAction').value;
    const customMsg = $('amCustomMsg').value.trim() || t('{user}, este mensaje infringe las normas automáticas del servidor.', '{user}, this message violates server AutoMod rules.');
    const activeFilters = [
      $('amSpam').checked && 'Anti-Spam',
      $('amLinks').checked && 'Anti-Links',
      $('amInvites').checked && 'Anti-Invites',
      $('amCaps').checked && t('Anti-Mayúsculas', 'Anti-Caps'),
      $('amMentions').checked && t('Anti-Menciones', 'Anti-Mentions')
    ].filter(Boolean);

    $('amPreviewBody').innerHTML = `
      <div class="dc-plain-content">${formatDiscordInline(renderVarValues(customMsg, studioCtx?.snapshot, studioCtx?.user))}</div>
      <div class="dc-v2-card" style="border-left-color:#f0b132;">
        <div class="dc-v2-h3">AutoMod · ${enabled ? escapeHtml(t('Activo', 'Active')) : escapeHtml(t('Pausado', 'Paused'))}</div>
        <div class="dc-fields">
          <div><div class="dc-field-name">${escapeHtml(t('Acción', 'Action'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(action)}</code></div></div>
          <div><div class="dc-field-name">${escapeHtml(t('Filtros', 'Filters'))}</div><div class="dc-field-val">${escapeHtml(activeFilters.length ? activeFilters.join(', ') : t('Ninguno', 'None'))}</div></div>
        </div>
      </div>
    `;
  }

  function syncForm() {
    const snap = studioCtx?.snapshot;
    const am = snap?.automodConfig || {};
    $('amEnabled').checked = Boolean(am.enabled);
    $('amSpam').checked = Boolean(am.antiSpam);
    $('amLinks').checked = Boolean(am.antiLinks);
    $('amInvites').checked = Boolean(am.antiInvites);
    $('amCaps').checked = Boolean(am.antiCaps);
    $('amMentions').checked = Boolean(am.antiMentions);
    $('amAction').value = am.action || 'warn';
    $('amMuteMs').value = String(am.muteMs || 600000);
    $('amWords').value = Array.isArray(am.blockedWords) ? am.blockedWords.join(', ') : '';
    $('amCustomMsg').value = am.customMessage || '';
    populateMultiSelect($('amIgnoredChannels'), snap?.channels?.text, am.ignoredChannels, '#');
    populateMultiSelect($('amIgnoredRoles'), snap?.roles, am.ignoredRoles, '@');
    renderPreview();
  }

  for (const id of ['amEnabled', 'amSpam', 'amLinks', 'amInvites', 'amCaps', 'amMentions', 'amAction', 'amMuteMs', 'amWords', 'amCustomMsg', 'amIgnoredChannels', 'amIgnoredRoles']) {
    $(id)?.addEventListener('input', () => { renderPreview(); saveDock?.setDirty(true); setStatus($('amStatus'), ''); });
    $(id)?.addEventListener('change', () => { renderPreview(); saveDock?.setDirty(true); setStatus($('amStatus'), ''); });
  }

  saveDock = createSaveDock({
    async onSave(dock) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('amStatus'), t('Modo demo: inicia sesión para guardar.', 'Demo mode: sign in to save.'), 'ok');
        dock.setDirty(false);
        return;
      }
      setStatus($('amStatus'), t('Guardando AutoMod...', 'Saving AutoMod...'));
      const blockedWords = ($('amWords').value || '').split(',').map((s) => s.trim()).filter(Boolean);
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/automod`, {
        method: 'PUT',
        body: JSON.stringify({
          enabled: $('amEnabled').checked,
          antiSpam: $('amSpam').checked,
          antiLinks: $('amLinks').checked,
          antiInvites: $('amInvites').checked,
          antiCaps: $('amCaps').checked,
          antiMentions: $('amMentions').checked,
          action: $('amAction').value,
          muteMs: Number($('amMuteMs').value) || 600000,
          blockedWords,
          customMessage: $('amCustomMsg').value,
          ignoredChannels: getSelectedValues($('amIgnoredChannels')),
          ignoredRoles: getSelectedValues($('amIgnoredRoles'))
        })
      });
      if (res.ok) {
        studioCtx.snapshot.automodConfig = res.data.automodConfig;
        studioCtx.syncSnapshotCache?.();
        dock.setDirty(false);
        setStatus($('amStatus'), t('AutoMod actualizado.', 'AutoMod updated.'), 'ok');
      } else {
        setStatus($('amStatus'), res.data?.error || t('Error al guardar AutoMod.', 'Failed to save AutoMod.'), 'err');
      }
    },
    onDiscard() {
      syncForm();
      setStatus($('amStatus'), '');
    }
  });

  studioCtx = initStudio({
    onSnapshot() { syncForm(); saveDock.setDirty(false); },
    onLangChange() { syncForm(); }
  });
})();
