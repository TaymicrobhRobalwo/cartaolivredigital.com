// Global Page Transitions Handler
document.addEventListener('DOMContentLoaded', () => {
  // Trigger entrance transition
  setTimeout(() => {
    document.body.classList.add('page-loaded');
  }, 30);

  // Intercept all link clicks for exit transition
  document.addEventListener('click', (event) => {
    const target = event.target.closest('a');
    if (!target) return;

    const href = target.getAttribute('href');
    const targetAttr = target.getAttribute('target');

    // Skip special, non-navigational links
    if (
      !href || 
      href.startsWith('#') || 
      href.startsWith('javascript:') || 
      targetAttr === '_blank' || 
      target.classList.contains('no-transition') ||
      href.includes('wa.me') || 
      href.includes('mailto:')
    ) {
      return;
    }

    // Skip external links
    const isInternal = href.startsWith('.') || href.startsWith('/') || !href.includes('://') || href.includes(window.location.hostname);
    if (!isInternal) return;

    event.preventDefault();
    window.navigateToPage(href);
  });
});

// Expose navigateToPage globally for programmatic redirects
window.navigateToPage = function(url) {
  // Automatically append query parameters if present
  try {
    const currentParams = new URLSearchParams(window.location.search);
    if (currentParams.toString()) {
      const targetUrl = new URL(url, window.location.href);
      for (const [key, value] of currentParams) {
        targetUrl.searchParams.set(key, value);
      }
      url = targetUrl.toString();
    }
  } catch (e) {
    console.error("Error appending query params:", e);
  }

  document.body.classList.remove('page-loaded');
  document.body.classList.add('page-exiting');
  setTimeout(() => {
    window.location.href = url;
  }, 250); // Matches the CSS transition exit duration (250ms)
};
