// background.js - Service Worker for CORS bypass and resource processing

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'FETCH_RESOURCE') {
    fetchAsDataURL(message.url)
      .then(dataURL => sendResponse({ success: true, dataURL }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // async response
  }

  if (message.type === 'FETCH_CSS') {
    fetchCSSText(message.url)
      .then(cssText => sendResponse({ success: true, cssText }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'PROCESS_CAPTURE') {
    processCapturedHTML(message.data)
      .then(result => sendResponse({ success: true, result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

async function fetchAsDataURL(url) {
  const response = await fetch(url, { mode: 'cors' });
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function fetchCSSText(url) {
  const response = await fetch(url, { mode: 'cors' });
  let cssText = await response.text();
  // Resolve relative URLs within fetched CSS
  cssText = resolveURLsInCSS(cssText, url);
  return cssText;
}

function resolveURLsInCSS(cssText, baseURL) {
  return cssText.replace(/url\(["']?(?!data:)([^"')]+)["']?\)/g, (match, urlStr) => {
    try {
      const absURL = new URL(urlStr, baseURL).href;
      return `url("${absURL}")`;
    } catch {
      return match;
    }
  });
}

async function processCapturedHTML(data) {
  let { html, crossOriginURLs, imageURLs, bgImageURLs } = data;

  // Fetch cross-origin stylesheets and inject into HTML
  if (crossOriginURLs && crossOriginURLs.length > 0) {
    const cssResults = await Promise.allSettled(
      crossOriginURLs.map(url => fetchCSSText(url))
    );
    const extraCSS = cssResults
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value)
      .join('\n');

    if (extraCSS) {
      // Inject before </head>
      const headClose = html.indexOf('</head>');
      if (headClose !== -1) {
        const styleTag = `<style data-splitdemo-fetched="true">${extraCSS}</style>`;
        html = html.slice(0, headClose) + styleTag + html.slice(headClose);
      }
    }
  }

  // Replace image src URLs with base64 data URLs
  if (imageURLs && imageURLs.length > 0) {
    const imageResults = await Promise.allSettled(
      imageURLs.map(async (img) => {
        try {
          const dataURL = await fetchAsDataURL(img.absolute);
          return { ...img, dataURL };
        } catch {
          return { ...img, dataURL: null };
        }
      })
    );

    for (const result of imageResults) {
      if (result.status === 'fulfilled' && result.value.dataURL) {
        const { absolute, dataURL } = result.value;
        // Escape special regex chars in URL
        const escaped = absolute.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        html = html.replace(new RegExp(escaped, 'g'), dataURL);
      }
    }
  }

  // Replace background-image URLs with base64
  if (bgImageURLs && bgImageURLs.length > 0) {
    const bgResults = await Promise.allSettled(
      bgImageURLs.map(async (bg) => {
        try {
          const dataURL = await fetchAsDataURL(bg.absolute);
          return { ...bg, dataURL };
        } catch {
          return { ...bg, dataURL: null };
        }
      })
    );

    for (const result of bgResults) {
      if (result.status === 'fulfilled' && result.value.dataURL) {
        const { absolute, dataURL } = result.value;
        const escaped = absolute.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        html = html.replace(new RegExp(escaped, 'g'), dataURL);
      }
    }
  }

  // Also process CSS url() references remaining in <style> tags
  const cssURLPattern = /url\("?(https?:\/\/[^")\s]+)"?\)/g;
  const remainingURLs = [];
  let match;
  while ((match = cssURLPattern.exec(html)) !== null) {
    remainingURLs.push(match[1]);
  }

  if (remainingURLs.length > 0) {
    const uniqueURLs = [...new Set(remainingURLs)];
    const cssResourceResults = await Promise.allSettled(
      uniqueURLs.map(async (url) => {
        try {
          const dataURL = await fetchAsDataURL(url);
          return { url, dataURL };
        } catch {
          return { url, dataURL: null };
        }
      })
    );

    for (const result of cssResourceResults) {
      if (result.status === 'fulfilled' && result.value.dataURL) {
        const { url, dataURL } = result.value;
        const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        html = html.replace(new RegExp(escaped, 'g'), dataURL);
      }
    }
  }

  return { html };
}
