
function isPageLoaded() {
    let lastMutationTime = 0;
    const observer = new MutationObserver((mutations) => {
        lastMutationTime = Date.now();
    });

    observer.observe(document, {
        childList: true,
        subtree: true
    });

    const checkInterval = setInterval(() => {
      const now = Date.now();
      chrome.runtime.sendMessage({url: document.URL, data: document.body.innerText}, (res) => {
        console.log(res)
      })
      if (now - lastMutationTime > 2000) { // 2 seconds
          console.log('Page is likely loaded');
          observer.disconnect();
          clearInterval(checkInterval);
      }
    }, 1000);

    return checkInterval;
}


// document.addEventListener('DOMContentLoaded', function() {
//   isPageLoaded();
// });
function handleMessage(request, sender, sendResponse) {
  console.log('get message from background')
    if (request.action === 'getContent') {
      let content = ''
      const getContent = (doc) => {
        if(!doc) return
        content += doc.body.innerText
        const iframes = doc.querySelectorAll('iframe')
        if(iframes.length) {
          iframes.forEach(iframe => {
            getContent(iframe.contentDocument)
          })
        }
      }
      getContent(document)
      sendResponse({url: document.URL, data: content.replaceAll('\n', ' ')});
    }
}
chrome.runtime.onMessage.addListener(handleMessage);