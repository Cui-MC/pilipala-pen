import * as NativePlayer from 'player';
import { BasePage } from './base-page.js';

// 逻辑画布宽度来自设备 profile（profiles/youdao-x5.md，真机截屏证实）：
// 有道 X5 的 Falcon UI 合成面为横向条带 800x254，物理面板 254x800（direction=270）。
const DESIGN_WIDTH = 960;

class App extends $falcon.App {
  constructor() {
    super();
  }

  onLaunch(options) {
    super.onLaunch(options);
    let width = DESIGN_WIDTH;
    try {
      const raw = NativePlayer.info();
      const device = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (device && Number(device.screenWidth) >= 800 && Number(device.screenWidth) <= 1920) width = Number(device.screenWidth);
    } catch (e) { /* 使用 X5 默认画布 */ }
    // X7 的 960x266 屏幕保持原生像素，避免把 800x254 页面放大到 960x305 而裁掉底栏。
    this.setViewPort(width);
    $falcon.useDefaultBasePageClass(BasePage);
  }

  onShow() {
    super.onShow();
  }

  onHide() {
    super.onHide();
  }

  onDestroy() {
    super.onDestroy();
  }
}

export default App;

