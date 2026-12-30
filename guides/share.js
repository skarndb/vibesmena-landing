// Links are built from the published guide. Never copy the visitor's URL or profile.
(() => {
  const guide = document.querySelector('a.send-guide');
  const canonical = document.querySelector('link[rel="canonical"]');
  if (!(guide instanceof HTMLAnchorElement) || !(canonical instanceof HTMLLinkElement)) return;
  const page = new URL(canonical.href);
  if (page.origin !== 'https://vibesmena.ru' || !/^\/guides\/[a-z0-9-]+\/$/.test(page.pathname)) return;
  const source = new URL(guide.href).searchParams.get('url');
  if (!source) return;
  const alias = new URL(source).searchParams.get('ref');
  if (!alias || !/^send_[a-z0-9_-]{1,48}$/.test(alias)) return;

  /**
   * @param {string} ref
   * @param {string} anchor
   * @param {string} label
   * @param {string} [ariaLabel]
   */
  function linkButton(ref, anchor, label, ariaLabel) {
    const target = new URL(page.pathname, page.origin);
    target.searchParams.set('ref', ref);
    target.hash = anchor;
    const box = document.createElement('span');
    box.className = 'share-link';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
    const feedback = document.createElement('span');
    feedback.setAttribute('role', 'status');
    box.append(button, feedback);
    button.addEventListener('click', async () => {
      feedback.textContent = '';
      try {
        await navigator.clipboard.writeText(target.href);
        feedback.textContent = 'Ссылка скопирована';
      } catch {
        // Leave the full URL selectable even where clipboard access is disabled.
        const input = document.createElement('input');
        input.readOnly = true;
        input.value = target.href;
        input.setAttribute('aria-label', ariaLabel || label);
        feedback.textContent = 'Скопируйте ссылку вручную';
        feedback.append(input);
        input.focus();
        input.select();
      }
    });
    return box;
  }

  guide.after(linkButton(alias, '', 'Скопировать ссылку на гайд'));

  for (const proposal of document.querySelectorAll('section.proposal[id]')) {
    const id = proposal.getAttribute('id') || '';
    if (!/^[a-z0-9-]{1,24}$/.test(id)) continue;
    const sendIdea = proposal.querySelector('a.send-idea');
    if (!(sendIdea instanceof HTMLAnchorElement)) continue;
    const heading = proposal.querySelector('h3');
    const title = heading?.textContent ? heading.textContent.replace(/^\s*\d+\s*/, '').trim() : id;
    sendIdea.after(
      linkButton(
        'send_idea_' + id,
        '#' + id,
        'Ссылка на идею',
        'Ссылка на идею «' + title + '». Скопировать для чата'
      )
    );
  }
})();
