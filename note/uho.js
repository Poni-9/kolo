// Zvok z mikrofona v kosih po 1024 vzorcev
registerProcessor('uho', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(1024); this.i = 0; } process([[x]]) { if (x) for (const v of x) { this.b[this.i++] = v; if (this.i === 1024) { this.port.postMessage(this.b.slice()); this.i = 0; } } return true; } });
