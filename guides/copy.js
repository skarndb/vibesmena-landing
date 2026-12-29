// Only the published example goes to the clipboard. The reader edits it in Telegram.
for (const proposal of document.querySelectorAll('.proposal')) {
  const button = proposal.querySelector('.copy');
  const source = proposal.querySelector('.bio');
  const status = proposal.querySelector('.copy-status');
  const link = proposal.querySelector('.after-copy');
  if (!(button instanceof HTMLButtonElement) || !(link instanceof HTMLAnchorElement)) continue;
  if (!source || !status || !navigator.clipboard?.writeText) continue;

  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      status.textContent = 'Скопировано. Вставьте в поле «О себе» и замените детали своими.';
    } catch {
      const selection = window.getSelection();
      if (selection) selection.selectAllChildren(source);
      status.textContent = 'Скопируйте текст примера вручную и вставьте в поле «О себе».';
    }
    link.hidden = false;
  });
}
