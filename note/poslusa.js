// Posluša v živo: majhna mreža Basic Pitch (Spotify, Apache 2.0) pove, kateri toni so se pravkar začeli
const AT = new URL('../note/', self.location.href).href; let S = null, ort = null;
onmessage = async e => {
  const { t, x, at } = e.data; try {
    if (t === 'zacni') { ort = await import(AT + 'ort/ort.wasm.min.mjs'); ort.env.wasm.wasmPaths = AT + 'ort/'; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; S = await ort.InferenceSession.create(AT + 'm1/uho.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 }); await S.run({ [S.inputNames[0]]: new ort.Tensor('float32', new Float32Array(43844), [1, 43844, 1]) }); return postMessage({ t: 'pripravljen' }); }
    const r = await S.run({ [S.inputNames[0]]: new ort.Tensor('float32', x, [1, 43844, 1]) }), n = 48, a = (172 - n) * 88, on = r['StatefulPartitionedCall:2'].data.slice(a, 172 * 88), no = r['StatefulPartitionedCall:1'].data.slice(a, 172 * 88); postMessage({ t: 'slisim', on, no, n, at }, [on.buffer, no.buffer]);
  } catch (x) { postMessage({ t: 'napaka', m: x.message || String(x) }); }
};
