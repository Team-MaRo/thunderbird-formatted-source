browser.messageView.onClicked.addListener((tabId) => void showSource(tabId));
browser.commands.onCommand.addListener((_command, tab) => void showSource(tab.id));

async function showSource(tabId: number): Promise<void> {
  const {messages: [message]} = await browser.messageDisplay.getDisplayedMessages(tabId);
  if (message) {
    await browser.tabs.create({url: `viewer.html?id=${message.id}&tab=${tabId}`});
  }
}
