(function () {
  const {
    $,
    t,
    escapeHtml,
    EMBED_SWATCHES,
    BG_PRESETS,
    formatDiscordInline,
    renderVarValues,
    populateSelect,
    renderEmbedMockHtml,
    renderWelcomeCardCanvas,
    attachMediaUrlHint,
    createSaveDock,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  const SURPRISE_THEMES = [
    { bgPreset: 'crimson', layout: 'classic', avatarShape: 'circle', overlayOpacity: 25, titleColor: '#ffffff', usernameColor: '#ffd4d5', subtitleColor: '#cbd5e1', ringColor: '#ff383d' },
    { bgPreset: 'indigo', layout: 'left', avatarShape: 'square', overlayOpacity: 20, titleColor: '#ffffff', usernameColor: '#c9cdfb', subtitleColor: '#a5b4fc', ringColor: '#5865f2' },
    { bgPreset: 'emerald', layout: 'right', avatarShape: 'circle', overlayOpacity: 30, titleColor: '#ecfdf5', usernameColor: '#6ee7b7', subtitleColor: '#cbd5e1', ringColor: '#23a55a' },
    { bgPreset: 'sunset', layout: 'text', avatarShape: 'circle', overlayOpacity: 35, titleColor: '#fef3c7', usernameColor: '#fde68a', subtitleColor: '#e2e8f0', ringColor: '#f0b132' }
  ];

  let activeKind = 'welcome';
  let msgSource = 'inline';
  let surpriseIdx = 0;
  let draft = null;
  let studioCtx = null;
  let saveDock = null;
  let cachedCardUrl = '';
  let avatarImgObj = null;
  let bgImgObj = null;
  let lastBgUrl = '';

  function cloneStateFromSnapshot(snap) {
    const normGreeting = (raw) => {
      const obj = structuredClone(raw || {});
      obj.embed = { enabled: false, fields: [], ...(obj.embed || {}) };
      if (!Array.isArray(obj.embed.fields)) obj.embed.fields = [];
      obj.card = { enabled: false, ...(obj.card || {}) };
      return obj;
    };
    return {
      welcome: normGreeting(snap.welcomeConfig),
      goodbye: normGreeting(snap.goodbyeConfig),
      birthday: structuredClone(snap.birthdayConfig || {}),
      joinRole: structuredClone(snap.joinRole || { roleId: null, ignoreBots: false })
    };
  }

  function currentBlock() {
    if (!draft) return null;
    return activeKind === 'goodbye' ? draft.goodbye : draft.welcome;
  }

  function markDirty() {
    saveDock?.setDirty(true);
    setStatus($('welStatus'), '');
  }

  function renderPresetGallery(activePreset) {
    const grid = $('cardBgPresetGrid');
    if (!grid) return;
    const current = activePreset || 'obsidian';
    grid.innerHTML = Object.entries(BG_PRESETS).map(([key, p]) => `
      <button type="button" class="preset-tile${key === current ? ' active' : ''}" data-preset="${escapeHtml(key)}" role="radio" aria-checked="${key === current ? 'true' : 'false'}">
        <span class="preset-swatch" style="background:radial-gradient(circle at 50% 42%, ${p.glow}, transparent 68%), linear-gradient(135deg, ${p.a}, ${p.b});"></span>
        <span class="preset-name">${escapeHtml(p.label || key)}</span>
      </button>
    `).join('');
  }

  function renderSwatches(activeColor) {
    const cleanActive = (activeColor || '#ff383d').toLowerCase();
    const row = $('embColorSwatches');
    if (!row) return;
    row.innerHTML = EMBED_SWATCHES.map((hex) => `
      <button type="button" class="swatch-dot${hex === cleanActive ? ' active' : ''}" data-swatch="${hex}" style="background:${hex};" aria-label="Color ${hex}"></button>
    `).join('') + `<input type="color" id="grEmbColorPicker" class="color-picker-btn" value="${escapeHtml(cleanActive)}" title="${escapeHtml(t('Color personalizado', 'Custom color'))}">`;

    row.querySelectorAll('[data-swatch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentBlock().embed.color = btn.dataset.swatch;
        renderSwatches(currentBlock().embed.color);
        renderPreview();
        markDirty();
      });
    });

    $('grEmbColorPicker')?.addEventListener('input', (e) => {
      currentBlock().embed.color = e.target.value;
      renderSwatches(e.target.value);
      renderPreview();
      markDirty();
    });
  }

  function renderEmbedFieldsEditor() {
    const block = currentBlock();
    const fields = block?.embed?.fields || [];
    const list = $('grEmbFieldsList');
    if (!list) return;
    list.innerHTML = fields.map((f, idx) => `
      <div class="dc-field-editor-row">
        <input type="text" class="ctrl-input" maxlength="256" data-ef-name="${idx}" value="${escapeHtml(f.name || '')}" placeholder="${escapeHtml(t('Nombre', 'Name'))}">
        <input type="text" class="ctrl-input" maxlength="1024" data-ef-val="${idx}" value="${escapeHtml(f.value || '')}" placeholder="${escapeHtml(t('Valor', 'Value'))}">
        <label class="sw" title="${escapeHtml(t('En línea', 'Inline'))}">
          <input type="checkbox" data-ef-inline="${idx}" ${f.inline ? 'checked' : ''}>
          <span class="sw-track"><span class="sw-thumb"></span></span>
        </label>
        <button type="button" class="icon-btn danger" data-ef-del="${idx}" aria-label="${escapeHtml(t('Quitar campo', 'Remove field'))}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `).join('');
  }

  function syncBgImageLoader(url) {
    const clean = String(url || '').trim();
    if (clean === lastBgUrl) return;
    lastBgUrl = clean;
    if (!/^https?:\/\//i.test(clean)) {
      bgImgObj = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (lastBgUrl === clean) { bgImgObj = img; renderPreview(); }
    };
    img.onerror = () => {
      if (lastBgUrl !== clean) return;
      const fallback = new Image();
      fallback.onload = () => {
        if (lastBgUrl === clean) { bgImgObj = fallback; renderPreview(); }
      };
      fallback.onerror = () => {
        if (lastBgUrl === clean) { bgImgObj = null; renderPreview(); }
      };
      fallback.src = clean;
    };
    img.src = clean;
  }

  function renderCanvasCard() {
    const block = currentBlock();
    const canvas = $('cardPreviewCanvas');
    if (!canvas || !block?.card) return;
    syncBgImageLoader(block.card.bgImage);
    renderWelcomeCardCanvas(canvas, block.card, {
      snapshot: studioCtx?.snapshot,
      user: studioCtx?.user,
      avatarImg: avatarImgObj,
      bgImg: bgImgObj
    });
    try {
      cachedCardUrl = canvas.toDataURL('image/png');
    } catch {
      cachedCardUrl = '';
    }
  }

  function renderPreview() {
    if (!draft) return;
    const snap = studioCtx?.snapshot;
    const user = studioCtx?.user;

    if (activeKind === 'birthday') {
      const msg = draft.birthday.message || '🎂 ¡Feliz cumpleaños {user}!';
      $('bdayPreviewBody').innerHTML = `<div class="dc-plain-content">${formatDiscordInline(renderVarValues(msg, snap, user))}</div>`;
      return;
    }

    if (activeKind === 'autorole') {
      const role = (snap?.roles || []).find((r) => r.id === draft.joinRole.roleId);
      const bots = draft.joinRole.ignoreBots
        ? t('Solo miembros humanos', 'Humans only (ignore bots)')
        : t('Todos (incluidos bots)', 'Everyone (including bots)');
      $('jrPreviewCard').innerHTML = `
        <div class="dc-v2-h3">${escapeHtml(t('Rol automático al entrar', 'Auto-role on join'))}</div>
        <div class="dc-v2-sep"></div>
        <div class="dc-fields">
          <div><div class="dc-field-name">${escapeHtml(t('Rol asignado', 'Assigned role'))}</div><div class="dc-field-val">${role ? `<span class="dc-role-pill" style="background:${role.color}24;color:${role.color};">@${escapeHtml(role.name)}</span>` : escapeHtml(t('Desactivado', 'Disabled'))}</div></div>
          <div><div class="dc-field-name">${escapeHtml(t('Filtro bots', 'Bot filter'))}</div><div class="dc-field-val">${escapeHtml(bots)}</div></div>
        </div>
      `;
      return;
    }

    const block = currentBlock();
    renderCanvasCard();

    const msgHtml = block.message
      ? `<div class="dc-plain-content">${formatDiscordInline(renderVarValues(block.message, snap, user))}</div>`
      : '';

    let embedObj = null;
    if (msgSource === 'template' && block.templateName) {
      const found = (snap?.embedTemplates || []).find((x) => x.name === block.templateName);
      if (found) embedObj = structuredClone(found);
    } else if (msgSource === 'inline' && block.embed?.enabled) {
      embedObj = structuredClone(block.embed);
    }

    let extraCardHtml = '';
    let needsCanvasFallback = false;
    if (block.card?.enabled) {
      const pos = block.card.position || 'auto';
      const canInlineInEmbed = embedObj && !embedObj.image && (pos === 'auto' || pos === 'embed');
      const cardSlotHtml = cachedCardUrl
        ? ''
        : '<div class="card-canvas-wrap" style="margin-top:8px;"><canvas data-preview-card-clone width="900" height="400"></canvas></div>';

      if (canInlineInEmbed) {
        if (cachedCardUrl) embedObj.image = cachedCardUrl;
        else needsCanvasFallback = 'embed';
      } else if (embedObj && pos === 'embed') {
        if (cachedCardUrl) embedObj.image = cachedCardUrl;
        else needsCanvasFallback = 'embed';
      } else if (!embedObj && pos === 'embed') {
        embedObj = {
          color: block.card.bgColor && block.card.bgColor.toLowerCase() !== '#1b1e25'
            ? block.card.bgColor
            : (snap?.general?.botColor || '#ff383d'),
          image: cachedCardUrl || ''
        };
        if (!cachedCardUrl) needsCanvasFallback = 'embed';
      } else {
        extraCardHtml = cachedCardUrl
          ? `<img src="${cachedCardUrl}" alt="Card" class="dc-embed-img" style="margin-top:8px;max-height:200px;border-radius:6px;">`
          : cardSlotHtml;
        if (!cachedCardUrl) needsCanvasFallback = 'attachment';
      }
    }

    let embedHtml = embedObj ? renderEmbedMockHtml(embedObj, { snapshot: snap, user }) : '';
    if (needsCanvasFallback === 'embed' && embedHtml) {
      embedHtml = embedHtml.replace(/<\/div>\s*$/, '<div class="card-canvas-wrap" style="margin-top:6px;"><canvas data-preview-card-clone width="900" height="400"></canvas></div></div>');
    }

    $('grPreviewBody').innerHTML = `${msgHtml}${embedHtml}${extraCardHtml}`
      || `<div class="dc-v2-sub">${escapeHtml(t('Escribe un mensaje o activa un embed / tarjeta.', 'Write a message or enable an embed / card.'))}</div>`;

    const cloneCanvas = $('grPreviewBody').querySelector('canvas[data-preview-card-clone]');
    if (cloneCanvas && block.card?.enabled) {
      renderWelcomeCardCanvas(cloneCanvas, block.card, {
        snapshot: snap,
        user,
        avatarImg: avatarImgObj,
        bgImg: bgImgObj
      });
    }
  }

  function syncFormFromDraft() {
    if (!draft) return;
    const snap = studioCtx?.snapshot;
    const isGreeting = activeKind === 'welcome' || activeKind === 'goodbye';

    $('greetingStudio').hidden = !isGreeting;
    $('birthdayStudio').hidden = activeKind !== 'birthday';
    $('autoroleStudio').hidden = activeKind !== 'autorole';

    document.querySelectorAll('[data-kind]').forEach((b) => {
      const on = b.dataset.kind === activeKind;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });

    const masterWrap = $('masterToggleWrap');
    const masterInput = $('masterEnabledToggle');
    const testBtn = $('welTestBtn');
    if (testBtn) testBtn.hidden = !isGreeting;

    if (activeKind === 'autorole') {
      masterWrap.hidden = true;
      $('modeHeading').textContent = t('Autorole al entrar', 'Join Autorole');
      $('modeSub').textContent = t('Asigna un rol automático apenas un miembro entra al servidor.', 'Grant an automatic role right when a member joins.');
      populateSelect($('jrRole'), snap?.roles, draft.joinRole.roleId || '', t('Desactivado', 'Disabled'), '@');
      $('jrIgnoreBots').value = draft.joinRole.ignoreBots ? 'true' : 'false';
      renderPreview();
      return;
    }

    masterWrap.hidden = false;

    if (activeKind === 'birthday') {
      masterInput.checked = Boolean(draft.birthday.enabled);
      $('modeHeading').textContent = t('Cumpleaños', 'Birthdays');
      $('modeSub').textContent = t('Anuncia cumpleaños automáticamente y otorga un rol temporal de 24h.', 'Announce birthdays automatically with a temporary 24h role.');
      populateSelect($('bdayChannel'), snap?.channels?.text, draft.birthday.channelId || '', t('Sin canal', 'No channel'), '#');
      populateSelect($('bdayRole'), snap?.roles, draft.birthday.roleId || '', t('Ninguno', 'None'), '@');
      $('bdayMessage').value = draft.birthday.message || '';
      renderPreview();
      return;
    }

    const block = currentBlock();
    masterInput.checked = Boolean(block.enabled);
    $('modeHeading').textContent = activeKind === 'goodbye' ? t('Mensaje de Despedida', 'Goodbye Message') : t('Mensaje de Bienvenida', 'Welcome Message');
    $('modeSub').textContent = activeKind === 'goodbye'
      ? t('Configura el canal, el embed y la tarjeta visual cuando alguien sale.', 'Configure channel, inline embed, and visual card when members leave.')
      : t('Configura el canal, el mensaje con embed y la tarjeta visual para nuevos miembros.', 'Configure channel, inline embed, and visual welcome card.');

    populateSelect($('grChannel'), snap?.channels?.text, block.channelId || '', t('Sin canal', 'No channel'), '#');

    const showDm = activeKind === 'welcome';
    $('grDmToggleField').hidden = !showDm;
    $('grDmEnabled').checked = Boolean(block.dmEnabled);
    $('grDmMsgField').hidden = !(showDm && block.dmEnabled);
    $('grDmMessage').value = block.dmMessage || '';
    $('grDmCounter').textContent = `${$('grDmMessage').value.length}/2000`;

    msgSource = block.templateName && !block.embed?.enabled ? 'template' : 'inline';
    document.querySelectorAll('[data-msg-source]').forEach((b) => {
      b.classList.toggle('active', b.dataset.msgSource === msgSource);
    });
    $('inlineSourceWrap').hidden = msgSource !== 'inline';
    $('templateSourceWrap').hidden = msgSource !== 'template';

    $('grMessage').value = block.message || '';
    $('grMsgCounter').textContent = `${$('grMessage').value.length}/2000`;

    const tpls = (snap?.embedTemplates || []).map((x) => ({ id: x.name, name: x.name }));
    populateSelect($('grTemplateSelect'), tpls, block.templateName || '', t('Sin plantilla', 'No template'));

    // Embed
    const emb = block.embed || {};
    $('grEmbedEnabled').checked = Boolean(emb.enabled);
    $('grInlineEmbedBox').hidden = !emb.enabled;
    renderSwatches(emb.color);
    $('grEmbAuthor').value = emb.authorName || '';
    $('grEmbTitle').value = emb.title || '';
    $('grEmbDesc').value = emb.description || '';
    $('grEmbDescCounter').textContent = `${$('grEmbDesc').value.length}/4000`;
    $('grEmbThumb').value = emb.thumbnail || '';
    $('grEmbImage').value = emb.image || '';
    $('grEmbFooter').value = emb.footer || '';
    $('grEmbTimestamp').checked = Boolean(emb.timestamp);
    syncThumbMiniPreview();
    renderEmbedFieldsEditor();

    // Card
    const card = block.card || {};
    $('grCardEnabled').checked = Boolean(card.enabled);
    $('grCardStudioBody').hidden = !card.enabled;
    document.querySelectorAll('#cardLayoutPicker [data-layout]').forEach((b) => b.classList.toggle('active', b.dataset.layout === (card.layout || 'classic')));
    document.querySelectorAll('[data-shape]').forEach((b) => b.classList.toggle('active', b.dataset.shape === (card.avatarShape || 'circle')));
    $('cardFont').value = card.font || 'Plus Jakarta Sans';
    $('cardBgImage').value = card.bgImage || '';
    renderPresetGallery(card.bgPreset || 'obsidian');
    $('cardBgPicker').value = card.bgColor || '#1b1e25';
    $('cardBgHex').value = card.bgColor || '#1b1e25';
    $('cardOverlayPicker').value = card.overlayColor || '#000000';
    $('cardOverlayOpacity').value = String(card.overlayOpacity ?? 25);
    $('cardOverlayVal').textContent = `${$('cardOverlayOpacity').value}%`;
    $('cardTitle').value = card.title || '';
    $('cardSubtitle').value = card.subtitle || '';
    $('cardSubCounter').textContent = `${$('cardSubtitle').value.length}/100`;
    $('cardTitlePicker').value = card.titleColor || '#ffffff';
    $('cardTitleHex').value = card.titleColor || '#ffffff';
    $('cardUserPicker').value = card.usernameColor || '#f3f4f6';
    $('cardUserHex').value = card.usernameColor || '#f3f4f6';
    $('cardSubPicker').value = card.subtitleColor || '#b5bac1';
    $('cardSubHex').value = card.subtitleColor || '#b5bac1';
    $('cardRingPicker').value = card.ringColor || '#ffffff';
    $('cardRingHex').value = card.ringColor || '#ffffff';
    document.querySelectorAll('#cardPosPicker [data-pos]').forEach((b) => b.classList.toggle('active', b.dataset.pos === (card.position || 'auto')));

    renderPreview();
  }

  function syncThumbMiniPreview() {
    const raw = ($('grEmbThumb').value || '').trim();
    const box = $('grEmbThumbPrev');
    if (!box) return;
    const resolved = raw === '{user.avatar}' ? 'https://cdn.discordapp.com/embed/avatars/0.png' : (/^https?:\/\//i.test(raw) ? raw : '');
    box.innerHTML = resolved
      ? `<img src="${escapeHtml(resolved)}" alt="">`
      : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
  }

  function wireEvents() {
    document.querySelectorAll('[data-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeKind = btn.dataset.kind;
        syncFormFromDraft();
      });
    });

    $('masterEnabledToggle')?.addEventListener('change', (e) => {
      if (activeKind === 'birthday') draft.birthday.enabled = e.target.checked;
      else currentBlock().enabled = e.target.checked;
      markDirty();
    });

    $('grChannel')?.addEventListener('change', (e) => {
      currentBlock().channelId = e.target.value || null;
      markDirty();
    });

    $('grDmEnabled')?.addEventListener('change', (e) => {
      draft.welcome.dmEnabled = e.target.checked;
      $('grDmMsgField').hidden = !e.target.checked;
      markDirty();
    });
    $('grDmMessage')?.addEventListener('input', (e) => {
      draft.welcome.dmMessage = e.target.value;
      $('grDmCounter').textContent = `${e.target.value.length}/2000`;
      markDirty();
    });

    document.querySelectorAll('[data-msg-source]').forEach((btn) => {
      btn.addEventListener('click', () => {
        msgSource = btn.dataset.msgSource;
        const block = currentBlock();
        if (msgSource === 'template') block.embed.enabled = false;
        else block.templateName = null;
        syncFormFromDraft();
        markDirty();
      });
    });

    $('grMessage')?.addEventListener('input', (e) => {
      currentBlock().message = e.target.value;
      $('grMsgCounter').textContent = `${e.target.value.length}/2000`;
      renderPreview();
      markDirty();
    });

    $('grTemplateSelect')?.addEventListener('change', (e) => {
      currentBlock().templateName = e.target.value || null;
      renderPreview();
      markDirty();
    });

    $('grEmbedEnabled')?.addEventListener('change', (e) => {
      currentBlock().embed.enabled = e.target.checked;
      $('grInlineEmbedBox').hidden = !e.target.checked;
      renderPreview();
      markDirty();
    });

    $('grEmbAuthor')?.addEventListener('input', (e) => { currentBlock().embed.authorName = e.target.value; renderPreview(); markDirty(); });
    $('grEmbTitle')?.addEventListener('input', (e) => { currentBlock().embed.title = e.target.value; renderPreview(); markDirty(); });
    $('grEmbDesc')?.addEventListener('input', (e) => {
      currentBlock().embed.description = e.target.value;
      $('grEmbDescCounter').textContent = `${e.target.value.length}/4000`;
      renderPreview();
      markDirty();
    });
    $('grEmbThumb')?.addEventListener('input', (e) => { currentBlock().embed.thumbnail = e.target.value; syncThumbMiniPreview(); renderPreview(); markDirty(); });
    $('grEmbImage')?.addEventListener('input', (e) => { currentBlock().embed.image = e.target.value; renderPreview(); markDirty(); });
    $('grEmbFooter')?.addEventListener('input', (e) => { currentBlock().embed.footer = e.target.value; renderPreview(); markDirty(); });
    $('grEmbTimestamp')?.addEventListener('change', (e) => { currentBlock().embed.timestamp = e.target.checked; renderPreview(); markDirty(); });

    $('grAddFieldBtn')?.addEventListener('click', () => {
      const fields = currentBlock().embed.fields || [];
      if (fields.length >= 6) return;
      fields.push({ name: 'Campo', value: 'Valor', inline: true });
      currentBlock().embed.fields = fields;
      renderEmbedFieldsEditor();
      renderPreview();
      markDirty();
    });

    $('grEmbFieldsList')?.addEventListener('input', (e) => {
      const fields = currentBlock().embed.fields || [];
      if (e.target.dataset.efName !== undefined) {
        fields[Number(e.target.dataset.efName)].name = e.target.value;
      } else if (e.target.dataset.efVal !== undefined) {
        fields[Number(e.target.dataset.efVal)].value = e.target.value;
      }
      renderPreview();
      markDirty();
    });
    $('grEmbFieldsList')?.addEventListener('change', (e) => {
      if (e.target.dataset.efInline !== undefined) {
        currentBlock().embed.fields[Number(e.target.dataset.efInline)].inline = e.target.checked;
        renderPreview();
        markDirty();
      }
    });
    $('grEmbFieldsList')?.addEventListener('click', (e) => {
      const del = e.target.closest('[data-ef-del]');
      if (!del) return;
      currentBlock().embed.fields.splice(Number(del.dataset.efDel), 1);
      renderEmbedFieldsEditor();
      renderPreview();
      markDirty();
    });

    // Variable insert pills
    document.addEventListener('click', (e) => {
      const chip = e.target.closest('.var-chip');
      if (!chip) return;
      const bar = chip.closest('[data-var-target]');
      const el = bar ? $(bar.dataset.varTarget) : null;
      if (!el) return;
      const s = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      el.value = el.value.slice(0, s) + chip.textContent + el.value.slice(end);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.focus();
    });

    // Card controls
    $('grCardEnabled')?.addEventListener('change', (e) => {
      currentBlock().card.enabled = e.target.checked;
      $('grCardStudioBody').hidden = !e.target.checked;
      renderPreview();
      markDirty();
    });

    $('cardSurpriseBtn')?.addEventListener('click', () => {
      const theme = SURPRISE_THEMES[surpriseIdx % SURPRISE_THEMES.length];
      surpriseIdx++;
      currentBlock().card.enabled = true;
      Object.assign(currentBlock().card, theme);
      syncFormFromDraft();
      markDirty();
    });

    document.querySelectorAll('#cardLayoutPicker [data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentBlock().card.layout = btn.dataset.layout;
        document.querySelectorAll('#cardLayoutPicker [data-layout]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPreview();
        markDirty();
      });
    });

    document.querySelectorAll('[data-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentBlock().card.avatarShape = btn.dataset.shape;
        document.querySelectorAll('[data-shape]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPreview();
        markDirty();
      });
    });

    document.querySelectorAll('#cardPosPicker [data-pos]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentBlock().card.position = btn.dataset.pos;
        document.querySelectorAll('#cardPosPicker [data-pos]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPreview();
        markDirty();
      });
    });

    $('cardFont')?.addEventListener('change', (e) => { currentBlock().card.font = e.target.value; renderPreview(); markDirty(); });
    $('cardBgImage')?.addEventListener('input', (e) => { currentBlock().card.bgImage = e.target.value; renderPreview(); markDirty(); });
    $('cardBgPresetGrid')?.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-preset]');
      if (!tile) return;
      const preset = tile.dataset.preset;
      currentBlock().card.bgPreset = preset;
      currentBlock().card.bgColor = '#1b1e25';
      $('cardBgHex').value = '#1b1e25';
      $('cardBgPicker').value = '#1b1e25';
      renderPresetGallery(preset);
      renderPreview();
      markDirty();
    });
    $('cardOverlayPicker')?.addEventListener('input', (e) => { currentBlock().card.overlayColor = e.target.value; renderPreview(); markDirty(); });
    $('cardOverlayOpacity')?.addEventListener('input', (e) => {
      currentBlock().card.overlayOpacity = Number(e.target.value);
      $('cardOverlayVal').textContent = `${e.target.value}%`;
      renderPreview();
      markDirty();
    });
    $('cardTitle')?.addEventListener('input', (e) => { currentBlock().card.title = e.target.value; renderPreview(); markDirty(); });
    $('cardSubtitle')?.addEventListener('input', (e) => {
      currentBlock().card.subtitle = e.target.value;
      $('cardSubCounter').textContent = `${e.target.value.length}/100`;
      renderPreview();
      markDirty();
    });

    const colorBind = [
      ['cardBgPicker', 'cardBgHex', 'bgColor'],
      ['cardTitlePicker', 'cardTitleHex', 'titleColor'],
      ['cardUserPicker', 'cardUserHex', 'usernameColor'],
      ['cardSubPicker', 'cardSubHex', 'subtitleColor'],
      ['cardRingPicker', 'cardRingHex', 'ringColor']
    ];
    for (const [pickerId, hexId, key] of colorBind) {
      $(pickerId)?.addEventListener('input', (e) => {
        $(hexId).value = e.target.value;
        currentBlock().card[key] = e.target.value;
        renderPreview();
        markDirty();
      });
      $(hexId)?.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        if (/^#[0-9a-f]{6}$/i.test(val)) {
          $(pickerId).value = val;
          currentBlock().card[key] = val;
          renderPreview();
          markDirty();
        }
      });
    }

    // Birthday & Autorole listeners
    $('bdayChannel')?.addEventListener('change', (e) => { draft.birthday.channelId = e.target.value || null; markDirty(); });
    $('bdayRole')?.addEventListener('change', (e) => { draft.birthday.roleId = e.target.value || null; markDirty(); });
    $('bdayMessage')?.addEventListener('input', (e) => { draft.birthday.message = e.target.value; renderPreview(); markDirty(); });

    $('jrRole')?.addEventListener('change', (e) => { draft.joinRole.roleId = e.target.value || null; renderPreview(); markDirty(); });
    $('jrIgnoreBots')?.addEventListener('change', (e) => { draft.joinRole.ignoreBots = e.target.value === 'true'; renderPreview(); markDirty(); });

    $('welTestBtn')?.addEventListener('click', async () => {
      if (activeKind !== 'welcome' && activeKind !== 'goodbye') return;
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('welStatus'), t('Modo demo activo. Inicia sesión para enviar una prueba real a Discord.', 'Demo mode active. Sign in to send a live test to Discord.'), 'ok');
        saveDock?.setDirty(true);
        return;
      }
      const cfg = currentBlock();
      if (!cfg?.channelId) {
        setStatus($('welStatus'), t('Selecciona primero un canal destino.', 'Select a target channel first.'), 'err');
        saveDock?.setDirty(true);
        return;
      }
      saveDock?.setDirty(true);
      setStatus($('welStatus'), t('Enviando prueba a Discord...', 'Sending test to Discord...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/welcomes/test`, {
        method: 'POST',
        body: JSON.stringify({ kind: activeKind, config: cfg })
      });
      if (res.ok) {
        setStatus($('welStatus'), t('Prueba enviada al canal seleccionado.', 'Test sent to selected channel.'), 'ok');
      } else {
        setStatus($('welStatus'), res.data?.error || t('No se pudo enviar la prueba al canal.', 'Could not send test to channel.'), 'err');
      }
    });
  }

  saveDock = createSaveDock({
    async onSave(dock) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('welStatus'), t('Modo demo: inicia sesión para guardar.', 'Demo mode: sign in to save.'), 'ok');
        dock.setDirty(false);
        return;
      }
      setStatus($('welStatus'), t('Guardando...', 'Saving...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/welcomes`, {
        method: 'PUT',
        body: JSON.stringify({
          welcome: draft.welcome,
          goodbye: draft.goodbye,
          birthday: draft.birthday,
          joinRole: draft.joinRole
        })
      });
      if (res.ok) {
        studioCtx.snapshot.welcomeConfig = res.data.welcomeConfig;
        studioCtx.snapshot.goodbyeConfig = res.data.goodbyeConfig;
        studioCtx.snapshot.birthdayConfig = res.data.birthdayConfig;
        studioCtx.snapshot.joinRole = res.data.joinRole;
        studioCtx.syncSnapshotCache?.();
        draft = cloneStateFromSnapshot(studioCtx.snapshot);
        syncFormFromDraft();
        dock.setDirty(false);
        setStatus($('welStatus'), t('Guardado correctamente.', 'Saved.'), 'ok');
      } else {
        setStatus($('welStatus'), res.data?.error || t('No se pudo guardar.', 'Failed to save.'), 'err');
      }
    },
    onDiscard() {
      draft = cloneStateFromSnapshot(studioCtx.snapshot);
      syncFormFromDraft();
      setStatus($('welStatus'), '');
    }
  });

  function loadUserAvatarPreview(user) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { avatarImgObj = img; renderPreview(); };
    img.src = user?.avatar && user?.id
      ? `https://cdn.discordapp.com/avatars/${encodeURIComponent(user.id)}/${encodeURIComponent(user.avatar)}.png?size=256`
      : '/android-chrome-192x192.png';
  }

  wireEvents();
  attachMediaUrlHint($('cardBgImage'));
  attachMediaUrlHint($('grEmbThumb'));
  attachMediaUrlHint($('grEmbImage'));
  studioCtx = initStudio({
    onSnapshot(snap, ctx) {
      draft = cloneStateFromSnapshot(snap);
      loadUserAvatarPreview(ctx.user);
      syncFormFromDraft();
      saveDock.setDirty(false);
    },
    onLangChange() {
      syncFormFromDraft();
    }
  });
})();
