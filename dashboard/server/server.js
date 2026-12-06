(function () {
  const {
    $,
    t,
    escapeHtml,
    EMBED_SWATCHES,
    populateSelect,
    createSaveDock,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  let studioCtx = null;
  let saveDock = null;

  function activeHex() {
    const raw = ($('genBotColorHex')?.value || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
    return '#ff383d';
  }

  function renderBotColorSwatches() {
    const cur = activeHex();
    const box = $('botColorSwatches');
    if (!box) return;
    box.innerHTML = EMBED_SWATCHES.map((hex) => `
      <button type="button" class="swatch-dot${hex === cur ? ' active' : ''}" data-bswatch="${hex}" style="background:${hex};" aria-label="Color ${hex}"></button>
    `).join('');
  }

  function renderPreview() {
    const snap = studioCtx?.snapshot;
    const gName = snap?.guild?.name || 'Discord Server';
    const prefix = $('genPrefix').value.trim() || '.';
    const lang = $('genLang').value;
    const hex = activeHex();
    const isDefault = !$('genBotColorHex').value.trim() || hex === '#ff383d';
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
        <div><div class="dc-field-name">${escapeHtml(t('Color del bot', 'Bot color'))}</div><div class="dc-field-val"><code class="dc-code">${escapeHtml(isDefault ? '#FF383D' : hex.toUpperCase())}</code>${isDefault ? ` <span style="color:var(--dc-mute);font-size:0.78rem;">(${escapeHtml(t('defecto', 'default'))})</span>` : ''}</div></div>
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
    const customHex = /^#[0-9a-f]{6}$/i.test(gen.botColor || '') ? gen.botColor.toLowerCase() : '';
    $('genBotColorHex').value = customHex;
    $('genBotColorPicker').value = customHex || '#ff383d';
    renderBotColorSwatches();
    populateSelect($('genLogChannel'), snap?.channels?.text, gen.logChannelId || '', t('Desactivado', 'Disabled'), '#');
    populateSelect($('genDramaChannel'), snap?.channels?.text, gen.dramaChannelId || '', t('Desactivado', 'Disabled'), '#');
    $('genWarnThreshold').value = String(gen.warnThreshold ?? 0);
    $('genWarnMuteMs').value = String(gen.warnMuteMs || 600000);
    $('genAiContext').value = gen.aiContext || '';
    $('genAiCounter').textContent = `${$('genAiContext').value.length}/1000`;
    $('genVoiceAutoStatus').checked = Boolean(gen.voiceAutoStatus);
    renderPreview();
  }

  $('botColorSwatches')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bswatch]');
    if (!btn) return;
    const hex = btn.dataset.bswatch;
    $('genBotColorHex').value = hex === '#ff383d' ? '' : hex;
    $('genBotColorPicker').value = hex;
    renderBotColorSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

  $('genBotColorPicker')?.addEventListener('input', (e) => {
    $('genBotColorHex').value = e.target.value;
    renderBotColorSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

  $('genBotColorHex')?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    if (/^#[0-9a-f]{6}$/i.test(val)) $('genBotColorPicker').value = val;
    renderBotColorSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

  $('genBotColorReset')?.addEventListener('click', () => {
    $('genBotColorHex').value = '';
    $('genBotColorPicker').value = '#ff383d';
    renderBotColorSwatches();
    renderPreview();
    saveDock?.setDirty(true);
  });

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

  saveDock = createSaveDock({
    async onSave(dock) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('genStatus'), t('Modo demo: inicia sesión para guardar.', 'Demo mode: sign in to save.'), 'ok');
        dock.setDirty(false);
        return;
      }
      const rawColor = ($('genBotColorHex')?.value || '').trim();
      const botColorPayload = !rawColor || rawColor.toLowerCase() === '#ff383d' ? null : rawColor;
      setStatus($('genStatus'), t('Guardando ajustes...', 'Saving settings...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/general`, {
        method: 'PUT',
        body: JSON.stringify({
          prefix: $('genPrefix').value.trim(),
          lang: $('genLang').value,
          botColor: botColorPayload,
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
