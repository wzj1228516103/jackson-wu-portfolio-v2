# Scene A (Night Studio) 3D 资产来源与开源许可归档

本目录包含 Scene A（深夜工作室）使用的 9 件自托管 Meshopt GLB 模型（总计 1,174,400 B，5 件 CC0 1.0 + 4 件项目原创）。公开站仅从本站加载自托管 GLB，不向外部资产源发请求。

## 1. 5 件 CC0 1.0 第三方模型

| 模型文件 | 作者与出处 | 直接来源 | 压缩处理 | 许可证 |
|---|---|---|---|---|
| `desk_lamp_arm_01.glb` | Kuutti Siitonen (model & texture), Yann Kervran (rigging) — [Poly Haven](https://polyhaven.com/a/desk_lamp_arm_01) | [1K glTF](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf) | Meshopt + KHR_mesh_quantization + WebP 512×512 | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `metal_office_desk.glb` | Ulan Cabanilla — [Poly Haven](https://polyhaven.com/a/metal_office_desk) | [1K glTF](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/metal_office_desk/metal_office_desk_1k.gltf) | Meshopt + KHR_mesh_quantization + WebP 512×512 | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `potted_plant_02.glb` | Rico Cilliers — [Poly Haven](https://polyhaven.com/a/potted_plant_02) | [1K glTF](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/potted_plant_02/potted_plant_02_1k.gltf) | 简化网格 + Meshopt + KHR_mesh_quantization + WebP 384×384 | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `potted_plant_04.glb` | James Ray Cock — [Poly Haven](https://polyhaven.com/a/potted_plant_04) | [1K glTF](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/potted_plant_04/potted_plant_04_1k.gltf) | Meshopt + KHR_mesh_quantization + WebP 256×256 | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `teacup.glb` | Polyhaven.com and Eric Chadwick (2023) — [Khronos glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/DiffuseTransmissionTeacup) | [DiffuseTransmissionTeacup.glb](https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/DiffuseTransmissionTeacup/glTF-Binary/DiffuseTransmissionTeacup.glb) | 简化网格 + Meshopt + KHR_mesh_quantization + WebP 256×128 / 256×256 | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

- Poly Haven 许可说明：https://polyhaven.com/license
- CC0 1.0 法律文本：https://creativecommons.org/publicdomain/zero/1.0/legalcode

## 2. 4 件项目原创参数化模型（首方授权）

以下 4 件模型为本项目原创参数化几何与 PBR 材质生成，按本项目首方版权管理（非第三方 CC0）：

- `curved-monitor.glb`：曲面显示器（独立圆角外壳、曲面 UV 显示层、支架、通风口与接线）
- `ergonomic-chair.glb`：人体工学椅（五星脚轮、承重弧架、腰托、软座、头枕与双扶手）
- `mechanical-keyboard.glb`：机械键盘（分排倒角键帽与双色功能键）
- `workstation.glb`：双风扇主机塔（前格栅、双风扇、面板接口与金属包边）

## 3. 分发运行库 MIT 许可原文

### Three.js (r174) — MIT License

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
