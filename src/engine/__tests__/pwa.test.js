import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readStyles } from '../../__tests__/readStyles';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = buf.subarray(0, 8);
  expect(sig.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

describe('PWA 離線桌面安裝資源與設定檢核', () => {
  it('public/ 目錄具備合法且尺寸精準之 iOS / Android / Maskable 圖示', () => {
    const publicDir = path.join(ROOT, 'public');
    expect(fs.existsSync(path.join(publicDir, 'favicon.svg'))).toBe(true);

    expect(readPngDimensions(path.join(publicDir, 'apple-touch-icon.png'))).toEqual({
      width: 180,
      height: 180,
    });
    expect(readPngDimensions(path.join(publicDir, 'pwa-192x192.png'))).toEqual({
      width: 192,
      height: 192,
    });
    expect(readPngDimensions(path.join(publicDir, 'pwa-512x512.png'))).toEqual({
      width: 512,
      height: 512,
    });
    expect(readPngDimensions(path.join(publicDir, 'pwa-maskable-512x512.png'))).toEqual({
      width: 512,
      height: 512,
    });
    expect(readPngDimensions(path.join(publicDir, 'push-badge-96.png'))).toEqual({
      width: 96,
      height: 96,
    });
  });

  it('index.html 具備系統名稱與 iOS 獨立視窗標籤', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
    expect(html).toContain('明德田徑訓練課表管理系統');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('black-translucent');
    expect(html).toContain('#111110');
    expect(html).toContain('apple-touch-icon.png');
    expect(html).toContain('viewport-fit=cover');
  });

  it('iOS PWA 全螢幕安全區與底部浮水印防護（safe-top / safe-bottom / safe-main-pb / 100dvh / 分頁列不貼死在底邊）', () => {
    const css = readStyles();
    expect(css).toContain('.safe-top');
    expect(css).toContain('safe-area-inset-top');
    expect(css).toContain('.safe-bottom');
    expect(css).toContain('.safe-main-pb');
    expect(css).toContain('calc(6rem + env(safe-area-inset-bottom, 0px))');

    const athleteLayout = fs.readFileSync(
      path.join(ROOT, 'src/layouts/AthleteLayout.jsx'),
      'utf-8'
    );
    expect(athleteLayout).toContain('min-h-[100dvh]');
    expect(athleteLayout).toContain('safe-top');
    expect(athleteLayout).toContain('safe-main-pb');
    expect(athleteLayout).toContain('sticky top-0 z-40');
    expect(athleteLayout).not.toContain('fixed bottom-0');

    const readJsxFiles = (dir) => {
      if (!fs.existsSync(dir)) return '';
      let content = '';
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) content += readJsxFiles(full);
        else if (entry.name.endsWith('.jsx')) content += '\n' + fs.readFileSync(full, 'utf-8');
      }
      return content;
    };

    const coachLayout =
      fs.readFileSync(path.join(ROOT, 'src/layouts/CoachLayout.jsx'), 'utf-8') +
      readJsxFiles(path.join(ROOT, 'src/layouts/coach'));
    expect(coachLayout).toContain('h-[100dvh]');
    expect(coachLayout).toContain('safe-top');
    expect(coachLayout).toContain('safe-bottom');
    expect(coachLayout).toContain('safe-main-pb');
  });

  it('手機整頁面板和置中視窗會讓開狀態列與動態島', () => {
    const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf-8');
    expect(readStyles()).toMatch(/\.safe-page-top \{\s*padding-top: env\(safe-area-inset-top/);
    expect(read('src/features/athlete-panel/AthletePanel.jsx')).toMatch(/<aside[^>]*safe-page-top/);
    expect(read('src/features/race-day/athlete/RaceExtras.jsx')).toContain('env(safe-area-inset-top)');
    for (const file of [
      'src/components/coach/CoachQuickCheckinModal.jsx',
      'src/components/coach/CoachPushCenterModal.jsx',
      'src/components/common/TracksidePaceSheetModal.jsx',
      'src/features/periodization/PeriodBlockManagerModal.jsx',
    ]) {
      expect(read(file)).toMatch(/safe-dialog/);
      expect(read(file)).toMatch(/max-h-\[min\(9\dd?vh,100%\)\]/);
    }
  });

  it('打包輸出 dist/ 具備 manifest.json 與 Workbox Service Worker 離線快取清單', () => {
    const distDir = path.join(ROOT, 'dist');
    if (!fs.existsSync(distDir)) return;

    const manifest = JSON.parse(
      fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf-8')
    );
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.name).toBe('明德田徑訓練課表管理系統');
    expect(manifest.short_name).toBe('明德田徑');
    expect(manifest.icons).toHaveLength(3);
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);

    const sw = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf-8');
    expect(sw).toContain('precacheAndRoute');
    expect(sw).toContain('google-fonts');
  });
});
