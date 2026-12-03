import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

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
  });

  it('index.html 具備系統名稱與 iOS 獨立視窗標籤', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
    expect(html).toContain('明德田徑訓練課表管理系統');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('apple-touch-icon.png');
    expect(html).toContain('viewport-fit=cover');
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
