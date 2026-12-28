document.addEventListener('DOMContentLoaded', () => {
  // Feature-detect Popover API and conditionally load polyfill only when missing
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js');
  }

  // Feature-detect <dialog closedby> fallback for Safari / older browsers
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  // Feature-detect Invoker Commands fallback for older browsers
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.querySelectorAll('button[command="show-modal"][commandfor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('commandfor'));
        if (target && typeof target.showModal === 'function') {
          target.showModal();
        }
      });
    });
  }

  // 1. Sticky Header Elevation
  const header = document.getElementById('site-header');
  const syncScrollHeader = () => {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', syncScrollHeader, { passive: true });
  syncScrollHeader();

  // 2. Responsive Navbar Layout Measurement (Modern Web Guidance)
  const headerInner = header ? header.querySelector('.header-inner') : null;
  const siteMenu = document.getElementById('site-menu');
  let lastCollapsedWidth = 0;

  const updateNavbarLayout = () => {
    if (!header || !headerInner || !siteMenu) return;

    const wasWide = header.classList.contains('is-wide');
    const currentWidth = header.clientWidth;

    if (!wasWide && currentWidth <= lastCollapsedWidth) {
      return;
    }

    const wasOpen = !wasWide && siteMenu.matches(':popover-open');
    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    siteMenu.removeAttribute('popover');

    const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth;

    if (fitsInline) {
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove('is-wide');
      siteMenu.setAttribute('popover', 'auto');
      lastCollapsedWidth = currentWidth;
      if (wasOpen && typeof siteMenu.showPopover === 'function') {
        try {
          siteMenu.showPopover();
        } catch (_) {
          // Ignore if popover API is still loading
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  };

  if (header && siteMenu && 'ResizeObserver' in window) {
    const ro = new ResizeObserver(updateNavbarLayout);
    ro.observe(header);
    ro.observe(siteMenu);
    updateNavbarLayout();
  } else {
    updateNavbarLayout();
  }

  // Close mobile popover menu when clicking an in-page anchor
  if (siteMenu) {
    siteMenu.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', () => {
        if (!header.classList.contains('is-wide') && typeof siteMenu.hidePopover === 'function') {
          try {
            siteMenu.hidePopover();
          } catch (_) {
            // Ignore
          }
        }
      });
    });
  }

  // 3. Catalog Search Modal Data & Filtering
  const searchInput = document.getElementById('catalog-search-input');
  const searchResults = document.getElementById('catalog-search-results');

  const catalogItems = [
    { title: 'Custom Wooden Sofa Sets (Thrissur)', meta: 'Teak & Sheesham Sofa Frames, Lounge Chairs & Coffee Tables', href: 'shop.html?category=living' },
    { title: 'Solid Wood Dining Sets & Compact Tables', meta: 'Wooden Dining Tables in Thrissur (4 to 8 Seater)', href: 'shop.html?category=dining' },
    { title: 'Wooden Cots, Storage Beds & Wardrobes', meta: 'Chevoor Teak & Sheesham Beds, Dressing Tables', href: 'shop.html?category=bedroom' },
    { title: 'TV Units & Stands', meta: 'Solid Wood Media Consoles Built to Wall Width', href: 'shop.html?category=living' },
    { title: 'Office Furniture & Classroom Benches', meta: 'Study Desks, Classroom Benches & Institutional Seating', href: 'shop.html?category=office' },
    { title: 'Balcony & Veranda Seating', meta: 'Seasoned Hardwood Chairs & Benches', href: 'shop.html?category=balcony' },
    { title: 'Hotel & Resort Furniture', meta: 'Guest Rooms, Lobby Seating & Restaurant Dining', href: 'shop.html?category=hotel' },
    { title: 'Custom Sized Wooden Furniture', meta: 'Built to your wall width & door clearances in Chevoor', href: 'index.html#custom-furniture' },
    { title: 'Teak, Sheesham & Rosewood Options', meta: 'Seasoned hardwood furniture crafted in Kerala', href: 'index.html#faqs' },
    { title: 'Visit Chevoor Showroom (Near Anchamkallu)', meta: 'Open daily 8:00 AM – 9:00 PM | 097460 67122', href: 'contact.html' }
  ];

  const renderSearchResults = (query) => {
    if (!searchResults) return;
    const normalized = query.trim().toLowerCase();
    const matches = normalized
      ? catalogItems.filter(
          (item) =>
            item.title.toLowerCase().includes(normalized) ||
            item.meta.toLowerCase().includes(normalized)
        )
      : catalogItems;

    searchResults.innerHTML = matches.length
      ? matches
          .map(
            (item) => `
              <a class="search-result-item" href="${item.href}">
                <div>
                  <div class="search-result-title">${item.title}</div>
                  <div class="search-result-meta">${item.meta}</div>
                </div>
                <span class="arrow-ne" aria-hidden="true">&#8599;</span>
              </a>
            `
          )
          .join('')
      : '<p class="search-result-meta">No matching items found. Try "teak", "hotel", "dining", or "custom".</p>';
  };

  if (searchInput && searchResults) {
    renderSearchResults('');
    searchInput.addEventListener('input', (e) => renderSearchResults(e.target.value));
  }

  // 4. Shop Page Category Filtering + URL Query Support (?category=living)
  const filterButtons = document.querySelectorAll('.filter-btn');
  const productCards = document.querySelectorAll('.product-card');

  const applyShopFilter = (filterValue) => {
    filterButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === filterValue);
    });
    productCards.forEach((card) => {
      const cat = card.getAttribute('data-category');
      const show = filterValue === 'all' || cat === filterValue;
      card.style.display = show ? 'flex' : 'none';
    });
  };

  if (filterButtons.length > 0 && productCards.length > 0) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyShopFilter(btn.getAttribute('data-filter'));
      });
    });

    const params = new URLSearchParams(window.location.search);
    const initialCategory = params.get('category');
    if (initialCategory) {
      const matchingBtn = Array.from(filterButtons).find(
        (b) => b.getAttribute('data-filter') === initialCategory
      );
      if (matchingBtn) {
        applyShopFilter(initialCategory);
      }
    }
  }

  // 5. FAQ "More FAQs" Expand/Collapse Toggle
  const faqMoreBtn = document.getElementById('faq-more-btn');
  const extraFaqs = document.getElementById('extra-faqs');

  if (faqMoreBtn && extraFaqs) {
    faqMoreBtn.addEventListener('click', () => {
      const isExpanded = faqMoreBtn.getAttribute('aria-expanded') === 'true';
      const nextExpanded = !isExpanded;
      extraFaqs.hidden = !nextExpanded;
      faqMoreBtn.setAttribute('aria-expanded', String(nextExpanded));
      const label = faqMoreBtn.querySelector('span:first-child');
      const icon = faqMoreBtn.querySelector('.faq-more-icon');
      if (label) label.textContent = nextExpanded ? 'Less FAQs' : 'More FAQs';
      if (icon) icon.textContent = nextExpanded ? '−' : '+';
    });
  }

  // 6. Contact Page Inquiry Form -> Opens WhatsApp or Shows Confirmation
  const contactForm = document.getElementById('contactForm');
  const formStatus = document.getElementById('formStatus');

  if (contactForm && formStatus) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('name')?.value.trim() || '';
      const phone = document.getElementById('phone')?.value.trim() || '';
      const category = document.getElementById('category')?.value || 'Custom Furniture';
      const message = document.getElementById('message')?.value.trim() || '';

      const whatsappText = encodeURIComponent(
        `Hi Good Wood Furniture, I'm ${name} (${phone}). Category: ${category}. Details: ${message}`
      );
      window.open(`https://wa.me/919746067122?text=${whatsappText}`, '_blank', 'noopener,noreferrer');

      formStatus.textContent =
        'Opening WhatsApp with your furniture inquiry. Our Chevoor team will reply shortly!';
      formStatus.className = 'form-status success';
      contactForm.reset();
    });
  }
});
