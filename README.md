# 車廂追逐戰

PS1 低面數風嘅 3D 跑酷小遊戲：爸爸喺車廂追 Quinney。手機、平板、電腦瀏覽器都開到，一局大約 1 分鐘。

![結局畫面](畫面.png)

## 點玩

撳呢度直接玩：https://huangkun1985.github.io/train-chase/

或者下載 `車廂追逐戰_單檔版.html`，用瀏覽器開就玩得，唔使上網。

- 手機：左右掃轉線、向上掃跳、向下掃滑低
- 電腦：方向鍵或者 WASD；P 暫停、M 靜音

## 檔案

- `車廂追逐戰_單檔版.html`：全部模型、程式、聲音包埋一個檔
- `遊戲/`：源碼同模型，開 `遊戲/index.html` 亦玩得
- `遊戲/src/`：遊戲程式（Three.js）
- `遊戲/assets/`：爸爸、Quinney、場景道具嘅 GLB

## 自己打包（Windows）

喺 `遊戲/` 入面行 `npm install`，再行 `python build.py`。測試：`python test_game.py`（要 Python Playwright 同 Chrome）、`node test_level.mjs`。

Blender 場景、製作腳本同錄影冇放入呢個 repo。

## 音效鳴謝

音效係 freesound.org 嘅真實錄音，全部出處喺 `音效鳴謝.txt`。

- [Exit gate at the MTR station](https://freesound.org/s/388410/)，jumpbug99，CC BY-NC 4.0（不可商用）
- [LS_33514_HK_trainMTR.wav](https://freesound.org/s/441113/)，kevp888，CC BY 4.0

以上錄音有剪短、降噪同調音量。同港鐵公司冇關係。

搞笑報站係 AI 生成嘅原創聲線（Seed Audio 1.5），唔係真廣播員。
