export class Controls {
  constructor(camera, onFireChange, onADS, onReload, onSwap) {
    this.camera = camera;
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this.moveVec = { x: 0, y: 0 };
    this.firing = false;

    this._bindKeyboard(onReload, onSwap);
    this._bindMouse(onFireChange, onADS);
    this._bindTouch(onFireChange, onADS, onReload, onSwap);
  }

  _bindKeyboard(onReload, onSwap) {
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'r') onReload();
      if (k === '1' || k === '2' || k === 'q') onSwap();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }

  _bindMouse(onFireChange, onADS) {
    const dom = document.body;
    dom.addEventListener('mousedown', (e) => {
      if (e.target.closest('#touch-ui')) return;
      if (document.pointerLockElement !== dom && dom.requestPointerLock) {
        dom.requestPointerLock?.();
      }
      if (e.button === 0) { this.firing = true; onFireChange(true); }
      if (e.button === 2) onADS(true);
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) { this.firing = false; onFireChange(false); }
      if (e.button === 2) onADS(false);
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== dom) return;
      this.yaw -= e.movementX * 0.0024;
      this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - e.movementY * 0.0024));
    });
  }

  _bindTouch(onFireChange, onADS, onReload, onSwap) {
    const pad = document.getElementById('move-pad');
    let padTouchId = null;
    let lookTouchId = null;
    let lastLook = { x: 0, y: 0 };

    pad?.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      padTouchId = t.identifier;
    }, { passive: true });

    addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === padTouchId && pad) {
          const rect = pad.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = Math.max(-50, Math.min(50, t.clientX - cx)) / 50;
          const dy = Math.max(-50, Math.min(50, t.clientY - cy)) / 50;
          this.moveVec = { x: dx, y: dy };
        } else if (t.identifier === lookTouchId) {
          const dx = t.clientX - lastLook.x;
          const dy = t.clientY - lastLook.y;
          lastLook = { x: t.clientX, y: t.clientY };
          this.yaw -= dx * 0.006;
          this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - dy * 0.006));
        }
      }
    }, { passive: true });

    addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.target.closest('#touch-ui')) continue;
        if (lookTouchId === null) {
          lookTouchId = t.identifier;
          lastLook = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: true });

    const releaseTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === padTouchId) { padTouchId = null; this.moveVec = { x: 0, y: 0 }; }
        if (t.identifier === lookTouchId) lookTouchId = null;
      }
    };
    addEventListener('touchend', releaseTouch);
    addEventListener('touchcancel', releaseTouch);

    const bindHold = (id, fn) => {
      const el = document.getElementById(id);
      el?.addEventListener('touchstart', (e) => { e.preventDefault(); fn(true); }, { passive: false });
      el?.addEventListener('touchend', () => fn(false));
    };
    bindHold('btn-fire', (v) => { this.firing = v; onFireChange(v); });
    bindHold('btn-ads', onADS);
    document.getElementById('btn-reload')?.addEventListener('click', onReload);
    document.getElementById('btn-swap')?.addEventListener('click', onSwap);
  }

  getMoveInput() {
    let x = this.moveVec.x;
    let z = this.moveVec.y;
    if (this.keys.has('w')) z -= 1;
    if (this.keys.has('s')) z += 1;
    if (this.keys.has('a')) x -= 1;
    if (this.keys.has('d')) x += 1;
    return { x, z };
  }

  applyCameraRotation() {
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }
}
