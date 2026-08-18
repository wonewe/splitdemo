// content.js - DOM Capture Algorithm
// Injected via chrome.scripting.executeScript

(function () {
  'use strict';

  function captureDOM() {
    // Clone entire document
    const clone = document.documentElement.cloneNode(true);

    // Collect same-origin CSS rules
    const collectedCSS = [];
    const crossOriginURLs = [];

    for (const sheet of document.styleSheets) {
      try {
        const rules = sheet.cssRules || sheet.rules;
        for (const rule of rules) {
          let cssText = rule.cssText;
          // Resolve relative URLs in CSS to absolute
          if (sheet.href) {
            cssText = resolveURLsInCSS(cssText, sheet.href);
          }
          collectedCSS.push(cssText);
        }
      } catch (e) {
        // Cross-origin stylesheet - record URL for background fetch
        if (sheet.href) {
          crossOriginURLs.push(sheet.href);
        }
      }
    }

    // Also collect inline computed styles for critical elements
    // (helps preserve visual fidelity when stylesheets can't be accessed)

    // Remove all <link rel="stylesheet"> from clone
    const links = clone.querySelectorAll('link[rel="stylesheet"]');
    links.forEach(link => link.remove());

    // Remove all <script> tags
    const scripts = clone.querySelectorAll('script');
    scripts.forEach(s => s.remove());

    // Remove on* event handlers and javascript: URLs
    const allElements = clone.querySelectorAll('*');
    allElements.forEach(el => {
      // Remove event handler attributes
      const attrs = Array.from(el.attributes);
      attrs.forEach(attr => {
        if (attr.name.startsWith('on')) {
          el.removeAttribute(attr.name);
        }
        if (attr.name === 'href' && attr.value.trim().startsWith('javascript:')) {
          el.setAttribute('href', '#');
        }
      });
    });

    // Preserve input states
    const origInputs = document.querySelectorAll('input, select, textarea');
    const cloneInputs = clone.querySelectorAll('input, select, textarea');

    origInputs.forEach((origEl, i) => {
      const cloneEl = cloneInputs[i];
      if (!cloneEl) return;

      if (origEl.tagName === 'INPUT') {
        if (origEl.type === 'checkbox' || origEl.type === 'radio') {
          if (origEl.checked) {
            cloneEl.setAttribute('checked', 'checked');
          } else {
            cloneEl.removeAttribute('checked');
          }
        } else {
          cloneEl.setAttribute('value', origEl.value);
        }
      } else if (origEl.tagName === 'SELECT') {
        const options = cloneEl.querySelectorAll('option');
        options.forEach(opt => opt.removeAttribute('selected'));
        const selectedIdx = origEl.selectedIndex;
        if (selectedIdx >= 0 && options[selectedIdx]) {
          options[selectedIdx].setAttribute('selected', 'selected');
        }
      } else if (origEl.tagName === 'TEXTAREA') {
        cloneEl.textContent = origEl.value;
      }
    });

    // Inject collected CSS as single <style> tag
    const styleTag = document.createElement('style');
    styleTag.textContent = collectedCSS.join('\n');
    const head = clone.querySelector('head');
    if (head) {
      head.insertBefore(styleTag, head.firstChild);
    }

    // Collect image URLs for background processing
    const imageURLs = [];
    const imgElements = clone.querySelectorAll('img[src]');
    imgElements.forEach(img => {
      const src = img.getAttribute('src');
      if (src && !src.startsWith('data:')) {
        const absURL = new URL(src, document.baseURI).href;
        imageURLs.push({ original: src, absolute: absURL });
        img.setAttribute('src', absURL);
      }
    });

    // Collect background-image URLs from inline styles
    const bgImageURLs = [];
    allElements.forEach(el => {
      const style = el.getAttribute('style');
      if (style && style.includes('url(')) {
        const matches = style.match(/url\(["']?([^"')]+)["']?\)/g);
        if (matches) {
          matches.forEach(match => {
            const url = match.replace(/url\(["']?/, '').replace(/["']?\)/, '');
            if (!url.startsWith('data:')) {
              const absURL = new URL(url, document.baseURI).href;
              bgImageURLs.push({ original: url, absolute: absURL });
            }
          });
        }
      }
    });

    // Serialize
    const serializer = new XMLSerializer();
    const doctype = document.doctype
      ? serializer.serializeToString(document.doctype)
      : '<!DOCTYPE html>';
    const html = doctype + '\n' + clone.outerHTML;

    return {
      html,
      url: window.location.href,
      title: document.title,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      },
      crossOriginURLs,
      imageURLs,
      bgImageURLs
    };
  }

  function resolveURLsInCSS(cssText, baseURL) {
    return cssText.replace(/url\(["']?(?!data:)([^"')]+)["']?\)/g, (match, url) => {
      try {
        const absURL = new URL(url, baseURL).href;
        return `url("${absURL}")`;
      } catch {
        return match;
      }
    });
  }

  return captureDOM();
})();
