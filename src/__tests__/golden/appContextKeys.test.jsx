import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { AppProvider, useApp } from '../../contexts/AppContext';

/**
 * useApp() 給頁面用的名稱。少一個就有頁面會壞，多一個表示內部的東西漏出來了。
 * 確定要增減時：npx vitest run src/__tests__/golden/appContextKeys -u
 */
it('useApp() 給出的名稱和型別不變', async () => {
  let ctx = null;
  function Probe() {
    ctx = useApp();
    return null;
  }
  renderToString(
    <MemoryRouter>
      <AppProvider>
        <Probe />
      </AppProvider>
    </MemoryRouter>
  );
  const lines = Object.keys(ctx)
    .sort()
    .map((k) => `${k}: ${Array.isArray(ctx[k]) ? 'array' : typeof ctx[k]}`);
  await expect(`${lines.join('\n')}\n`).toMatchFileSnapshot('./snapshots/app-context-keys.txt');
});
