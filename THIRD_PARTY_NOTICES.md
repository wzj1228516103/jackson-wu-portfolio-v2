# Third-Party Notices

This repository includes third-party open-source libraries and CC0 3D / cover assets listed below.

## 1. Scene A / Night Studio 3D Assets (`public/models/studio/`)

```text
Scene A / Night Studio
Poly Haven — CC0-1.0, https://polyhaven.com/license
  desk_lamp_arm_01 — Kuutti Siitonen (model and texture), Yann Kervran (rigging)
  https://polyhaven.com/a/desk_lamp_arm_01
  metal_office_desk — Ulan Cabanilla
  https://polyhaven.com/a/metal_office_desk
  potted_plant_02 — Rico Cilliers
  https://polyhaven.com/a/potted_plant_02
  potted_plant_04 — James Ray Cock
  https://polyhaven.com/a/potted_plant_04
Khronos glTF Sample Assets — DiffuseTransmissionTeacup, CC0-1.0
  Models and textures by Polyhaven.com and Eric Chadwick, 2023
  https://github.com/KhronosGroup/glTF-Sample-Assets/tree/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/DiffuseTransmissionTeacup
  Models repacked using mesh quantization, Meshopt and WebP.
  potted_plant_02 and the teacup have simplified meshes.
CC0-1.0 https://creativecommons.org/publicdomain/zero/1.0/legalcode
```

Original first-party parametric models (`curved-monitor.glb`, `ergonomic-chair.glb`, `mechanical-keyboard.glb`, `workstation.glb`) are authored for this project under project terms and are not third-party CC0 assets. Detailed table and verbatim runtime MIT texts are archived in `public/models/studio/LICENSES.md`.

## 2. Distributed Runtime Libraries

### Three.js (`three` ^0.174.0) — MIT License
- Source: https://github.com/mrdoob/three.js/tree/r174
- Includes `GLTFLoader`, `RoomEnvironment`, `RoundedBoxGeometry`, `BufferGeometryUtils`, and bundled `meshopt_decoder.module.js`.

```text
The MIT License

Copyright © 2010-2025 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### meshoptimizer / MeshoptDecoder — MIT License
- Source: https://github.com/zeux/meshoptimizer

```text
MIT License

Copyright (c) 2016-2025 Arseny Kapoulkine

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### marked (`marked` ^15.0.12) — MIT License
- Source: https://github.com/markedjs/marked
- Used for safe client-side Markdown lexing into pure DOM nodes.

## 3. Project Cover Asset Notices
- `public/mini-program-cover-LICENSE.txt`
- `public/noshitjava-cover-LICENSE.txt`
- `public/noshitui-cover-LICENSE.txt`
