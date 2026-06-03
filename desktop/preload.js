const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('storycraftDesktop', {
  platform: process.platform,
});
