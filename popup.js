const startBtn = document.getElementById('start');
const stopBtn = document.getElementById('stop');
const langInput = document.getElementById('lang');
const overlayCheckbox = document.getElementById('overlay');

startBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  const payload = {
    action: 'start_listening',
    lang: langInput.value || 'en-US',
    overlay: overlayCheckbox.checked
  };

  // Inject the content script into the page (if not already injected)
  await chrome.scripting.executeScript({
    target: {tabId: tab.id},
    files: ['content_script.js']
  });

  // Send message to content script
  chrome.tabs.sendMessage(tab.id, {__VOICE_EXT_CMD: 'start_listening', payload});
  
  startBtn.disabled = true;
  stopBtn.disabled = false;
});


stopBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  chrome.tabs.sendMessage(tab.id, {__VOICE_EXT_CMD: 'stop_listening'});
  startBtn.disabled = false;
  stopBtn.disabled = true;
});

