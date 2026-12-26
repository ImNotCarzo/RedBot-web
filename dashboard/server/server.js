(function () {
  const {
    $,
    t,
    escapeHtml,
    getActiveBotColor,
    populateSelect,
    openConfirmModal,
    createSaveDock,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  let studioCtx = null;
  let saveDock = null;

  function renderPreview() {
    const snap = studioCtx?.snapshot;
    const gName = snap?.guild?.name || 'Discord Server';
    const prefix = $('genPrefix').value.trim() || '.';
    const lang = $('genLang').value;
    const hex = getActiveBotColor(snap);
    const logId = $('genLogChannel').value;
    const dramaId = $('genDramaChannel').value;
    const warnTh = Number($('genWarnThreshold').value) || 0;
    const aiCtx = $('genAiContext').value.trim();

    const chName = (id) => {
      const ch = (snap?.channels?.text || []).find((c) => c.id === id);
      return ch ? `#${ch.name}` : t('Desactivado', 'Disabled');
    };

    const card = $('genPreviewCard');
    card.style.borderLeftColor = hex;
    card.innerHTML = `
      <div class="dc-v2-h3">${escapeHtml(t('Configuración del servidor', 'Server setup'))}</div>
      <div class="dc-v2-sub">${escapeHtml(gName)}</div>
      <div class="dc-v2-sep"></div>
      <div class="dc-fields">
        <div><div class="dc-field-name">${escapeHtml(t('Prefijo', 'Prefix'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(prefix)}</code></div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Idioma', 'Language'))}</div><div class="dc-field-val">${lang === 'en' ? 'English (en)' : 'Español (es)'}</div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Logs', 'Logs'))}</div><div class="dc-field-val">${escapeHtml(chName(logId))}</div></div>
        <div><div class="dc-field-name">Drama Watcher</div><div class="dc-field-val">${escapeHtml(chName(dramaId))}</div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Auto-mute warns', 'Warn auto-mute'))}</div><div class="dc-field-val">${warnTh > 0 ? `${warnTh} warns` : t('Desactivado', 'Disabled')}</div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Contexto IA', 'AI Context'))}</div><div class="dc-field-val">${escapeHtml(aiCtx ? (aiCtx.length > 48 ? `${aiCtx.slice(0, 45)}...` : aiCtx) : t('Sin definir', 'Not set'))}</div></div>
      </div>
    `;
  }

  function syncForm() {
    const snap = studioCtx?.snapshot;
    const gen = snap?.general || {};
    $('genPrefix').value = gen.prefix || '.';
    $('genLang').value = gen.lang === 'en' ? 'en' : 'es';
    populateSelect($('genLogChannel'), snap?.channels?.text, gen.logChannelId || '', t('Desactivado', 'Disabled'), '#');
    populateSelect($('genDramaChannel'), snap?.channels?.text, gen.dramaChannelId || '', t('Desactivado', 'Disabled'), '#');
    $('genWarnThreshold').value = String(gen.warnThreshold ?? 0);
    $('genWarnMuteMs').value = String(gen.warnMuteMs || 600000);
    $('genAiContext').value = gen.aiContext || '';
    $('genAiCounter').textContent = `${$('genAiContext').value.length}/1000`;
    $('genVoiceAutoStatus').checked = Boolean(gen.voiceAutoStatus);
    renderPreview();
  }

  for (const id of ['genPrefix', 'genLang', 'genLogChannel', 'genDramaChannel', 'genWarnThreshold', 'genWarnMuteMs', 'genAiContext', 'genVoiceAutoStatus']) {
    $(id)?.addEventListener('input', () => {
      if (id === 'genAiContext') $('genAiCounter').textContent = `${$('genAiContext').value.length}/1000`;
      renderPreview();
      saveDock?.setDirty(true);
      setStatus($('genStatus'), '');
    });
    $(id)?.addEventListener('change', () => {
      renderPreview();
      saveDock?.setDirty(true);
      setStatus($('genStatus'), '');
    });
  }

  $('srvResetAllBtn')?.addEventListener('click', async () => {
    const ok = await openConfirmModal({
      title: t('¿Restablecer todos los ajustes del servidor?', 'Reset all server settings?'),
      desc: t('Volverán a sus valores por defecto: prefijo ".", idioma español y sin canales de logs ni contexto IA.', 'Settings will return to defaults: "." prefix, Spanish language, and cleared logs and AI context.'),
      confirmLabel: t('Restablecer todo', 'Reset all')
    });
    if (!ok) return;

    const defaults = {
      prefix: '.',
      lang: 'es',
      logChannelId: null,
      dramaChannelId: null,
      warnThreshold: 0,
      warnMuteMs: 600000,
      aiContext: '',
      voiceAutoStatus: false
    };

    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      studioCtx.snapshot.general = { ...(studioCtx.snapshot.general || {}), ...defaults };
      syncForm();
      saveDock?.setDirty(false);
      setStatus($('genStatus'), t('Modo demo: ajustes restablecidos localmente.', 'Demo mode: settings reset locally.'), 'ok');
      return;
    }

    setStatus($('genStatus'), t('Restableciendo ajustes...', 'Resetting settings...'));
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/general`, {
      method: 'PUT',
      body: JSON.stringify(defaults)
    });
    if (res.ok && res.data?.general) {
      studioCtx.snapshot.general = res.data.general;
      studioCtx.syncSnapshotCache?.();
      syncForm();
      saveDock?.setDirty(false);
      setStatus($('genStatus'), t('Ajustes restablecidos.', 'Settings reset.'), 'ok');
    } else {
      setStatus($('genStatus'), res.data?.error || t('No se pudieron restablecer los ajustes.', 'Failed to reset settings.'), 'err');
    }
  });

  saveDock = createSaveDock({
    async onSave(dock) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('genStatus'), t('Modo demo: inicia sesión para guardar.', 'Demo mode: sign in to save.'), 'ok');
        dock.setDirty(false);
        return;
      }
      setStatus($('genStatus'), t('Guardando ajustes...', 'Saving settings...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/general`, {
        method: 'PUT',
        body: JSON.stringify({
          prefix: $('genPrefix').value.trim(),
          lang: $('genLang').value,
          logChannelId: $('genLogChannel').value || null,
          dramaChannelId: $('genDramaChannel').value || null,
          warnThreshold: Number($('genWarnThreshold').value) || 0,
          warnMuteMs: Number($('genWarnMuteMs').value) || 600000,
          aiContext: $('genAiContext').value,
          voiceAutoStatus: $('genVoiceAutoStatus').checked
        })
      });
      if (res.ok) {
        studioCtx.snapshot.general = res.data.general;
        studioCtx.syncSnapshotCache?.();
        syncForm();
        dock.setDirty(false);
        setStatus($('genStatus'), t('Ajustes guardados.', 'Settings saved.'), 'ok');
      } else {
        setStatus($('genStatus'), res.data?.error || t('No se pudieron guardar los ajustes.', 'Failed to save settings.'), 'err');
      }
    },
    onDiscard() {
      syncForm();
      setStatus($('genStatus'), '');
    }
  });

  studioCtx = initStudio({
    onSnapshot() { syncForm(); saveDock.setDirty(false); },
    onLangChange() { syncForm(); }
  });
})();
