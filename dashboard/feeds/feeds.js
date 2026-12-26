(function () {
  const {
    $,
    t,
    escapeHtml,
    formatDiscordInline,
    populateSelect,
    renderEmbedMockHtml,
    openConfirmModal,
    setStatus,
    apiFetch,
    initStudio
  } = window.RedBotDash;

  const PLAT_META = {
    youtube: { label: 'YouTube', limit: 20, placeholder: '@handle o UC...', sampleUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', sampleTitle: 'Nuevo video en el canal' },
    twitch:  { label: 'Twitch',  limit: 5,  placeholder: 'usuario_twitch', sampleUrl: 'https://www.twitch.tv/carzo_dev', sampleTitle: 'Directo jugando con la comunidad' },
    kick:    { label: 'Kick',    limit: 10, placeholder: 'usuario_kick', sampleUrl: 'https://kick.com/carzo', sampleTitle: 'Stream en vivo en Kick' },
    tiktok:  { label: 'TikTok',  limit: 10, placeholder: '@usuario', sampleUrl: 'https://www.tiktok.com/@redbot/video/123456', sampleTitle: 'Nuevo clip en TikTok' },
    reddit:  { label: 'Reddit',  limit: 15, placeholder: 'r/subreddit', sampleUrl: 'https://www.reddit.com/r/discordapp', sampleTitle: 'Nuevo post destacado en la comunidad' }
  };

  let studioCtx = null;
  let activePlatform = 'youtube';

  function updateQuotaAndPlaceholder() {
    const meta = PLAT_META[activePlatform] || PLAT_META.youtube;
    const feeds = studioCtx?.snapshot?.socialFeeds || [];
    const count = feeds.filter((f) => f.platform === activePlatform).length;
    const limit = studioCtx?.snapshot?.limits?.socialLimits?.[activePlatform] ?? meta.limit;
    $('feedQuotaLabel').textContent = `${meta.label}: ${count} / ${limit}`;
    $('feedAccount').placeholder = meta.placeholder;
  }

  function renderPreview() {
    const meta = PLAT_META[activePlatform] || PLAT_META.youtube;
    const account = $('feedAccount').value.trim() || meta.placeholder.split(' ')[0];
    const vars = {
      '{author}': account,
      '{title}': meta.sampleTitle,
      '{url}': meta.sampleUrl,
      '{platform}': meta.label
    };
    let content = ($('feedCustomMsg').value || meta.sampleUrl);
    for (const [k, v] of Object.entries(vars)) {
      content = content.split(k).join(v);
    }

    const mentionRoleId = $('feedMentionRole')?.value || '';
    const roleMeta = mentionRoleId ? (studioCtx?.snapshot?.roles || []).find((r) => r.id === mentionRoleId) : null;
    const mentionPill = roleMeta
      ? `<span class="dc-role-pill" style="background:${escapeHtml(roleMeta.color || '#5865f2')}24;color:${escapeHtml(roleMeta.color || '#c9cdfb')};">@${escapeHtml(roleMeta.name)}</span> `
      : '';

    const embedHtml = renderEmbedMockHtml({
      authorName: `${meta.label} · ${account}`,
      title: meta.sampleTitle,
      description: '',
      footer: 'RedBot · Hoy a las 12:00'
    }, { snapshot: studioCtx?.snapshot, user: studioCtx?.user });

    $('feedPreviewBody').innerHTML = `
      <div class="dc-plain-content">${mentionPill}${formatDiscordInline(content)}</div>
      ${embedHtml}
    `;
  }

  function renderFeedList() {
    const feeds = studioCtx?.snapshot?.socialFeeds || [];
    const box = $('feedList');
    if (!feeds.length) {
      box.innerHTML = `<p class="field-hint">${escapeHtml(t('Aún no hay alertas sociales configuradas.', 'No social alerts configured yet.'))}</p>`;
      return;
    }
    const chMap = new Map((studioCtx?.snapshot?.channels?.text || []).map((c) => [c.id, `#${c.name}`]));
    const roleMap = new Map((studioCtx?.snapshot?.roles || []).map((r) => [r.id, `@${r.name}`]));
    box.innerHTML = feeds.map((f) => {
      const mentionText = f.mentionRoleId ? ` · ${escapeHtml(roleMap.get(f.mentionRoleId) || `@${f.mentionRoleId}`)}` : '';
      return `
      <div class="studio-list-row" data-feed-id="${escapeHtml(f.id)}">
        <div class="studio-list-row-main">
          <div class="studio-list-row-title">
            <span class="platform-pill">${escapeHtml(PLAT_META[f.platform]?.label || f.platform)}</span>
            <span class="mono">${escapeHtml(f.account)}</span>
            ${f.isLive ? `<span class="platform-pill" style="border-color:var(--signal-border);color:var(--signal-text);">${escapeHtml(t('En directo', 'Live'))}</span>` : ''}
          </div>
          <div class="studio-list-row-sub">${escapeHtml(chMap.get(f.channelId) || `#${f.channelId}`)}${mentionText}${f.customMessage ? ` · ${escapeHtml(f.customMessage.slice(0, 60))}` : ''}</div>
        </div>
        <div class="studio-list-row-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-feed-edit="${escapeHtml(f.id)}">${escapeHtml(t('Editar', 'Edit'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-feed-test="${escapeHtml(f.id)}">${escapeHtml(t('Probar', 'Test'))}</button>
          <button type="button" class="icon-btn danger" data-feed-del="${escapeHtml(f.id)}" aria-label="${escapeHtml(t('Eliminar alerta', 'Delete alert'))}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>
    `;
    }).join('');
  }

  function syncForm() {
    populateSelect($('feedChannel'), studioCtx?.snapshot?.channels?.text, $('feedChannel')?.value || studioCtx?.snapshot?.channels?.text?.[0]?.id || '', t('Selecciona canal', 'Select channel'), '#');
    populateSelect($('feedMentionRole'), studioCtx?.snapshot?.roles, $('feedMentionRole')?.value || '', t('Sin mención de rol', 'No role mention'), '@');
    updateQuotaAndPlaceholder();
    renderFeedList();
    renderPreview();
  }

  $('feedPlatformSeg')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-platform]');
    if (!btn) return;
    activePlatform = btn.dataset.platform;
    document.querySelectorAll('#feedPlatformSeg [data-platform]').forEach((b) => b.classList.toggle('active', b === btn));
    updateQuotaAndPlaceholder();
    renderPreview();
  });

  $('feedAccount')?.addEventListener('input', renderPreview);
  $('feedMentionRole')?.addEventListener('change', renderPreview);
  $('feedCustomMsg')?.addEventListener('input', (e) => {
    $('feedMsgCounter').textContent = `${e.target.value.length}/1000`;
    renderPreview();
  });

  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.var-chip');
    if (!chip) return;
    const bar = chip.closest('[data-var-target]');
    const el = bar ? $(bar.dataset.varTarget) : null;
    if (!el) return;
    const s = el.selectionStart ?? el.value.length;
    el.value = el.value.slice(0, s) + chip.textContent + el.value.slice(s);
    el.dispatchEvent(new Event('input'));
    el.focus();
  });

  $('feedSaveBtn')?.addEventListener('click', async () => {
    if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
      setStatus($('feedStatus'), t('Modo demo activo. Inicia sesión para añadir alertas.', 'Demo mode active. Sign in to add alerts.'), 'ok');
      return;
    }
    const account = $('feedAccount').value.trim();
    const channelId = $('feedChannel').value;
    if (!account || !channelId) {
      setStatus($('feedStatus'), t('Indica cuenta y canal destino.', 'Enter an account and target channel.'), 'err');
      return;
    }
    setStatus($('feedStatus'), t('Sincronizando alerta...', 'Syncing alert...'));
    const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/feeds`, {
      method: 'POST',
      body: JSON.stringify({
        platform: activePlatform,
        account,
        channelId,
        mentionRoleId: $('feedMentionRole')?.value || null,
        customMessage: $('feedCustomMsg').value
      })
    });
    if (res.ok && res.data?.feed) {
      const list = studioCtx.snapshot.socialFeeds || [];
      const idx = list.findIndex((f) => f.id === res.data.feed.id || (f.platform === res.data.feed.platform && f.account === res.data.feed.account));
      if (idx >= 0) list[idx] = res.data.feed;
      else list.push(res.data.feed);
      studioCtx.snapshot.socialFeeds = list;
      studioCtx.syncSnapshotCache?.();
      syncForm();
      setStatus($('feedStatus'), t('Alerta social guardada.', 'Social alert saved.'), 'ok');
    } else {
      setStatus($('feedStatus'), res.data?.error || t('No se pudo guardar.', 'Failed to save.'), 'err');
    }
  });

  $('feedList')?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-feed-edit]');
    if (editBtn) {
      const f = (studioCtx.snapshot.socialFeeds || []).find((x) => x.id === editBtn.dataset.feedEdit);
      if (f) {
        activePlatform = f.platform;
        document.querySelectorAll('#feedPlatformSeg [data-platform]').forEach((b) => b.classList.toggle('active', b.dataset.platform === activePlatform));
        $('feedAccount').value = f.account;
        $('feedChannel').value = f.channelId;
        if ($('feedMentionRole')) $('feedMentionRole').value = f.mentionRoleId || '';
        $('feedCustomMsg').value = f.customMessage || '';
        $('feedMsgCounter').textContent = `${$('feedCustomMsg').value.length}/1000`;
        updateQuotaAndPlaceholder();
        renderPreview();
      }
      return;
    }

    const testBtn = e.target.closest('[data-feed-test]');
    if (testBtn) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) {
        setStatus($('feedStatus'), t('Modo demo: inicia sesión para enviar pruebas reales.', 'Demo mode: sign in to test live.'), 'ok');
        return;
      }
      setStatus($('feedStatus'), t('Enviando prueba de alerta...', 'Sending alert test...'));
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/feeds/${encodeURIComponent(testBtn.dataset.feedTest)}/test`, { method: 'POST' });
      setStatus($('feedStatus'), res.ok ? t('Prueba enviada al canal configurado.', 'Test sent to configured channel.') : (res.data?.error || t('No se pudo probar.', 'Test failed.')), res.ok ? 'ok' : 'err');
      return;
    }

    const delBtn = e.target.closest('[data-feed-del]');
    if (delBtn) {
      if (!studioCtx?.authenticated || !studioCtx?.selectedGuildId) return;
      const ok = await openConfirmModal({
        title: t('¿Eliminar alerta social?', 'Delete social alert?'),
        desc: t('Dejarás de recibir notificaciones de esta cuenta en el canal.', 'You will stop receiving notifications for this account.'),
        confirmLabel: t('Eliminar', 'Delete')
      });
      if (!ok) return;
      const id = delBtn.dataset.feedDel;
      const res = await apiFetch(`/api/dashboard/${encodeURIComponent(studioCtx.selectedGuildId)}/feeds/${encodeURIComponent(id)}/delete`, { method: 'POST' });
      if (res.ok) {
        studioCtx.snapshot.socialFeeds = (studioCtx.snapshot.socialFeeds || []).filter((x) => x.id !== id);
        studioCtx.syncSnapshotCache?.();
        syncForm();
        setStatus($('feedStatus'), t('Alerta eliminada.', 'Alert removed.'), 'ok');
      } else {
        setStatus($('feedStatus'), res.data?.error || t('No se pudo eliminar.', 'Could not delete.'), 'err');
      }
    }
  });

  studioCtx = initStudio({
    onSnapshot() { syncForm(); },
    onLangChange() { syncForm(); }
  });
})();
