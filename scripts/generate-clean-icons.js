const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { PNG } = require('pngjs');
const iu = require('@expo/image-utils');

// Helper: composite srcPng onto dstPng at (dstX, dstY)
function composite(dstPng, srcPng, dstX, dstY) {
  for (let y = 0; y < srcPng.height; y++) {
    for (let x = 0; x < srcPng.width; x++) {
      const sIdx = (srcPng.width * y + x) * 4;
      const sa = srcPng.data[sIdx + 3];
      if (sa === 0) continue;

      const dx = dstX + x;
      const dy = dstY + y;
      if (dx < 0 || dx >= dstPng.width || dy < 0 || dy >= dstPng.height) continue;

      const dIdx = (dstPng.width * dy + dx) * 4;
      const normSa = sa / 255;
      const invSa = 1 - normSa;

      dstPng.data[dIdx] = Math.round(srcPng.data[sIdx] * normSa + dstPng.data[dIdx] * invSa);
      dstPng.data[dIdx + 1] = Math.round(srcPng.data[sIdx + 1] * normSa + dstPng.data[dIdx + 1] * invSa);
      dstPng.data[dIdx + 2] = Math.round(srcPng.data[sIdx + 2] * normSa + dstPng.data[dIdx + 2] * invSa);
      dstPng.data[dIdx + 3] = Math.min(255, dstPng.data[dIdx + 3] + sa);
    }
  }
}

// Draw anti-aliased squircle
function distToRoundedRect(x, y, rx, ry, rw, rh, r) {
  const cx = Math.max(rx + r, Math.min(x, rx + rw - r));
  const cy = Math.max(ry + r, Math.min(y, ry + rh - r));
  return Math.hypot(x - cx, y - cy) - r;
}

async function run() {
  const root = path.resolve(__dirname, '..');
  const centeredEmblemPath = path.join(root, 'assets', 'dareliman_emblem_centered.png');

  console.log('1. Generating Master 1024x1024 squircle icon with smaller emblem...');
  const size = 1024;
  const masterIcon = new PNG({ width: size, height: size });
  masterIcon.data.fill(0);

  const inset = 44;
  const w = size - inset * 2;
  const h = size - inset * 2;
  const radius = 200;

  // Soft shadow
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = distToRoundedRect(x, y - 12, inset, inset, w, h, radius);
      if (d > 0 && d < 28) {
        const alpha = Math.round((1 - d / 28) * 40);
        const idx = (y * size + x) * 4;
        masterIcon.data[idx] = 160;
        masterIcon.data[idx + 1] = 175;
        masterIcon.data[idx + 2] = 170;
        masterIcon.data[idx + 3] = alpha;
      }
    }
  }

  // White squircle body
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = distToRoundedRect(x, y, inset, inset, w, h, radius);
      const idx = (y * size + x) * 4;
      if (d <= 0) {
        masterIcon.data[idx] = 255;
        masterIcon.data[idx + 1] = 255;
        masterIcon.data[idx + 2] = 255;
        masterIcon.data[idx + 3] = 255;
      } else if (d < 1.5) {
        const edgeAlpha = Math.max(0, Math.min(1, 1 - d / 1.5));
        masterIcon.data[idx] = 255;
        masterIcon.data[idx + 1] = 255;
        masterIcon.data[idx + 2] = 255;
        masterIcon.data[idx + 3] = Math.max(masterIcon.data[idx + 3], Math.round(edgeAlpha * 255));
      }
    }
  }

  // Smaller centered emblem (460px in 1024px canvas)
  const masterEmblemRes = await iu.generateImageAsync(
    { projectRoot: root, cacheType: 'icons' },
    { src: centeredEmblemPath, width: 460, height: 460, resizeMode: 'contain', backgroundColor: 'transparent' }
  );
  const masterEmblemPng = PNG.sync.read(masterEmblemRes.source);
  composite(masterIcon, masterEmblemPng, Math.round((size - 460) / 2), Math.round((size - 460) / 2));

  const masterIconPath = '/tmp/master_icon_preview.png';
  fs.writeFileSync(masterIconPath, PNG.sync.write(masterIcon));
  fs.writeFileSync(path.join(root, 'assets', 'icon.png'), PNG.sync.write(masterIcon));
  fs.writeFileSync(path.join(root, 'assets', 'launcher_source.png'), PNG.sync.write(masterIcon));
  console.log('Saved master squircle icon (emblem 460px in 1024px)');

  console.log('2. Generating assets/android-icon-foreground.png (1024x1024, emblem 430px centered)...');
  const fg1024 = new PNG({ width: 1024, height: 1024 });
  fg1024.data.fill(0);
  const fgEmblem1024Res = await iu.generateImageAsync(
    { projectRoot: root, cacheType: 'icons' },
    { src: centeredEmblemPath, width: 430, height: 430, resizeMode: 'contain', backgroundColor: 'transparent' }
  );
  const fgEmblem1024Png = PNG.sync.read(fgEmblem1024Res.source);
  composite(fg1024, fgEmblem1024Png, Math.round((1024 - 430) / 2), Math.round((1024 - 430) / 2));
  fs.writeFileSync(path.join(root, 'assets', 'android-icon-foreground.png'), PNG.sync.write(fg1024));

  console.log('3. Generating assets/android-icon-background.png (1024x1024, #FFFFFF)...');
  const bg1024 = new PNG({ width: 1024, height: 1024 });
  bg1024.data.fill(255);
  fs.writeFileSync(path.join(root, 'assets', 'android-icon-background.png'), PNG.sync.write(bg1024));

  console.log('4. Generating assets/splash-icon.png (1024x1024, emblem 430px centered)...');
  const splash1024 = new PNG({ width: 1024, height: 1024 });
  splash1024.data.fill(0);
  const splashEmbRes = await iu.generateImageAsync(
    { projectRoot: root, cacheType: 'icons' },
    { src: centeredEmblemPath, width: 430, height: 430, resizeMode: 'contain', backgroundColor: 'transparent' }
  );
  composite(splash1024, PNG.sync.read(splashEmbRes.source), Math.round((1024 - 430) / 2), Math.round((1024 - 430) / 2));
  fs.writeFileSync(path.join(root, 'assets', 'splash-icon.png'), PNG.sync.write(splash1024));

  console.log('5. Generating Android adaptive mipmaps (safe padding, NOT stretched)...');
  // adaptiveSize is 108dp. Safe zone diameter is 72dp.
  // We use fgEmblemSize ~ 44dp (~41% of adaptiveSize) to ensure ample white padding inside launcher mask!
  const mipmaps = [
    { dir: 'mipmap-mdpi', legacySize: 48, adaptiveSize: 108, fgEmblemSize: 44 },
    { dir: 'mipmap-hdpi', legacySize: 72, adaptiveSize: 162, fgEmblemSize: 66 },
    { dir: 'mipmap-xhdpi', legacySize: 96, adaptiveSize: 216, fgEmblemSize: 88 },
    { dir: 'mipmap-xxhdpi', legacySize: 144, adaptiveSize: 324, fgEmblemSize: 132 },
    { dir: 'mipmap-xxxhdpi', legacySize: 192, adaptiveSize: 432, fgEmblemSize: 176 },
  ];

  const resBase = path.join(root, 'android', 'app', 'src', 'main', 'res');

  for (const m of mipmaps) {
    const targetDir = path.join(resBase, m.dir);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    // A. ic_launcher.webp (squircle with safe margin)
    const legImg = await iu.generateImageAsync(
      { projectRoot: root, cacheType: 'icons' },
      { src: masterIconPath, width: m.legacySize, height: m.legacySize, resizeMode: 'contain', backgroundColor: 'transparent' }
    );
    const legPng = path.join(targetDir, 'temp_leg.png');
    fs.writeFileSync(legPng, legImg.source);
    try {
      execSync('/usr/local/bin/cwebp -q 95 ' + legPng + ' -o ' + path.join(targetDir, 'ic_launcher.webp'), { stdio: 'pipe' });
    } catch {}
    fs.unlinkSync(legPng);

    // B. ic_launcher_round.webp (circle)
    const roundImg = await iu.generateImageAsync(
      { projectRoot: root, cacheType: 'icons' },
      { src: masterIconPath, width: m.legacySize, height: m.legacySize, resizeMode: 'contain', backgroundColor: 'transparent', borderRadius: m.legacySize / 2 }
    );
    const roundPng = path.join(targetDir, 'temp_round.png');
    fs.writeFileSync(roundPng, roundImg.source);
    try {
      execSync('/usr/local/bin/cwebp -q 95 ' + roundPng + ' -o ' + path.join(targetDir, 'ic_launcher_round.webp'), { stdio: 'pipe' });
    } catch {}
    fs.unlinkSync(roundPng);

    // C. ic_launcher_background.webp (pure white)
    const bgPng = new PNG({ width: m.adaptiveSize, height: m.adaptiveSize });
    bgPng.data.fill(255);
    const bgPngPath = path.join(targetDir, 'temp_bg.png');
    fs.writeFileSync(bgPngPath, PNG.sync.write(bgPng));
    try {
      execSync('/usr/local/bin/cwebp -q 95 ' + bgPngPath + ' -o ' + path.join(targetDir, 'ic_launcher_background.webp'), { stdio: 'pipe' });
    } catch {}
    fs.unlinkSync(bgPngPath);

    // D. ic_launcher_foreground.webp (COMPOSITED into transparent canvas, NOT stretched!)
    const fgCanvas = new PNG({ width: m.adaptiveSize, height: m.adaptiveSize });
    fgCanvas.data.fill(0); // completely transparent
    const emblemResized = await iu.generateImageAsync(
      { projectRoot: root, cacheType: 'icons' },
      { src: centeredEmblemPath, width: m.fgEmblemSize, height: m.fgEmblemSize, resizeMode: 'contain', backgroundColor: 'transparent' }
    );
    const emblemResizedPng = PNG.sync.read(emblemResized.source);
    const offX = Math.round((m.adaptiveSize - m.fgEmblemSize) / 2);
    const offY = Math.round((m.adaptiveSize - m.fgEmblemSize) / 2);
    composite(fgCanvas, emblemResizedPng, offX, offY);

    const fgPngPath = path.join(targetDir, 'temp_fg.png');
    fs.writeFileSync(fgPngPath, PNG.sync.write(fgCanvas));
    try {
      execSync('/usr/local/bin/cwebp -q 95 ' + fgPngPath + ' -o ' + path.join(targetDir, 'ic_launcher_foreground.webp'), { stdio: 'pipe' });
    } catch {}
    fs.unlinkSync(fgPngPath);

    console.log(`Updated ${m.dir}: adaptive ${m.adaptiveSize}px, emblem ${m.fgEmblemSize}px centered (41%)`);
  }

  console.log('6. Generating native splash drawables (42% inside 288dp adaptive-icon safe zone)...');
  const splashSizes = [
    { dir: 'drawable-mdpi', size: 288, iconSize: 121 },
    { dir: 'drawable-hdpi', size: 432, iconSize: 182 },
    { dir: 'drawable-xhdpi', size: 576, iconSize: 242 },
    { dir: 'drawable-xxhdpi', size: 864, iconSize: 363 },
    { dir: 'drawable-xxxhdpi', size: 1152, iconSize: 484 },
  ];

  for (const s of splashSizes) {
    const sCanvas = new PNG({ width: s.size, height: s.size });
    sCanvas.data.fill(0);
    const sEmb = await iu.generateImageAsync(
      { projectRoot: root, cacheType: 'icons' },
      { src: centeredEmblemPath, width: s.iconSize, height: s.iconSize, resizeMode: 'contain', backgroundColor: 'transparent' }
    );
    composite(sCanvas, PNG.sync.read(sEmb.source), Math.round((s.size - s.iconSize) / 2), Math.round((s.size - s.iconSize) / 2));
    fs.writeFileSync(path.join(resBase, s.dir, 'splashscreen_logo.png'), PNG.sync.write(sCanvas));
    console.log('Updated ' + s.dir + '/splashscreen_logo.png');
  }

  // default drawable/splashscreen_logo.png (1x mdpi baseline 288x288 so intrinsic dp matches 288dp)
  const defCanvas = new PNG({ width: 288, height: 288 });
  defCanvas.data.fill(0);
  const defEmb = await iu.generateImageAsync(
    { projectRoot: root, cacheType: 'icons' },
    { src: centeredEmblemPath, width: 121, height: 121, resizeMode: 'contain', backgroundColor: 'transparent' }
  );
  composite(defCanvas, PNG.sync.read(defEmb.source), Math.round((288 - 121) / 2), Math.round((288 - 121) / 2));
  fs.writeFileSync(path.join(resBase, 'drawable', 'splashscreen_logo.png'), PNG.sync.write(defCanvas));
  console.log('Updated drawable/splashscreen_logo.png');

  console.log('ALL ICONS AND DRAWABLES GENERATED CLEANLY WITH PROPER PADDING!');
}

run().catch(console.error);
