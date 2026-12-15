/* global ExtensionAPIPersistent, ExtensionCommon, Services */

// The add-on interface can neither add to the More menu of a message nor tell what was blocked in it,
// so this reaches into the program itself. If an update renames one of these IDs, the entry goes
// missing, or the state of fonts and backgrounds becomes unknown. Nothing else breaks.
const MENU_ID = 'otherActionsPopup';
const VIEW_SOURCE_ID = 'viewSourceMenuItem';
const BLOCKED_ORIGINS_ID = 'remoteContentOptions';
const ITEM_ID = 'formattedSourceMenuItem';
const DOCUMENT_LOADED = 'chrome-document-loaded';

this.messageView = class extends ExtensionAPIPersistent {
  listeners = new Set();

  PERSISTENT_EVENTS = {
    onClicked: ({fire}) => {
      const listener = (tabId) => fire.async(tabId);
      this.listeners.add(listener);
      return {
        unregister: () => this.listeners.delete(listener),
        convert: (newFire) => {
          fire = newFire;
        },
      };
    },
  };

  onStartup() {
    Services.obs.addObserver(this, DOCUMENT_LOADED);
    this.forEachMessage((document) => this.addItem(document));
  }

  onShutdown(isAppShutdown) {
    if (isAppShutdown) {
      return;
    }
    Services.obs.removeObserver(this, DOCUMENT_LOADED);
    this.forEachMessage((document) => document.getElementById(ITEM_ID)?.remove());
  }

  observe(document) {
    this.addItem(document);
  }

  forEachMessage(callback) {
    for (const window of Services.wm.getEnumerator(null)) {
      for (const context of window.browsingContext.getAllBrowsingContextsInSubtree()) {
        if (context.window) {
          callback(context.window.document);
        }
      }
    }
  }

  addItem(document) {
    if (document.documentURI !== 'about:message' || document.getElementById(ITEM_ID)) {
      return;
    }
    const viewSource = document.querySelector(`#${MENU_ID} > #${VIEW_SOURCE_ID}`);
    if (!viewSource) {
      return;
    }
    const item = document.createXULElement('menuitem');
    item.id = ITEM_ID;
    item.className = viewSource.className;
    item.setAttribute('label', this.extension.localizeMessage('menu'));
    item.addEventListener('command', () => this.click(document.defaultView));
    viewSource.after(item);
  }

  click(window) {
    const mainWindow = window.browsingContext.topChromeWindow;
    const tabmail = mainWindow.document.getElementById('tabmail');
    const {id} = this.extension.tabManager.convert(tabmail ? tabmail.currentTabInfo : mainWindow);
    for (const listener of this.listeners) {
      listener(id);
    }
  }

  getBlockedOrigins(tabId) {
    const {nativeTab} = this.extension.tabManager.get(tabId);
    const view = nativeTab.chromeBrowser?.contentWindow ?? nativeTab;
    const message = view.messageBrowser?.contentWindow ?? view;
    return message.document.getElementById(BLOCKED_ORIGINS_ID)?.value?.split(' ').filter(Boolean) ?? [];
  }

  getAPI(context) {
    return {
      messageView: {
        getBlockedOrigins: async (tabId) => this.getBlockedOrigins(tabId),
        onClicked: new ExtensionCommon.EventManager({
          context,
          module: 'messageView',
          event: 'onClicked',
          extensionApi: this,
        }).api(),
      },
    };
  }
};
