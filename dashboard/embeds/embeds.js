(function () {
  const {
    $,
    t,
    escapeHtml,
    EMBED_SWATCHES,
    sanitizeSlug,
    populateSelect,
    renderEmbedMockHtml,
    attachMediaUrlHint,
    registerDirtyChecker,
    openConfirmModal,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  let currentEmbed = null;
  let selectedName = 'bienvenida';
  let studioCtx = null;
  let dirty = false;
  registerDirtyChecker(() => Boolean(dirty && studioCtx?.authenticated));

  function renderSwatches(activeColor) {
    const clean = (activeColor || '#ff383d').toLowerCase();
    const row = $('embColorSwatches');
    if (!row) return;
    row.innerHTML = EMBED_SWATCHES.map((hex) => `
      <button type="button" class="swatch-dot${hex === clean ? ' active' : ''}" data-swatch="${hex}" style="background:${hex};" aria-label="Color ${hex}"></button>
    `).join('') + `<input type="color" id="embColorPicker" class="color-picker-btn" value="${escapeHtml(clean)}">`;

    row.querySelectorAll('[data-swatch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentEmbed.color = btn.dataset.swatch;
        dirty = true;
        renderSwatches(currentEmbed.color);
        renderPreview();
      });
    });

    $('embColorPicker')?.addEventListener('input', (e) => {
      currentEmbed.color = e.target.value;
      dirty = true;
      renderSwatches(e.target.value);
      renderPreview();
    });
  }

  function syncThumbMini() {
    const raw = ($('embThumb').value || '').trim();
    const resolved = raw === '{user.avatar}' ? 'https://cdn.discordapp.com/embed/avatars/0.png' : (/^https?:\/\//i.test(raw) ? raw : '');
    $('embThumbPrev').innerHTML = resolved
      ? `<img src="${escapeHtml(resolved)}" alt="">`
      : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
  }

  function renderList() {
    const tpls = studioCtx?.snapshot?.embedTemplates || [];
    $('embList').innerHTML = tpls.map((item) => `
      <button type="button" class="item-chip${item.name === currentEmbed.name ? ' active' : ''}" data-emb-select="${escapeHtml(item.name)}">
        ${escapeHtml(item.name)}
      </button>
    `).join('');
  }

  function renderPreview() {
    const draft = {
      color: currentEmbed.color || '#ff383d',
      authorName: $('embAuthor').value,
      title: $('embTitle').value,
      description: $('embDescription').value,
      thumbnail: $('embThumb').value,
      image: $('embImage').value,
      footer: $('embFooter').value
    };
    $('embEditorBox').style.borderLeftColor = draft.color;
    const empty = !draft.title && !draft.description && !draft.image && !draft.authorName;
    $('embPreviewBox').innerHTML = empty
      ? `<div class="dc-v2-card"><div class="dc-v2-sub">${escapeHtml(t('Escribe un título o descripción para ver el embed.', 'Enter a title or description to preview.'))}</div></div>`
      : renderEmbedMockHtml(draft, { snapshot: studioCtx?.snapshot, user: studioCtx?.user });
  }

  function syncForm() {
    if (!currentEmbed) return;
    $('embName').value = currentEmbed.name || '';
    renderSwatches(currentEmbed.color || '#ff383d');
    $('embAuthor').value = currentEmbed.authorName || '';
    $('embTitle').value = currentEmbed.title || '';
    $('embDescription').value = currentEmbed.description || '';
    $('embDescCounter').textContent = `${$('embDescription').value.length}/4000`;
    $('embThumb').value = currentEmbed.thumbnail || '';
    $('embImage').value = currentEmbed.image || '';
    $('embFooter').value = currentEmbed.footer || '';
    syncThumbMini();
    populateSelect($('embSendChannel'), studioCtx?.snapshot?.channels?.text, studioCtx?.snapshot?.channels?.text?.[0]?.id || '', t('Selecciona canal', 'Select channel'), '#');
    renderList();
    renderPreview();
  }

  async function saveTemplate(andSend) {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('embStatus'), t('Modo demo activo. Inicia sesión para guardar plantillas.', 'Demo mode active. Sign in to save templates.'), 'ok');
      return;
    }
    const name = sanitizeSlug($('embName').value, 64);
    if (!name) {
      setStatus($('embStatus'), t('Indica un nombre clave válido.', 'Enter a valid template key name.'), 'err');
      return;
    }
    setStatus($('embStatus'), t('Guardando plantilla...', 'Saving template...'));
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/embeds`, {
      method: 'POST',
      body: JSON.stringify({
        name,
        color: currentEmbed.color || '#ff383d',
        authorName: $('embAuthor').value,
        title: $('embTitle').value,
        description: $('embDescription').value,
        thumbnail: $('embThumb').value,
        image: $('embImage').value,
        footer: $('embFooter').value
      })
    });
    if (!res.ok || !res.data?.template) {
      setStatus($('embStatus'), res.data?.error || t('Error guardando plantilla.', 'Failed to save template.'), 'err');
      return;
    }
    const saved = res.data.template;
    const tpls = studioCtx.snapshot.embedTemplates || [];
    const idx = tpls.findIndex((x) => x.name === saved.name);
    if (idx >= 0) tpls[idx] = saved;
    else tpls.push(saved);
    currentEmbed = structuredClone(saved);
    selectedName = saved.name;
    studioCtx.syncSnapshotCache?.();
    dirty = false;
    syncForm();

    if (andSend) {
      const chId = $('embSendChannel').value;
      if (!chId) {
        setStatus($('embStatus'), t('Plantilla guardada. Elige un canal para enviarla.', 'Template saved. Choose a channel to send it.'), 'err');
        return;
      }
      const sendRes = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/embeds/${encodeURIComponent(saved.name)}/send`, {
        method: 'POST',
        body: JSON.stringify({ channelId: chId })
      });
      setStatus(
        $('embStatus'),
        sendRes.ok ? t(`Plantilla "${saved.name}" enviada al canal.`, `Template "${saved.name}" sent to channel.`) : (sendRes.data?.error || t('No se pudo enviar.', 'Failed to send.')),
        sendRes.ok ? 'ok' : 'err'
      );
    } else {
      setStatus($('embStatus'), t(`Plantilla "${saved.name}" guardada.`, `Template "${saved.name}" saved.`), 'ok');
    }
  }

  function loadSnapshot(snap) {
    const tpls = snap.embedTemplates || [];
    const matched = tpls.find((x) => x.name === selectedName) || tpls[0] || {
      name: 'anuncio',
      title: '',
      description: '',
      color: '#ff383d',
      image: '',
      thumbnail: '',
      footer: '',
      authorName: ''
    };
    currentEmbed = structuredClone(matched);
    selectedName = currentEmbed.name;
    dirty = false;
    syncForm();
  }

  $('embList')?.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-emb-select]');
    if (!chip) return;
    if (dirty && studioCtx?.authenticated) {
      const ok = await openConfirmModal({
        title: t('¿Cambiar de plantilla sin guardar?', 'Switch template without saving?'),
        desc: t('Tienes cambios sin guardar en esta plantilla.', 'You have unsaved edits on this template.'),
        confirmLabel: t('Cambiar plantilla', 'Switch template')
      });
      if (!ok) return;
    }
    const found = (studioCtx.snapshot.embedTemplates || []).find((x) => x.name === chip.dataset.embSelect);
    if (found) {
      currentEmbed = structuredClone(found);
      selectedName = found.name;
      dirty = false;
      syncForm();
    }
  });

  $('embNewBtn')?.addEventListener('click', () => {
    const idx = (studioCtx.snapshot.embedTemplates?.length || 0) + 1;
    currentEmbed = { name: `plantilla-${idx}`, title: '', description: '', color: '#ff383d', image: '', thumbnail: '', footer: '', authorName: '' };
    selectedName = currentEmbed.name;
    syncForm();
  });

  $('embDeleteBtn')?.addEventListener('click', async () => {
    const name = sanitizeSlug($('embName').value, 64);
    if (!name || !studioCtx?.authenticated || !studioCtx?.selectedGuildId) return;
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/embeds/${encodeURIComponent(name)}/delete`, { method: 'POST' });
    if (res.ok) {
      studioCtx.snapshot.embedTemplates = studioCtx.snapshot.embedTemplates.filter((x) => x.name !== name);
      studioCtx.syncSnapshotCache?.();
      loadSnapshot(studioCtx.snapshot);
      setStatus($('embStatus'), t(`Plantilla "${name}" eliminada.`, `Template "${name}" deleted.`), 'ok');
    } else {
      setStatus($('embStatus'), res.data?.error || t('No se pudo eliminar.', 'Could not delete.'), 'err');
    }
  });

  for (const id of ['embAuthor', 'embTitle', 'embDescription', 'embThumb', 'embImage', 'embFooter']) {
    $(id)?.addEventListener('input', () => {
      if (id === 'embDescription') $('embDescCounter').textContent = `${$('embDescription').value.length}/4000`;
      if (id === 'embThumb') syncThumbMini();
      dirty = true;
      renderPreview();
    });
  }

  attachMediaUrlHint($('embThumb'));
  attachMediaUrlHint($('embImage'));

  document.querySelectorAll('.var-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const el = $('embDescription');
      const s = el.selectionStart ?? el.value.length;
      el.value = el.value.slice(0, s) + chip.textContent + el.value.slice(s);
      el.dispatchEvent(new Event('input'));
      el.focus();
    });
  });

  $('embSaveBtn')?.addEventListener('click', () => saveTemplate(false));
  $('embSendBtn')?.addEventListener('click', () => saveTemplate(true));

  studioCtx = initStudio({
    onSnapshot(snap) { loadSnapshot(snap); },
    onLangChange() { syncForm(); }
  });
})();
