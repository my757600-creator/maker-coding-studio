// 메이커 코딩 스튜디오용 micro:bit 도구 묶음 (MIT 라이선스 라이브러리·MicroPython 펌웨어)
import { MicropythonFsHex, microbitBoardId } from '@microbit/microbit-fs';
import { createUSBConnection, DeviceSelectionMode } from '@microbit/microbit-connection/usb';
import FW_V1 from './fw_v1.hex';
import FW_V2 from './fw_v2.hex';

function makeFs(mainPy) {
  const fs = new MicropythonFsHex([
    { hex: FW_V1, boardId: microbitBoardId.V1 },
    { hex: FW_V2, boardId: microbitBoardId.V2 },
  ]);
  fs.write('main.py', mainPy);
  return fs;
}
window.MBX = {
  // MicroPython 펌웨어 + main.py 가 든 universal hex (MICROBIT 드라이브에 끌어 넣기용)
  universalHex(mainPy) { return makeFs(mainPy).getUniversalHex(); },
  // 이 페이지가 열어 둔 micro:bit USB 장치를 모두 닫기 (실패한 지난 시도가 붙잡고 있을 수 있음)
  async releaseUsb() {
    if (!navigator.usb) return;
    const devs = await navigator.usb.getDevices();
    for (const d of devs) {
      if (d.opened) { try { await d.close(); } catch (e) { /* 무시 */ } }
    }
  },
  // WebUSB로 펌웨어 + main.py 를 한 번에 설치 (인터페이스를 못 잡으면 한 번 풀고 다시 시도)
  async flash(mainPy, progress) {
    const fs = makeFs(mainPy);
    await window.MBX.releaseUsb();
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      // 한 번 허락한 micro:bit는 다시 묻지 않고 바로 사용 (처음 한 번만 목록에서 고르기)
      const usb = createUSBConnection({ pauseOnHidden: false, deviceSelectionMode: DeviceSelectionMode.UseAnyAllowed });
      try {
        await usb.connect();
        await usb.flash(async (boardVersion) => fs.getIntelHex(microbitBoardId[boardVersion]), {
          partial: true,
          progress: (stage, pct) => progress && progress(stage, pct),
        });
        try { await usb.disconnect(); } catch (e) { /* 무시 */ }
        return;
      } catch (e) {
        lastErr = e;
        try { await usb.disconnect(); } catch (e2) { /* 무시 */ }
        await window.MBX.releaseUsb();
        const m = String((e && e.message) || e);
        if (!/claim|Unable to|NetworkError|InvalidState/i.test(m) || attempt === 1) throw e;
        progress && progress('Retry', null);
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
    throw lastErr;
  },
};
