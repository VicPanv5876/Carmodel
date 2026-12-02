# Sportback glTF Studio · 宽体概念轿跑 3D 模型生成器

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![glTF 2.0](https://img.shields.io/badge/Khronos-glTF%202.0-green.svg)](https://registry.khronos.org/glTF/)
[![Three.js](https://img.shields.io/badge/Three.js-Procedural%203D-black.svg)](https://threejs.org/)

一个**零外部模型、零外部贴图、纯代码程序化构建**的宽体溜背概念轿跑 3D 展示与导出工作室。项目基于 Three.js + React + TypeScript 构建，参考 Khronos Group `glTF-Sample-Assets` 工业级 PBR 资产规范，支持在线交互调试并**一键导出无版权风险的标准 `.glb` 模型**，可直接用于 **360° 全景环视、车机 HMI、自动驾驶可视化、Web 展厅、Unity / Unreal / Blender** 等场景。

---

## 核心特性

- **100% 程序化建模（零外部资产）**：车身宽体参数化放样曲面、溜背穹顶、无框车窗、蜂窝中网、矩阵前灯组、贯穿式尾灯、电动升降尾翼、22 寸双色分叉锻造轮毂、打孔碳陶刹车盘与同轴六活塞卡钳、四座座舱均由 TypeScript 代码实时生成，彻底无品牌标志与外部素材版权风险。
- **Khronos glTF 2.0 工业级 PBR 扩展**：
  - `KHR_materials_clearcoat`（多层车漆清漆反射）
  - `KHR_materials_iridescence`（随角异色幻彩车漆）
  - `KHR_materials_transmission`（物理折射车窗与灯罩）
  - `KHR_materials_emissive_strength`（HDR 自发光灯组与转向灯）
  - `KHR_materials_variants`（内置 6 套官方格式材质变体：水泥灰 / 曜石黑 / 绯红金属 / 极光翠 / 星云幻彩 / 冰川珠光白）
- **开箱即用的车辆机械机构**：
  - **阿克曼几何（Ackermann）前轮转向**（±28°）与座舱方向盘实时联动
  - **独立左右 / 双闪转向灯**（前后灯组 + 后视镜同步闪烁，独立可编程材质）
  - **标准四轮原地滚动**：导出 `.glb` 采用标准 TRS 变换并内置 `Wheel_Roll` 连续前进滚动动画，严格锁定轴心高度（`Y = 0.36m`），贴地不偏移
  - **电动尾翼升降** & **12 大总成爆炸拆解视图**
- **一键导出标准 `.glb`**：点击右上角「导出 .glb」即可生成约 1.5 MB 的 `Sportback-Concept-glTF2.glb`，自动复位预览姿态并完整打包全部材质变体与四轮滚动动画。

---

## 本地运行与构建

环境要求：**Node.js v20+（推荐 LTS）**，无需任何 API Key 或后端服务，完全离线可用。

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器 (http://localhost:3000)
npm run dev

# 3. 类型检查
npm run lint

# 4. 打包生产静态文件（输出至 dist/）
npm run build

# 5. 运行核心几何与导出单元测试
npx tsx --test src/car/geometry/sportbackProfile.test.ts src/car/geometry/steeringMath.test.ts src/car/export/glbVariantsPatcher.test.ts src/car/export/wheelAnimation.test.ts
```

---

## 导出的 `.glb` 节点与材质规范（二次开发对接）

导出的 `Sportback-Concept-glTF2.glb` 严格遵循 glTF 2.0 右手坐标系：**车头朝向 `+Z`，车身向上 `+Y`，车身左侧 `+X`，四轮底部精准贴地 `Y = 0.00m`**（整车尺寸约 `4.98m × 1.94m × 1.42m`，轴距 `2.92m`，轮径 `0.72m`）。

### 关键可动节点

| 节点名称 | 说明 | 推荐驱动方式 |
| --- | --- | --- |
| `Sportback_Concept_Car` | 整车根节点 | 车辆世界位姿控制 |
| `Wheel_FL_SteerPivot` / `Wheel_FR_SteerPivot` | 左前 / 右前转向节枢轴 | 绕本地 `Y` 轴旋转（左转为正，右转为负） |
| `Wheel_FL_SpinGroup` / `Wheel_FR_SpinGroup` | 前轮滚动总成（含胎、轮毂、刹车盘） | 绕本地 `+X` 轴正向递增即为前进滚动 |
| `Wheel_RL_SpinGroup` / `Wheel_RR_SpinGroup` | 后轮滚动总成（后轮无多余转向节） | 绕本地 `+X` 轴正向递增即为前进滚动 |
| `Interior_SteeringWheel` | 座舱方向盘 | 绕本地 `Z` 轴联动旋转 |
| `Spoiler_RetractableAssembly` | 主动电动尾翼 | 沿 `+Y/-Z` 平移并绕 `X` 轴上扬 |

> **内置动画剪辑**：`Wheel_Roll`（2.0 秒循环，四元数关键帧驱动四轮 `*_SpinGroup` 平滑向前滚动）。

### 关键可控材质名称

| 材质名称 | 用途 |
| --- | --- |
| `CarPaint_Body` | 车身主漆（绑定 6 套 `KHR_materials_variants`） |
| `LED_TurnSignal_Left` / `LED_TurnSignal_Right` | 独立左 / 右转向灯（调节 `emissiveIntensity` 即可闪烁） |
| `LED_Headlight_DRL` / `LED_Taillight_OLED` | 前后主行车灯与贯穿尾灯 |
| `BrakeCaliper_Accent` | 六活塞刹车卡钳 |
| `Glass_CabinSmoked` | 物理透射座舱玻璃 |

### 在 Three.js / Unity / Blender 中使用

- **Three.js**：使用 `GLTFLoader` 加载后，直接通过 `scene.getObjectByName('Wheel_FL_SpinGroup')` 驱动车轮滚动，或使用 `THREE.AnimationMixer` 播放内置 `Wheel_Roll` 动画。
- **Unity**：安装官方 **glTFast** 插件后拖入 `.glb`，即可直接读取节点树、PBR 材质与动画。
- **Blender**：`File → Import → glTF 2.0 (.glb/.gltf)` 导入后可手工精修细节；重新导出时保持上述节点名与轮轴原点即可无缝兼容原有驱动代码。

---

## 展台快捷键

| 快捷键 | 功能 |
| --- | --- |
| `1` – `6` | 切换 6 组影棚相机机位（前 3/4、侧颜、尾 3/4、俯视、轮毂、座舱） |
| `Q` / `E` / `F` | 切换 左转向灯 / 右转向灯 / 双闪警示灯 |
| `Space` | 展开 / 收起电动尾翼 |
| `H` | 收起 / 展开底部控制栏 |

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。模型及贴图均为原创程序化生成且不含任何汽车品牌标识，可自由用于学习、二次开发及商业项目。
