const languageButton = document.querySelector('.language-toggle');
const menuButton = document.querySelector('.menu-toggle');
const mobileNav = document.querySelector('.mobile-nav');
const copyButton = document.querySelector('.copy-email');

let currentLanguage = 'zh';

try {
  currentLanguage = localStorage.getItem('site-language') || 'zh';
} catch {
  currentLanguage = 'zh';
}

function setLanguage(language) {
  currentLanguage = language;
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-zh][data-en]').forEach((node) => {
    node.textContent = node.dataset[language];
  });
  languageButton.textContent = language === 'zh' ? 'EN' : '中文';
  languageButton.setAttribute('aria-label', language === 'zh' ? 'Switch to English' : '切换到中文');
  languageButton.setAttribute('aria-pressed', String(language === 'en'));
  try {
    localStorage.setItem('site-language', language);
  } catch {
    // Language switching still works when browser storage is unavailable.
  }
}

setLanguage(currentLanguage);
languageButton.addEventListener('click', () => setLanguage(currentLanguage === 'zh' ? 'en' : 'zh'));

menuButton.addEventListener('click', () => {
  const isOpen = mobileNav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? '关闭导航' : '打开导航');
});

mobileNav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    mobileNav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  });
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((element, index) => {
  element.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
  observer.observe(element);
});

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    document.querySelectorAll('.desktop-nav a').forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
    });
  });
}, { rootMargin: '-25% 0px -65% 0px' });

document.querySelectorAll('main section[id]').forEach((section) => sectionObserver.observe(section));

copyButton.addEventListener('click', async () => {
  const email = 'mejiadongs@korea.ac.kr';
  try {
    await navigator.clipboard.writeText(email);
    copyButton.textContent = currentLanguage === 'zh' ? '已复制' : 'Copied';
    window.setTimeout(() => {
      copyButton.textContent = currentLanguage === 'zh' ? copyButton.dataset.zh : copyButton.dataset.en;
    }, 1600);
  } catch {
    window.location.href = `mailto:${email}`;
  }
});

document.getElementById('year').textContent = new Date().getFullYear();

const publicationRoles = {
  first: ['第一作者', 'First author'],
  'co-first': ['共同一作', 'Co-first author'],
  'last-corresponding': ['共同通讯 · 末位作者', 'Co-corresponding author · Last author'],
};

function setLocalizedText(node, zh, en) {
  node.dataset.zh = zh;
  node.dataset.en = en;
  node.textContent = node.dataset[currentLanguage];
}

async function loadPublishedPapers() {
  const archive = document.getElementById('publication-archive');
  const status = document.getElementById('publication-archive-status');

  try {
    const response = await fetch('./publications.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Publication catalog returned HTTP ${response.status}`);
    const papers = await response.json();
    const byYear = new Map();
    for (const paper of papers) {
      if (!byYear.has(paper.year)) byYear.set(paper.year, []);
      byYear.get(paper.year).push(paper);
    }

    const years = [...byYear.keys()].sort((a, b) => b - a);
    const groups = document.createDocumentFragment();
    for (const year of years) {
      const entries = byYear.get(year);
      const group = document.createElement('details');
      group.className = 'archive-year';
      group.open = year === years[0];
      const heading = document.createElement('summary');
      heading.append(String(year));
      const count = document.createElement('span');
      setLocalizedText(count, `${entries.length} 篇`, `${entries.length} ${entries.length === 1 ? 'paper' : 'papers'}`);
      heading.append(count);

      const list = document.createElement('ul');
      for (const paper of entries) {
        const row = document.createElement('li');
        const link = document.createElement('a');
        link.href = `https://doi.org/${paper.doi}`;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = paper.title;
        const meta = document.createElement('div');
        meta.className = 'archive-meta';
        meta.append(paper.journal);
        const role = publicationRoles[paper.role];
        if (role || paper.position) {
          const credit = document.createElement('span');
          if (role) {
            setLocalizedText(credit, ...role);
          } else {
            setLocalizedText(credit, `作者排序 ${paper.position}`, `Author position ${paper.position}`);
          }
          meta.append(credit);
        }
        row.append(link, meta);
        list.append(row);
      }
      group.append(heading, list);
      groups.append(group);
    }
    archive.replaceChildren(groups);
  } catch (error) {
    console.warn('Could not load published papers.', error);
    setLocalizedText(status, '暂时无法加载论文目录，可通过 Google Scholar 查看。', 'The publication list could not load. See Google Scholar for papers.');
    status.hidden = false;
  }
}

loadPublishedPapers();
