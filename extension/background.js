// Opens the settings when the gear in the popover is clicked, which a page can't do itself.

chrome.runtime.onMessage.addListener(async (message) => {
  if (message !== 'open-settings') return;

  try {
    await chrome.action.openPopup();
  } catch {
    // Chrome can refuse, for example when another window is in front.
    await chrome.runtime.openOptionsPage();
  }
});
