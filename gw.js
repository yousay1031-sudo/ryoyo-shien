// 就労支援システムの画面が「受付」と話すための共通部品
// データベースの鍵は、どの画面にも入っていない。
(function () {
  const API = 'https://ntiapbggpzczmbnoiues.supabase.co/functions/v1/gateway';
  const DEVICE = 'gw_device';
  let session = null;

  class GWError extends Error {
    constructor(status, code, message) { super(message); this.status = status; this.code = code; }
  }

  async function call(action, data) {
    const headers = { 'Content-Type': 'application/json' };
    const device = localStorage.getItem(DEVICE);
    if (device) headers['x-gw-device'] = device;
    if (session) headers['x-gw-session'] = session;
    let res, body;
    try {
      res = await fetch(API, { method: 'POST', headers, body: JSON.stringify({ ...(data || {}), action }) });
      body = await res.json();
    } catch (e) {
      throw new GWError(0, 'network', '通信できませんでした。電波を確かめて、もう一度お試しください');
    }
    if (res.ok) return body;
    if (body.code === 'device_required') { localStorage.removeItem(DEVICE); askDevice(); }
    throw new GWError(res.status, body.code, body.error || 'うまく処理できませんでした');
  }

  // 最初の1回だけ：この端末を登録する
  let asking = null;
  function askDevice() {
    if (asking) return asking;
    asking = new Promise(done => {
      const ov = document.createElement('div');
      ov.id = 'gwDevice';
      ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#37474f;display:flex;align-items:center;justify-content:center;padding:20px;font-family:sans-serif';
      ov.innerHTML = '<div style="background:#fff;border-radius:18px;padding:28px 22px;width:100%;max-width:380px;text-align:center;color:#263238">'
        + '<div style="font-size:1.3rem;font-weight:700;margin-bottom:8px">この端末の登録</div>'
        + '<p style="font-size:.9rem;line-height:1.7;color:#555;margin:0 0 16px">最初の1回だけ、8桁の登録番号を入れてください。<br>番号は管理者に聞いてください。</p>'
        + '<input id="gwCode" type="tel" inputmode="numeric" maxlength="8" autocomplete="off" style="width:100%;box-sizing:border-box;padding:14px;border:2px solid #cfd8dc;border-radius:12px;font-size:1.6rem;text-align:center;letter-spacing:.2em">'
        + '<button id="gwGo" style="width:100%;margin-top:12px;padding:15px;border:0;border-radius:12px;background:#3949ab;color:#fff;font-size:1.05rem;font-weight:700;cursor:pointer">登録する</button>'
        + '<p id="gwErr" style="color:#c62828;font-size:.88rem;min-height:1.4em;margin:12px 0 0"></p></div>';
      document.body.appendChild(ov);
      const input = ov.querySelector('#gwCode'), btn = ov.querySelector('#gwGo'), err = ov.querySelector('#gwErr');
      const go = async () => {
        const code = input.value.replace(/\D/g, '');
        if (code.length !== 8) { err.textContent = '8桁の番号を入れてください'; return; }
        btn.disabled = true; err.textContent = '';
        try {
          const r = await call('device.register', { code });
          localStorage.setItem(DEVICE, r.device);
          ov.remove(); asking = null; done();
        } catch (e) { err.textContent = e.message; input.value = ''; }
        btn.disabled = false;
      };
      btn.onclick = go;
      input.onkeydown = e => { if (e.key === 'Enter') go(); };
      input.focus();
    });
    return asking;
  }
  // 登録済みならすぐ、まだなら登録が終わるまで待つ
  const ready = () => localStorage.getItem(DEVICE) ? Promise.resolve() : askDevice();

  window.GW = { call, ready, setSession: s => { session = s || null; }, hasSession: () => !!session };
})();
