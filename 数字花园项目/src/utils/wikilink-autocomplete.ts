// wikilink-autocomplete.ts - 在 Markdown 编辑框输入 [[ 时自动联想已有笔记标题

interface GardenNoteRef {
  id: string;
  title: string;
  stage?: string;
  tag?: string;
}

export function attachWikilinkAutocomplete(textarea: HTMLTextAreaElement | null) {
  if (!textarea) return;

  const popup = document.createElement('div');
  popup.className =
    'hidden fixed z-[90] w-80 max-w-[90vw] bg-white border border-[#e4e4e7] rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] overflow-hidden text-xs text-[#111111]';
  document.body.appendChild(popup);

  let isOpen = false;
  let activeIdx = 0;
  let triggerStart = -1;
  let currentMatches: GardenNoteRef[] = [];

  function getNotes(): GardenNoteRef[] {
    return (window as any).__GARDEN_NOTES__ || [];
  }

  function closePopup() {
    isOpen = false;
    triggerStart = -1;
    currentMatches = [];
    popup.classList.add('hidden');
  }

  function positionPopup() {
    const rect = textarea!.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow > 220 ? rect.top + 44 : Math.max(16, rect.top - 220);
    const left = Math.min(rect.left + 16, window.innerWidth - 336);
    popup.style.top = `${Math.min(Math.max(16, top), window.innerHeight - 240)}px`;
    popup.style.left = `${Math.max(12, left)}px`;
  }

  function insertNoteTitle(title: string) {
    if (triggerStart < 0 || !textarea) return;
    const val = textarea.value;
    const cursorPos = textarea.selectionStart;
    const before = val.slice(0, triggerStart);
    let after = val.slice(cursorPos);
    if (after.startsWith(']]')) {
      after = after.slice(2);
    }
    const inserted = `[[${title}]]`;
    textarea.value = before + inserted + after;
    const nextPos = before.length + inserted.length;
    textarea.focus();
    textarea.setSelectionRange(nextPos, nextPos);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    closePopup();
  }

  function renderPopup() {
    if (currentMatches.length === 0) {
      popup.innerHTML =
        '<div class="px-3 py-2.5 text-[#8a8a93]">未匹配到已有笔记，继续输入即可创建新概念双链</div>';
      return;
    }

    const header =
      '<div class="px-3 py-1.5 bg-[#fafafa] border-b border-[#f1f1f3] flex items-center justify-between text-[11px] text-[#8a8a93]"><span>插入双向链接</span><span class="font-mono">↑↓ / Enter</span></div>';

    const listHtml = currentMatches
      .map((item, idx) => {
        const activeClass =
          idx === activeIdx ? 'bg-[#f1f1f3] text-[#111111] font-semibold' : 'text-[#27272a]';
        const safeTitle = item.title
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `
          <button
            type="button"
            data-wl-idx="${idx}"
            class="w-full text-left px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#f1f1f3] transition-colors ${activeClass}"
          >
            <span class="truncate">${safeTitle}</span>
            <span class="text-[10px] text-[#8a8a93] shrink-0">${item.stage || ''}</span>
          </button>
        `;
      })
      .join('');

    popup.innerHTML = `${header}<div class="max-h-52 overflow-y-auto py-1">${listHtml}</div>`;

    popup.querySelectorAll<HTMLButtonElement>('[data-wl-idx]').forEach(btn => {
      btn.addEventListener('mousedown', e => {
        e.preventDefault();
        const idx = parseInt(btn.getAttribute('data-wl-idx') || '0', 10);
        if (currentMatches[idx]) {
          insertNoteTitle(currentMatches[idx].title);
        }
      });
    });
  }

  function checkTrigger() {
    if (!textarea) return;
    const pos = textarea.selectionStart;
    const textBefore = textarea.value.slice(0, pos);
    const openIdx = textBefore.lastIndexOf('[[');

    if (openIdx === -1) {
      closePopup();
      return;
    }

    const segment = textBefore.slice(openIdx + 2);
    if (segment.includes(']]') || segment.includes('\n')) {
      closePopup();
      return;
    }

    triggerStart = openIdx;
    const q = segment.trim().toLowerCase();
    const notes = getNotes();
    currentMatches = notes
      .filter(n => !q || n.title.toLowerCase().includes(q) || n.id.toLowerCase().includes(q))
      .slice(0, 8);

    activeIdx = 0;
    isOpen = true;
    positionPopup();
    renderPopup();
    popup.classList.remove('hidden');
  }

  textarea.addEventListener('input', checkTrigger);
  textarea.addEventListener('click', checkTrigger);

  textarea.addEventListener('keydown', e => {
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      if (currentMatches.length > 0) {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % currentMatches.length;
        renderPopup();
      }
    } else if (e.key === 'ArrowUp') {
      if (currentMatches.length > 0) {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + currentMatches.length) % currentMatches.length;
        renderPopup();
      }
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (currentMatches.length > 0 && currentMatches[activeIdx]) {
        e.preventDefault();
        insertNoteTitle(currentMatches[activeIdx].title);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePopup();
    }
  });

  textarea.addEventListener('blur', () => {
    setTimeout(closePopup, 140);
  });
}
