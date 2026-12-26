(function () {
  const {
    $,
    t,
    isEn,
    escapeHtml,
    copyText,
    sanitizeSlug,
    formatEmojiHtml,
    getActiveBotColor,
    openConfirmModal,
    setStatus,
    apiFetch,
    createSaveDock,
    initStudio
  } = window.RedBotDash;

  const PRESET_EMOJIS = ['🎫', '🛠️', '⛔', '💎', '🔒', '❓', '📩', '🐛', '⚖️', '💬'];
  const DEMO_CATEGORIES = [
    { id: 'soporte-general', emoji: '🛠️', label: 'Soporte General', description: 'Dudas del servidor y ayuda técnica', bodyText: 'Resuelve dudas sobre comandos, errores o funcionamiento del servidor.', categoryId: '', supportRoleId: '' },
    { id: 'reportes', emoji: '⛔', label: 'Reportes', description: 'Reporta usuarios o bugs con pruebas', bodyText: 'Reporta a un usuario o incidente adjuntando capturas o clips como prueba.', categoryId: '', supportRoleId: '' },
    { id: 'tienda-vip', emoji: '💎', label: 'Compras y VIP', description: 'Consultas de rangos, pagos o beneficios', bodyText: 'Atención directa para dudas sobre rangos VIP, compras o entregas.', categoryId: '', supportRoleId: '' }
  ];

  let studioCtx = null;
  let saveDock = null;
  let ticketData = null;
  let ticketSeq = 0;

  const state = {
    mode: 'menu',
    previewTab: 'panel',
    previewMenuOpen: false,
    previewClaimed: false,
    selectedPreviewCatId: 'soporte-general',
    categories: structuredClone(DEMO_CATEGORIES),
    lastDeletedCat: null
  };

  function slugify(str, idx) {
    return sanitizeSlug(str, 32) || `cat-${idx + 1}`;
  }

  function uniqueCategoryId(label, idx, list = state.categories, excludeIdx = -1) {
    const base = slugify(label, idx);
    const used = new Set(list.filter((_, i) => i !== excludeIdx).map((c) => c && c.id).filter(Boolean));
    if (!used.has(base)) return base;
    let suffix = 2;
    while (used.has(`${base}-${suffix}`)) suffix++;
    return `${base}-${suffix}`;
  }

  function formatOptionsText(cats) {
    return (cats || [])
      .map((c) => {
        const parts = [];
        if (c.emoji) parts.push(c.emoji);
        parts.push(c.label || '');
        if (c.description && c.bodyText && c.description !== c.bodyText) {
          parts.push(c.description, c.bodyText);
        } else if (c.bodyText || c.description) {
          parts.push(c.bodyText || c.description);
        }
        return parts.join(' | ');
      })
      .join('\n');
  }

  function parseOptionsText(text) {
    const lines = String(text || '').split(/\r?\n|;/).map((s) => s.trim()).filter(Boolean);
    const result = [];
    for (let i = 0; i < lines.length && result.length < 25; i++) {
      const line = lines[i];
      let emoji = '';
      let label = '';
      let description = '';
      let bodyText = '';
      if (line.includes('|')) {
        const parts = line.split('|').map((p) => p.trim());
        const first = parts[0] || '';
        const looksEmoji = /^<a?:[a-zA-Z0-9_~]+:\d{15,22}>$/.test(first) || (first.length <= 16 && !/[a-zA-Z0-9]/.test(first));
        let cursor = 0;
        if (parts.length >= 2 && looksEmoji) {
          emoji = first;
          cursor = 1;
        }
        label = (parts[cursor] || '').slice(0, 80);
        const seg1 = (parts[cursor + 1] || '').slice(0, 100);
        const seg2 = (parts[cursor + 2] || '').slice(0, 300);
        description = seg1;
        bodyText = seg2 || seg1;
      } else {
        label = line.slice(0, 80);
      }
      if (!label) continue;
      result.push({
        id: uniqueCategoryId(label, result.length, result),
        emoji,
        label,
        description,
        bodyText,
        categoryId: '',
        supportRoleId: ''
      });
    }
    return result;
  }

  function activeData() {
    return ticketData || {
      channels: studioCtx?.snapshot?.channels || { categories: [], text: [] },
      roles: studioCtx?.snapshot?.roles || [],
      emojis: studioCtx?.snapshot?.emojis || [],
      ticketConfig: studioCtx?.snapshot?.ticketConfig || {},
      stats: studioCtx?.snapshot?.ticketStats || { open: 3, closed: 42 }
    };
  }

  function buildSelectHtml(items, selectedVal, emptyLabel, prefix = '') {
    let html = `<option value="">${escapeHtml(emptyLabel)}</option>`;
    for (const item of items || []) {
      const sel = String(selectedVal || '') === String(item.id) ? ' selected' : '';
      html += `<option value="${escapeHtml(item.id)}"${sel}>${escapeHtml(prefix + item.name)}</option>`;
    }
    return html;
  }

  function buildEmojiOptions(selectedEmoji) {
    const guildEmojis = activeData().emojis || [];
    let html = `<option value="">${escapeHtml(t('Elegir emoji rápido...', 'Quick emoji picker...'))}</option>`;
    for (const e of PRESET_EMOJIS) {
      html += `<option value="${escapeHtml(e)}"${selectedEmoji === e ? ' selected' : ''}>${escapeHtml(e)}</option>`;
    }
    for (const ge of guildEmojis) {
      html += `<option value="${escapeHtml(ge.identifier)}"${selectedEmoji === ge.identifier ? ' selected' : ''}>:${escapeHtml(ge.name)}:</option>`;
    }
    return html;
  }

  function renderUndoBar() {
    const bar = $('catUndoBar');
    const txt = $('catUndoText');
    if (!bar || !txt) return;
    if (!state.lastDeletedCat) {
      bar.hidden = true;
      txt.textContent = '';
      return;
    }
    const label = state.lastDeletedCat.item?.label || t('sin nombre', 'unnamed');
    txt.innerHTML = isEn()
      ? `Removed category <strong>${escapeHtml(label)}</strong>.`
      : `Categoría <strong>${escapeHtml(label)}</strong> eliminada.`;
    bar.hidden = false;
  }

  function syncPreviewCatSelect() {
    const sel = $('previewCatSelect');
    if (!sel) return;
    sel.innerHTML = '';
    if (state.mode === 'menu' && state.categories.length) {
      state.categories.forEach((c, i) => {
        const opt = document.createElement('option');
        opt.value = c.id || slugify(c.label, i);
        opt.textContent = c.label || `#${i + 1}`;
        sel.appendChild(opt);
      });
      if ([...sel.options].some((o) => o.value === state.selectedPreviewCatId)) {
        sel.value = state.selectedPreviewCatId;
      } else {
        state.selectedPreviewCatId = sel.options[0]?.value || 'General';
      }
    } else {
      const opt = document.createElement('option');
      opt.value = $('panelButtonCat')?.value.trim() || 'General';
      opt.textContent = opt.value;
      sel.appendChild(opt);
      state.selectedPreviewCatId = opt.value;
    }
  }

  function renderCategoryEditors() {
    const data = activeData();
    $('catCountNum').textContent = String(state.categories.length);
    $('addCatBtn').disabled = state.categories.length >= 25;
    const container = $('catItems');
    container.innerHTML = '';

    if (!state.categories.length) {
      const empty = document.createElement('p');
      empty.className = 'field-hint';
      empty.textContent = t('No hay categorías en el menú todavía. Pulsa "+ Añadir categoría" o carga la plantilla.', 'No menu categories yet. Click "+ Add category" or load a template.');
      container.appendChild(empty);
    }

    state.categories.forEach((cat, idx) => {
      const card = document.createElement('div');
      card.className = 'rr-row-card';
      card.dataset.index = String(idx);
      const emojiId = `cat-${idx}-emoji`;
      const labelId = `cat-${idx}-label`;
      const descId = `cat-${idx}-desc`;
      const bodyId = `cat-${idx}-body`;
      const discordCatId = `cat-${idx}-discord-cat`;
      const roleId = `cat-${idx}-role`;

      card.innerHTML = `
        <div class="rr-row-top">
          <span class="rr-row-idx">#${idx + 1} · ${escapeHtml(cat.label || t('Nueva categoría', 'New category'))}</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="icon-btn" data-act="up" aria-label="${escapeHtml(t('Subir', 'Move up'))}" ${idx === 0 ? 'disabled' : ''}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg>
            </button>
            <button type="button" class="icon-btn" data-act="down" aria-label="${escapeHtml(t('Bajar', 'Move down'))}" ${idx === state.categories.length - 1 ? 'disabled' : ''}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <button type="button" class="icon-btn danger" data-act="del" aria-label="${escapeHtml(t('Eliminar', 'Remove'))}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field">
            <label for="${emojiId}">${escapeHtml(t('Emoji', 'Emoji'))}</label>
            <div class="emoji-row">
              <input type="text" id="${emojiId}" class="ctrl-input" data-field="emoji" value="${escapeHtml(cat.emoji || '')}" placeholder="🎫" maxlength="64">
              <select class="ctrl-select" data-act="pick-emoji">${buildEmojiOptions(cat.emoji)}</select>
            </div>
          </div>
          <div class="field">
            <label for="${labelId}">${escapeHtml(t('Nombre (label)', 'Name (label)'))}</label>
            <input type="text" id="${labelId}" class="ctrl-input" data-field="label" value="${escapeHtml(cat.label || '')}" maxlength="80">
          </div>
          <div class="field full">
            <label for="${descId}">${escapeHtml(t('Subtexto del desplegable (máx 100)', 'Dropdown subtext (max 100)'))}</label>
            <input type="text" id="${descId}" class="ctrl-input" data-field="description" value="${escapeHtml(cat.description || '')}" maxlength="100">
          </div>
          <div class="field full">
            <label for="${bodyId}">${escapeHtml(t('Descripción larga en el panel (máx 300)', 'Panel body description (max 300)'))}</label>
            <input type="text" id="${bodyId}" class="ctrl-input" data-field="bodyText" value="${escapeHtml(cat.bodyText || '')}" maxlength="300">
          </div>
          <div class="field">
            <label for="${discordCatId}">${escapeHtml(t('Categoría Discord destino', 'Target Discord category'))}</label>
            <select id="${discordCatId}" class="ctrl-select" data-field="categoryId">${buildSelectHtml(data.channels?.categories, cat.categoryId, t('Usar por defecto', 'Use server default'))}</select>
          </div>
          <div class="field">
            <label for="${roleId}">${escapeHtml(t('Rol soporte específico', 'Specific support role'))}</label>
            <select id="${roleId}" class="ctrl-select" data-field="supportRoleId">${buildSelectHtml(data.roles, cat.supportRoleId, t('Usar por defecto', 'Use server default'), '@')}</select>
          </div>
        </div>
      `;
      container.appendChild(card);
    });

    syncPreviewCatSelect();
  }

  function renderPreview() {
    const accent = getActiveBotColor(studioCtx?.snapshot);
    $('previewPanelView').style.borderLeftColor = accent;
    $('previewTicketView').style.borderLeftColor = accent;

    const title = $('panelTitle').value.trim() || t('Soporte', 'Support');
    const intro = $('panelDescription').value.trim();

    if (state.mode === 'menu') {
      const placeholder = $('panelPlaceholder').value.trim() || t('Abrir Tickets', 'Open Tickets');
      const optionLines = state.categories
        .filter((c) => (c.label || '').trim() && ((c.bodyText || '').trim() || (c.description || '').trim()))
        .map((c) => {
          const em = c.emoji ? `${formatEmojiHtml(c.emoji)} ` : '';
          const desc = escapeHtml((c.bodyText || c.description || '').trim());
          return `<div class="dc-v2-line">» ${em}<strong>${escapeHtml(c.label.trim())}:</strong> <em>${desc}</em></div>`;
        })
        .join('');

      const defaultIntro = escapeHtml(t('Selecciona una categoría abajo para abrir un ticket privado con el equipo.', 'Select a category below to open a private ticket with our team.'));
      const bodyHtml = `${intro ? `<div class="dc-v2-line">${escapeHtml(intro)}</div>` : ''}${optionLines}` || `<div class="dc-v2-line">${defaultIntro}</div>`;

      const menuOptsHtml = state.categories
        .filter((c) => (c.label || '').trim())
        .slice(0, 25)
        .map((c, idx) => {
          const id = c.id || slugify(c.label, idx);
          return `
            <button type="button" class="dc-select-opt" data-opt-id="${escapeHtml(id)}">
              ${c.emoji ? `<span class="dc-select-opt-emoji">${formatEmojiHtml(c.emoji)}</span>` : ''}
              <span>
                <span class="dc-select-opt-title">${escapeHtml(c.label.trim())}</span>
                ${c.description ? `<span class="dc-select-opt-desc">${escapeHtml(c.description.trim())}</span>` : ''}
              </span>
            </button>
          `;
        })
        .join('');

      $('previewPanelView').innerHTML = `
        <div class="dc-v2-h3">${escapeHtml(title)}</div>
        <div class="dc-v2-sep"></div>
        <div class="dc-v2-text">${bodyHtml}</div>
        <div class="dc-select-wrap">
          <button type="button" class="dc-select-btn" id="dcSelectTrigger" aria-expanded="${state.previewMenuOpen ? 'true' : 'false'}">
            <span>${escapeHtml(placeholder)}</span>
            <span>▾</span>
          </button>
          <div class="dc-select-menu${state.previewMenuOpen ? ' open' : ''}" id="dcSelectDropdown">
            ${menuOptsHtml || `<div class="dc-select-empty">${escapeHtml(t('Añade al menos 1 categoría para previsualizar el menú.', 'Add at least 1 category to preview the menu.'))}</div>`}
          </div>
        </div>
      `;
    } else {
      const desc = intro || t('Pulsa el botón para abrir un ticket privado con el equipo.', 'Press the button below to open a private ticket with our team.');
      const cat = $('panelButtonCat').value.trim() || 'General';
      const btnLabel = $('panelButtonLabel').value.trim() || t('Abrir ticket', 'Open ticket');
      const showCatSub = cat.toLowerCase() !== 'general';
      $('previewPanelView').innerHTML = `
        <div class="dc-v2-h3">${escapeHtml(title)}</div>
        <div class="dc-v2-sep"></div>
        <div class="dc-v2-text">${escapeHtml(desc)}</div>
        ${showCatSub ? `<div class="dc-v2-sub">${escapeHtml(t(`Categoría: ${cat}`, `Category: ${cat}`))}</div>` : ''}
        <div class="dc-btn-row">
          <button type="button" class="dc-btn dc-btn-danger" id="dcOpenSingleBtn">${escapeHtml(btnLabel)}</button>
        </div>
      `;
    }

    const selectedCatObj = state.mode === 'menu'
      ? state.categories.find((c, i) => (c.id || slugify(c.label, i)) === state.selectedPreviewCatId) || state.categories[0]
      : null;
    const ticketCatLabel = selectedCatObj?.label || $('panelButtonCat').value.trim() || 'General';
    const welcome = $('cfgWelcome').value.trim() || t('Describe tu consulta y un miembro del equipo te atenderá pronto.', 'Describe your question and a staff member will assist you shortly.');
    const openerName = studioCtx?.user ? `@${studioCtx.user.username}` : t('@usuario', '@user');
    const statusCode = state.previewClaimed ? t('Reclamado', 'Claimed') : t('Abierto', 'Open');

    const formEnabled = Boolean($('cfgFormEnabled')?.checked);
    const rawFormQuestions = parseFormQuestionsText($('cfgFormQuestions')?.value || '');
    const formBlockHtml = formEnabled
      ? (() => {
          const qs = rawFormQuestions.length ? rawFormQuestions : [t('Describe tu consulta o problema', 'Describe your request or issue')];
          return `<div class="dc-v2-sep"></div>` +
            `<div class="dc-v2-sub" style="margin-bottom:4px;font-weight:600;">${escapeHtml(t('Formulario previo', 'Pre-open form'))}</div>` +
            qs.map((q) => `<div class="dc-v2-line"><strong>${escapeHtml(q)}:</strong> <em>${escapeHtml(t('Respuesta del usuario...', 'User answer...'))}</em></div>`).join('');
        })()
      : '';

    $('previewTicketView').innerHTML = `
      <div class="dc-v2-h3">Ticket #0001</div>
      <div class="dc-v2-sub">${escapeHtml(ticketCatLabel)}</div>
      <div class="dc-v2-sep"></div>
      <div class="dc-v2-text">${escapeHtml(welcome)}</div>
      ${formBlockHtml}
      <div class="dc-v2-sep"></div>
      <div class="dc-fields">
        <div><div class="dc-field-name">${escapeHtml(t('Usuario', 'User'))}</div><div class="dc-field-val"><span class="dc-mention">${escapeHtml(openerName)}</span></div></div>
        <div><div class="dc-field-name">${escapeHtml(t('Estado', 'Status'))}</div><div class="dc-field-val"><span class="dc-code">${escapeHtml(statusCode)}</span></div></div>
        ${state.previewClaimed ? `<div><div class="dc-field-name">${escapeHtml(t('Atendido por', 'Claimed by'))}</div><div class="dc-field-val"><span class="dc-mention">${escapeHtml(openerName)}</span></div></div>` : ''}
      </div>
      <div class="dc-btn-row">
        <button type="button" class="dc-btn dc-btn-secondary" id="dcClaimBtn" ${state.previewClaimed ? 'disabled' : ''}>${escapeHtml(state.previewClaimed ? t('Reclamado', 'Claimed') : t('Reclamar', 'Claim'))}</button>
        <button type="button" class="dc-btn dc-btn-secondary">${escapeHtml(t('Añadir usuario', 'Add user'))}</button>
        <button type="button" class="dc-btn dc-btn-secondary">${escapeHtml(t('Transcripción', 'Transcript'))}</button>
        <button type="button" class="dc-btn dc-btn-danger">${escapeHtml(t('Cerrar', 'Close'))}</button>
      </div>
    `;
  }

  function parseFormQuestionsText(raw) {
    return String(raw || '')
      .split(/\r?\n/)
      .map((line) => line.trim().slice(0, 45))
      .filter(Boolean)
      .slice(0, 3);
  }

  function syncFormQuestionsUI() {
    const enabled = Boolean($('cfgFormEnabled')?.checked);
    if ($('cfgFormQuestionsWrap')) $('cfgFormQuestionsWrap').hidden = !enabled;
    const count = parseFormQuestionsText($('cfgFormQuestions')?.value || '').length;
    if ($('formQCounter')) $('formQCounter').textContent = `${count}/3`;
  }

  function populateFormFromData() {
    const data = activeData();
    const cfg = data.ticketConfig || {};
    const { populateSelect } = window.RedBotDash;

    populateSelect($('cfgCategory'), data.channels?.categories, cfg.categoryId || '', t('Sin categoría fija (automática)', 'No fixed category (auto)'));
    populateSelect($('cfgLogChannel'), data.channels?.text, cfg.logChannelId || '', t('Sin canal de logs', 'No logs channel'), '#');
    populateSelect($('cfgSupportRole'), data.roles, cfg.supportRoleId || '', t('Sin rol de soporte', 'No support role'), '@');
    populateSelect($('panelChannel'), data.channels?.text, data.channels?.text?.[0]?.id || '', t('Selecciona un canal', 'Select a channel'), '#');

    $('cfgEnabled').checked = Boolean(cfg.enabled);
    if ($('cfgFormEnabled')) $('cfgFormEnabled').checked = Boolean(cfg.formEnabled);
    if ($('cfgFormQuestions')) {
      $('cfgFormQuestions').value = Array.isArray(cfg.formQuestions) ? cfg.formQuestions.join('\n') : '';
    }
    syncFormQuestionsUI();
    $('cfgWelcome').value = cfg.welcomeMessage || t('Describe tu consulta y un miembro del equipo te atenderá pronto.', 'Describe your question and a staff member will assist you shortly.');
    $('welcomeCounter').textContent = `${$('cfgWelcome').value.length}/1500`;
    $('statOpen').textContent = String(data.stats?.open ?? 0);
    $('statClosed').textContent = String(data.stats?.closed ?? 0);

    if (!$('panelTitle').value.trim()) $('panelTitle').value = t('Soporte', 'Support');
    $('panelPlaceholder').value = cfg.panelPlaceholder || t('Abrir Tickets', 'Open Tickets');
    if (!$('panelButtonLabel').value.trim()) $('panelButtonLabel').value = t('Abrir ticket', 'Open ticket');

    if (Array.isArray(cfg.categories) && cfg.categories.length) {
      state.categories = cfg.categories.map((c) => ({ ...c }));
    } else if (!studioCtx?.authenticated) {
      state.categories = structuredClone(DEMO_CATEGORIES);
    } else {
      state.categories = [];
    }

    if (state.categories.length) {
      state.selectedPreviewCatId = state.categories[0].id || state.categories[0].label;
    }
    state.lastDeletedCat = null;
    renderUndoBar();
    renderCategoryEditors();
    renderPreview();
    saveDock?.setDirty(false);
  }

  async function loadTicketsEndpoint(guildId) {
    if (!studioCtx?.authenticated || !guildId) {
      ticketData = null;
      populateFormFromData();
      return;
    }
    const seq = ++ticketSeq;
    const res = await apiFetch(`/api/tickets/${encodeURIComponent(guildId)}`);
    if (seq !== ticketSeq) return;
    if (res.ok && res.data) {
      ticketData = res.data;
      populateFormFromData();
    }
  }

  function setMode(mode) {
    state.mode = mode === 'button' ? 'button' : 'menu';
    const isMenu = state.mode === 'menu';
    $('modeMenuBtn').classList.toggle('active', isMenu);
    $('modeMenuBtn').setAttribute('aria-selected', String(isMenu));
    $('modeMenuBtn').setAttribute('tabindex', isMenu ? '0' : '-1');
    $('modeButtonBtn').classList.toggle('active', !isMenu);
    $('modeButtonBtn').setAttribute('aria-selected', String(!isMenu));
    $('modeButtonBtn').setAttribute('tabindex', isMenu ? '-1' : '0');
    $('modeFieldsWrap').setAttribute('aria-labelledby', isMenu ? 'modeMenuBtn' : 'modeButtonBtn');

    $('placeholderField').hidden = !isMenu;
    $('buttonLabelField').hidden = isMenu;
    $('buttonCatField').hidden = isMenu;
    $('menuCategoriesSection').hidden = !isMenu;
    renderCategoryEditors();
    renderPreview();
  }

  function setPreviewTab(tab) {
    state.previewTab = tab === 'ticket' ? 'ticket' : 'panel';
    const isPanel = state.previewTab === 'panel';
    $('tabPanelPreview').classList.toggle('active', isPanel);
    $('tabPanelPreview').setAttribute('aria-selected', String(isPanel));
    $('tabPanelPreview').setAttribute('tabindex', isPanel ? '0' : '-1');
    $('tabTicketPreview').classList.toggle('active', !isPanel);
    $('tabTicketPreview').setAttribute('aria-selected', String(!isPanel));
    $('tabTicketPreview').setAttribute('tabindex', isPanel ? '-1' : '0');
    $('previewPanelView').hidden = !isPanel;
    $('previewTicketView').hidden = isPanel;
  }

  function bindTablistKeys(tabs, onSelect) {
    tabs.forEach((tab, index) => {
      tab.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (index + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx === null) return;
        e.preventDefault();
        onSelect(nextIdx);
        tabs[nextIdx].focus();
      });
    });
  }

  // Event wiring
  for (const id of ['cfgEnabled', 'cfgCategory', 'cfgLogChannel', 'cfgSupportRole']) {
    $(id)?.addEventListener('change', () => saveDock?.setDirty(true));
  }

  $('cfgFormEnabled')?.addEventListener('change', () => {
    syncFormQuestionsUI();
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cfgFormQuestions')?.addEventListener('input', () => {
    syncFormQuestionsUI();
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('cfgWelcome')?.addEventListener('input', () => {
    $('welcomeCounter').textContent = `${$('cfgWelcome').value.length}/1500`;
    saveDock?.setDirty(true);
    renderPreview();
  });

  for (const id of ['panelTitle', 'panelPlaceholder', 'panelButtonLabel', 'panelDescription']) {
    $(id)?.addEventListener('input', () => {
      saveDock?.setDirty(true);
      renderPreview();
    });
  }

  $('panelButtonCat')?.addEventListener('input', () => {
    saveDock?.setDirty(true);
    syncPreviewCatSelect();
    renderPreview();
  });

  $('modeMenuBtn')?.addEventListener('click', () => setMode('menu'));
  $('modeButtonBtn')?.addEventListener('click', () => setMode('button'));
  $('tabPanelPreview')?.addEventListener('click', () => setPreviewTab('panel'));
  $('tabTicketPreview')?.addEventListener('click', () => setPreviewTab('ticket'));
  bindTablistKeys([$('modeMenuBtn'), $('modeButtonBtn')], (idx) => setMode(idx === 0 ? 'menu' : 'button'));
  bindTablistKeys([$('tabPanelPreview'), $('tabTicketPreview')], (idx) => setPreviewTab(idx === 0 ? 'panel' : 'ticket'));

  $('previewCatSelect')?.addEventListener('change', (e) => {
    state.selectedPreviewCatId = e.target.value;
    state.previewClaimed = false;
    renderPreview();
  });

  $('previewPanelView')?.addEventListener('click', (e) => {
    if (e.target.closest('#dcSelectTrigger')) {
      state.previewMenuOpen = !state.previewMenuOpen;
      renderPreview();
      return;
    }
    const optBtn = e.target.closest('[data-opt-id]');
    if (optBtn) {
      state.selectedPreviewCatId = optBtn.getAttribute('data-opt-id');
      state.previewMenuOpen = false;
      state.previewClaimed = false;
      $('previewCatSelect').value = state.selectedPreviewCatId;
      setPreviewTab('ticket');
      renderPreview();
      return;
    }
    if (e.target.closest('#dcOpenSingleBtn')) {
      state.previewClaimed = false;
      setPreviewTab('ticket');
      renderPreview();
    }
  });

  $('previewTicketView')?.addEventListener('click', (e) => {
    if (e.target.closest('#dcClaimBtn')) {
      state.previewClaimed = true;
      renderPreview();
    }
  });

  $('catItems')?.addEventListener('input', (e) => {
    const card = e.target.closest('.rr-row-card');
    if (!card) return;
    const idx = Number(card.dataset.index);
    const field = e.target.getAttribute('data-field');
    if (!field || !state.categories[idx]) return;
    state.categories[idx][field] = e.target.value;
    if (field === 'label') {
      state.categories[idx].id = uniqueCategoryId(e.target.value, idx, state.categories, idx);
      const badge = card.querySelector('.rr-row-idx');
      if (badge) badge.textContent = `#${idx + 1} · ${e.target.value || t('Nueva categoría', 'New category')}`;
      syncPreviewCatSelect();
    }
    saveDock?.setDirty(true);
    renderPreview();
  });

  $('catItems')?.addEventListener('change', (e) => {
    const card = e.target.closest('.rr-row-card');
    if (!card) return;
    const idx = Number(card.dataset.index);
    if (!state.categories[idx]) return;
    if (e.target.getAttribute('data-act') === 'pick-emoji' && e.target.value) {
      state.categories[idx].emoji = e.target.value;
      const input = card.querySelector('[data-field="emoji"]');
      if (input) input.value = e.target.value;
      saveDock?.setDirty(true);
      renderPreview();
      return;
    }
    const field = e.target.getAttribute('data-field');
    if (field) {
      state.categories[idx][field] = e.target.value;
      saveDock?.setDirty(true);
      renderPreview();
    }
  });

  $('catItems')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const card = btn.closest('.rr-row-card');
    if (!card) return;
    const idx = Number(card.dataset.index);
    const act = btn.getAttribute('data-act');
    if (act === 'up' && idx > 0) {
      [state.categories[idx - 1], state.categories[idx]] = [state.categories[idx], state.categories[idx - 1]];
    } else if (act === 'down' && idx < state.categories.length - 1) {
      [state.categories[idx + 1], state.categories[idx]] = [state.categories[idx], state.categories[idx + 1]];
    } else if (act === 'del') {
      const [removed] = state.categories.splice(idx, 1);
      if (removed) {
        state.lastDeletedCat = { item: structuredClone(removed), index: idx };
        renderUndoBar();
      }
    } else {
      return;
    }
    saveDock?.setDirty(true);
    renderCategoryEditors();
    renderPreview();
  });

  $('undoCatBtn')?.addEventListener('click', () => {
    if (!state.lastDeletedCat) return;
    if (state.categories.length >= 25) {
      setStatus($('panelStatus'), t('Máximo 25 categorías alcanzado. Elimina una antes de deshacer.', 'Maximum 25 categories reached. Remove one before undoing.'), 'err');
      return;
    }
    const { item, index } = state.lastDeletedCat;
    const targetIdx = Math.max(0, Math.min(index, state.categories.length));
    const restored = structuredClone(item);
    restored.id = uniqueCategoryId(restored.label, targetIdx, state.categories);
    state.categories.splice(targetIdx, 0, restored);
    state.lastDeletedCat = null;
    saveDock?.setDirty(true);
    renderUndoBar();
    renderCategoryEditors();
    renderPreview();
  });

  $('addCatBtn')?.addEventListener('click', () => {
    if (state.categories.length >= 25) return;
    const n = state.categories.length + 1;
    const label = t(`Categoría ${n}`, `Category ${n}`);
    state.categories.push({
      id: uniqueCategoryId(label, n - 1),
      emoji: '🎫',
      label,
      description: t('Subtexto breve en el desplegable', 'Short subtext in dropdown'),
      bodyText: t('Explica aquí cuándo abrir esta categoría.', 'Explain when to use this category.'),
      categoryId: '',
      supportRoleId: ''
    });
    saveDock?.setDirty(true);
    renderCategoryEditors();
    renderPreview();
  });

  $('loadTemplateBtn')?.addEventListener('click', async () => {
    if (state.categories.length > 0) {
      const ok = await openConfirmModal({
        title: t('¿Cargar plantilla predeterminada?', 'Load default template?'),
        desc: t('Esto reemplazará las categorías actuales por las 3 categorías de plantilla.', 'This will replace your current menu categories with the 3 default categories.'),
        confirmLabel: t('Reemplazar categorías', 'Replace categories')
      });
      if (!ok) return;
    }
    state.lastDeletedCat = null;
    renderUndoBar();
    state.categories = structuredClone(DEMO_CATEGORIES);
    saveDock?.setDirty(true);
    renderCategoryEditors();
    renderPreview();
  });

  $('toggleImportBtn')?.addEventListener('click', () => {
    const willOpen = $('importBox').hidden;
    if (willOpen) {
      $('importTextarea').value = formatOptionsText(state.categories);
    }
    $('importBox').hidden = !willOpen;
    $('toggleImportBtn').setAttribute('aria-expanded', String(willOpen));
  });

  $('applyImportBtn')?.addEventListener('click', () => {
    state.lastDeletedCat = null;
    renderUndoBar();
    state.categories = parseOptionsText($('importTextarea').value);
    $('importBox').hidden = true;
    $('toggleImportBtn').setAttribute('aria-expanded', 'false');
    saveDock?.setDirty(true);
    renderCategoryEditors();
    renderPreview();
  });

  $('copySetupBtn')?.addEventListener('click', async () => {
    const ok = await copyText(formatOptionsText(state.categories));
    setStatus(
      $('panelStatus'),
      ok ? t('Formato copiado al portapapeles.', 'Format copied to clipboard.') : t('No se pudo copiar; usa "Importar / Exportar texto".', 'Could not copy; use "Import / Export text".'),
      ok ? 'ok' : 'err'
    );
  });

  $('publishPanelBtn')?.addEventListener('click', async () => {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('panelStatus'), t('Modo demo activo. Inicia sesión para publicar en Discord.', 'Demo mode active. Sign in to publish to Discord.'), 'ok');
      return;
    }
    const channelId = $('panelChannel').value;
    if (!channelId) {
      setStatus($('panelStatus'), t('Selecciona un canal destino primero.', 'Select a target channel first.'), 'err');
      return;
    }
    $('publishPanelBtn').disabled = true;
    setStatus($('panelStatus'), t('Publicando panel en Discord...', 'Publishing panel to Discord...'));
    try {
      const isMenu = state.mode === 'menu';
      const body = {
        channelId,
        messageId: $('panelMessageId').value.trim() || undefined,
        title: $('panelTitle').value.trim() || t('Soporte', 'Support'),
        description: $('panelDescription').value.trim() || undefined,
        lang: isEn() ? 'en' : 'es',
        saveConfig: true,
        ...(isMenu
          ? { placeholder: $('panelPlaceholder').value.trim() || t('Abrir Tickets', 'Open Tickets'), categories: state.categories }
          : { mode: 'button', category: $('panelButtonCat').value.trim() || 'General', buttonLabel: $('panelButtonLabel').value.trim() || t('Abrir ticket', 'Open ticket') })
      };
      const res = await apiFetch(`/api/tickets/${encodeURIComponent(studioCtx.selectedGuildId)}/panel`, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      if (res.ok) {
        saveDock?.setDirty(false);
        if (res.data?.messageId) $('panelMessageId').value = res.data.messageId;
        setStatus($('panelStatus'), t(`Panel publicado en Discord (ID: ${res.data?.messageId || 'enviado'}).`, `Panel published to Discord (ID: ${res.data?.messageId || 'sent'}).`), 'ok');
      } else {
        setStatus($('panelStatus'), res.data?.error || t('No se pudo publicar el panel.', 'Failed to publish panel.'), 'err');
      }
    } finally {
      $('publishPanelBtn').disabled = false;
    }
  });

  saveDock = createSaveDock({
    async onSave(dock) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('configStatus'), t('Modo demo: inicia sesión para guardar.', 'Demo mode: sign in to save.'), 'ok');
        dock.setDirty(false);
        return;
      }
      setStatus($('configStatus'), t('Guardando configuración...', 'Saving configuration...'));
      const res = await apiFetch(`/api/tickets/${encodeURIComponent(studioCtx.selectedGuildId)}/config`, {
        method: 'PUT',
        body: JSON.stringify({
          enabled: $('cfgEnabled').checked,
          formEnabled: Boolean($('cfgFormEnabled')?.checked),
          formQuestions: parseFormQuestionsText($('cfgFormQuestions')?.value || ''),
          categoryId: $('cfgCategory').value || null,
          logChannelId: $('cfgLogChannel').value || null,
          supportRoleId: $('cfgSupportRole').value || null,
          welcomeMessage: $('cfgWelcome').value.trim(),
          panelPlaceholder: $('panelPlaceholder').value.trim() || t('Abrir Tickets', 'Open Tickets'),
          categories: state.categories
        })
      });
      if (res.ok) {
        if (ticketData) ticketData.ticketConfig = res.data.ticketConfig;
        if (studioCtx?.snapshot?.ticketConfig && res.data?.ticketConfig) {
          studioCtx.snapshot.ticketConfig = {
            ...studioCtx.snapshot.ticketConfig,
            enabled: Boolean(res.data.ticketConfig.enabled),
            formEnabled: Boolean(res.data.ticketConfig.formEnabled),
            formQuestions: Array.isArray(res.data.ticketConfig.formQuestions) ? res.data.ticketConfig.formQuestions : [],
            categoriesCount: Array.isArray(res.data.ticketConfig.categories) ? res.data.ticketConfig.categories.length : 0
          };
          studioCtx.syncSnapshotCache?.();
        }
        dock.setDirty(false);
        setStatus($('configStatus'), t('Configuración guardada.', 'Configuration saved.'), 'ok');
      } else {
        setStatus($('configStatus'), res.data?.error || t('Error al guardar.', 'Failed to save.'), 'err');
      }
    },
    onDiscard() {
      populateFormFromData();
      setStatus($('configStatus'), '');
    }
  });

  studioCtx = initStudio({
    onSnapshot(snap, ctx) {
      if (ctx.authenticated && ctx.selectedGuildId) {
        loadTicketsEndpoint(ctx.selectedGuildId);
      } else {
        ticketData = null;
        populateFormFromData();
      }
    },
    onGuildChange(guildId, ctx) {
      $('panelMessageId').value = '';
      setStatus($('panelStatus'), '');
      if (ctx.authenticated && guildId) loadTicketsEndpoint(guildId);
    },
    onLangChange() {
      populateFormFromData();
    }
  });
})();
