import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  srcDir: 'src',
  entrypointsDir: 'entrypoints',
  manifest: ({ browser, mode }) => {
    const isFirefox = browser === 'firefox';
    return {
      name: 'Linkdrop',
      short_name: 'Linkdrop',
      description:
        'A polished bookmark manager for your self-hosted Linkwarden server.',
      version: '1.0.0',
      homepage_url: 'https://github.com/taxin404/linkdrop',
      icons: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
      action: {
        default_title: 'Open Linkdrop',
        default_icon: {
          16: 'icon/16.png',
          32: 'icon/32.png',
          48: 'icon/48.png',
          128: 'icon/128.png',
        },
      },
      permissions: [
        'storage',
        'tabs',
        'activeTab',
        'scripting',
        'contextMenus',
      ],
      ...(isFirefox
        ? { optional_permissions: ['https://*/*', 'http://*/*'] }
        : { optional_host_permissions: ['https://*/*', 'http://*/*'] }),
      commands: {
        _execute_action: {
          suggested_key: {
            default: 'Ctrl+Shift+L',
            mac: 'Command+Shift+L',
          },
          description: 'Open Linkdrop',
        },
        'quick-save-page': {
          suggested_key: {
            default: 'Alt+Shift+S',
            mac: 'Option+Shift+S',
          },
          description: 'Quick save the current page',
        },
        'focus-search': {
          suggested_key: {
            default: 'Alt+Shift+F',
            mac: 'Option+Shift+F',
          },
          description: 'Open Linkdrop and focus search',
        },
      },
      options_ui: {
        page: 'options.html',
        open_in_tab: true,
      },
      content_security_policy: {
        extension_pages:
          "default-src 'self'; script-src 'self'; object-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; connect-src 'self' https: http:; font-src 'self' data:;",
      },
      ...(isFirefox
        ? {
            browser_specific_settings: {
              gecko: {
                id: 'linkdrop@linkdrop.local',
                strict_min_version: '121.0',
              },
            },
          }
        : {
            minimum_chrome_version: '116',
          }),
      ...(mode === 'development'
        ? {
            // WXT's dev server needs this for HMR in extension pages.
          }
        : {}),
    };
  },
});
