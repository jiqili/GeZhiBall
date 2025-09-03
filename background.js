console.log('background.js is loaded')
// avoid loop requests
let captionMap = {}
let captions = []
const sendMessageToNativeApp = (title, content) => {
  fetch('http://localhost:3333/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title, content }),
  }).then((res) => {
    if (res.ok) {
      captions = []
      captionMap = {}
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icon.png',
        title: '上传成功',
        message: '成功发送内容给格致球'
      });
    }
  })
}

async function fetchAndParseVTT(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    const vttText = await response.text();
    const parsedSubtitles = parseVTT(vttText);
    captions.push(parsedSubtitles.join(' '))

  } catch (error) {
    console.error('Failed to fetch and parse VTT file:', error);
  }
}

function parseVTT(vttText) {
  const lines = vttText.split('\n');
  const subtitles = [];
  let subtitleText = '';
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (trimmedLine === '' || trimmedLine.includes('-->') || /^\d+$/.test(trimmedLine) || /[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}-\d+/
      .test(trimmedLine)) {
      continue;
    }
    subtitleText += trimmedLine + ' ';
  }
  const sentences = subtitleText.split(/(?<=[.!?])\s+/);
  for (const sentence of sentences) {
    if (sentence.trim() !== '') {
      subtitles.push(sentence.trim());
    }
  }

  return subtitles;
}

// listen to network request for caption
chrome.webRequest.onBeforeRequest.addListener(
  function (details) {
    if (details.url.includes('caption-en.vtt')) {
      console.log('Captured request to:', details.url);
      if (captionMap[details.url]) return
      captionMap[details.url] = 1
      fetchAndParseVTT(details.url, details.url)
    }
  },
  { urls: ["<all_urls>"] }
);
// listen to clicking icon
chrome.action.onClicked.addListener(function (tab) {
  console.log("Extension icon clicked!", tab, captions);
  function sendMessageToContentScript(action) {
    return chrome.tabs.query({ active: true, currentWindow: true })
      .then(tabs => {
        return chrome.tabs.sendMessage(tabs[0].id, { action: action });
      });
  }

  // 示例：发送消息到 contentScript
  sendMessageToContentScript('getContent')
    .then(response => {
      console.log('Content script response:', response);
      let content = 'Article: ' + response.data
      if (captions.length) {
        content += '\n\nCaption: ' + captions.join('')
      }
      const title = tab.title
      sendMessageToNativeApp(title, content)
    })
    .catch(error => {
      console.error('Error sending message:', error);
    });


});
// listen to url change
chrome.tabs.onActivated.addListener((activeTabInfo) => {
  console.log(activeTabInfo)
  if(captions.length) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon.png',
      title: '视频内容未保存',
      message: '您上一个页面有未上传的视频内容，切换页面将清除该数据，上一个页面刷新即可恢复'
    });
    captions = []
    captionMap = {}
  }

});
