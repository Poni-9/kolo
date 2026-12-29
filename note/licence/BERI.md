# Kaj je v mapi `note` od drugih

| Datoteke | Od kod | Licenca | Kaj je spremenjeno |
| --- | --- | --- | --- |
| `m1/telo.onnx`, `m1/ocena.onnx`, `m1/glave.onnx`, `m1/tabele.bin` | [Transkun V2](https://github.com/Yujia-Yan/Transkun), Yujia Yan, Frank Cwitkowitz, Zhiyao Duan; izvoz ONNX [Ossia](https://huggingface.co/ossia-music/transkun-onnx) | MIT (`Transkun-MIT.txt`) | razdeljeno na tri dele, uteži v 16 bitih |
| `m1/dobe.onnx` | [Beat This!](https://github.com/CPJKU/beat_this), JKU Linz | MIT (`BeatThis-MIT.txt`) | mala različica, izvoz ONNX, uteži v 16 bitih |
| `m1/uho.onnx` | [Basic Pitch](https://github.com/spotify/basic-pitch), Spotify | Apache 2.0 (`BasicPitch-Apache-2.0.txt`, `BasicPitch-NOTICE.txt`) | nespremenjeno |
| `ort/` | [onnxruntime-web](https://github.com/microsoft/onnxruntime) 1.31.1, Microsoft | MIT (`onnxruntime-MIT.txt`) | nespremenjeno |
| `verovio/` | [Verovio](https://github.com/rism-digital/verovio/tree/version-6.5.0) 6.5.0, RISM Digital Center | LGPL 3.0 (`Verovio-LGPL-3.0.txt`, `GPL-3.0.txt`) | nespremenjeno, naloži se kot ločena knjižnica in se da zamenjati; notne pisave v njej so pod SIL OFL |
| `m1/crke.json` | obrisi črk [Archivo](https://github.com/Omnibus-Type/Archivo) in not Leipzig (iz Verovia) za PDF | SIL OFL 1.1 (`../../font/OFL.txt`) | samo potrebni znaki |

`m1/mreze.bin` (roki, dobe, takti, melodija) in `m1/prsti.bin` (prsti) so majhne mreže, naučene za to aplikacijo.

Zbirke, na katerih so se mreže učile, dovolijo **samo nekomercialno rabo**, zato to velja tudi za to aplikacijo:

- [MAESTRO](https://magenta.tensorflow.org/datasets/maestro) (CC BY-NC-SA 4.0): Transkun
- [PianoVAM](https://huggingface.co/datasets/PianoVAM/PianoVAM_v1) (CC BY-NC 4.0): roki in prsti
- [ASAP](https://github.com/fosfrancesco/asap-dataset) (CC BY-NC-SA 4.0): dobe in takti
- [POP909](https://github.com/music-x-lab/POP909-Dataset) (MIT): dobe, melodija, pravila za akorde
