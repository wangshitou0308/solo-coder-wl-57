## 1. 架构设计

本系统采用纯前端架构，所有数据存储于浏览器本地，无需后端服务支持。核心采用分层架构设计，确保绘制性能与数据一致性。

```mermaid
graph TD
    subgraph "表现层"
        UI["React UI组件"]
        Canvas["Canvas渲染层"]
    end
    
    subgraph "状态管理层"
        Store["Zustand 全局状态"]
        Undo["撤销重做管理器"]
    end
    
    subgraph "业务逻辑层"
        CanvasEngine["画布引擎"]
        PaintTools["绘制工具集"]
        AnimationEngine["动画引擎"]
        ExportEngine["导出引擎"]
    end
    
    subgraph "数据层"
        IndexedDB["IndexedDB 项目存储"]
        PaletteDB["调色板数据库"]
    end
    
    UI --> Store
    Store --> CanvasEngine
    CanvasEngine --> PaintTools
    CanvasEngine --> AnimationEngine
    AnimationEngine --> ExportEngine
    Store --> Undo
    Store --> IndexedDB
    Store --> PaletteDB
    CanvasEngine --> Canvas
```

## 2. 技术描述

### 2.1 核心技术栈

| 层级 | 技术选型 | 版本 | 用途说明 |
|------|----------|------|----------|
| 前端框架 | React | 18.x | 组件化UI开发 |
| 语言 | TypeScript | 5.x | 类型安全保障 |
| 构建工具 | Vite | 5.x | 快速开发构建 |
| 样式方案 | Tailwind CSS | 3.x | 原子化样式 |
| 状态管理 | Zustand | 4.x | 轻量全局状态 |
| 图标库 | 自定义SVG | - | 像素风格图标 |
| 导出库 | gif.js | 0.2.0 | GIF动图导出 |
| 量化算法 | 自定义实现 | - | 中位切分/八叉树颜色量化 |
| 数据库 | IndexedDB | 原生 | 本地项目持久化 |
| 库封装 | idb | 7.x | IndexedDB Promise封装 |

### 2.2 初始化方案

使用 Vite 官方 React + TypeScript 模板初始化：
```bash
npm create vite@latest pixel-studio -- --template react-ts
```

## 3. 核心模块设计

### 3.1 画布引擎模块

**文件位置**：`src/engine/CanvasEngine.ts`

核心职责：
- 管理多层Canvas叠加渲染（背景层、网格层、图层栈、洋葱皮层、预览层）
- 实现像素级坐标转换与缩放变换（使用CSS `image-rendering: pixelated` 保持锯齿边缘）
- 离屏Canvas缓存静态图层，仅重绘活动层与洋葱皮叠加
- 维护像素数据的ImageData缓冲区，支持快速读写

关键类：
```typescript
class CanvasEngine {
  constructor(canvas: HTMLCanvasElement, width: number, height: number)
  setZoom(zoom: number): void
  pan(offsetX: number, offsetY: number): void
  getPixelAt(x: number, y: number): RGBA
  setPixelAt(x: number, y: number, color: RGBA, layerId: string): void
  render(): void
  getImageData(layerId?: string): ImageData
}
```

### 3.2 绘制工具模块

**文件位置**：`src/tools/`

工具基类与实现：
- `BaseTool.ts` - 抽象工具基类，定义生命周期
- `PencilTool.ts` - 铅笔工具，支持自定义笔刷与抖动
- `EraserTool.ts` - 橡皮擦工具
- `FillTool.ts` - 油漆桶，基于扫描线填充算法
- `EyedropperTool.ts` - 取色器
- `MarqueeTool.ts` - 选框工具，支持矩形/椭圆选择

笔刷系统设计：
```typescript
interface Brush {
  size: number
  shape: 'square' | 'circle' | 'custom'
  jitter: number
  pattern?: number[][]
}
```

对称绘制实现：
```typescript
type SymmetryMode = 'none' | 'horizontal' | 'vertical' | 'quadrant'

function getSymmetryPoints(
  x: number, y: number, 
  centerX: number, centerY: number,
  mode: SymmetryMode
): Array<{x: number, y: number}>
```

### 3.3 帧动画引擎

**文件位置**：`src/engine/AnimationEngine.ts`

时间轴数据结构：
```typescript
interface Frame {
  id: string
  duration: number
  layers: Layer[]
  thumbnail: ImageData
}

interface Layer {
  id: string
  name: string
  visible: boolean
  locked: boolean
  opacity: number
  blendMode: GlobalCompositeOperation
  pixels: ImageData
}
```

洋葱皮渲染：
```typescript
interface OnionSkinConfig {
  enabled: boolean
  prevFrames: number
  nextFrames: number
  opacity: number
  colorTint: boolean
}
```

### 3.4 颜色管理模块

**文件位置**：`src/utils/color.ts`

内置调色板：
- NES (54色)
- GameBoy (4色)
- PICO-8 (16色)
- CGA (16色)
- 自定义调色板支持

颜色格式转换：
```typescript
function hexToRgba(hex: string): RGBA
function rgbaToHsla(r: number, g: number, b: number, a: number): HSLA
function hslaToRgba(h: number, s: number, l: number, a: number): RGBA
```

### 3.5 导出引擎

**文件位置**：`src/engine/ExportEngine.ts`

支持格式：
1. **PNG序列** - 逐帧导出透明PNG
2. **GIF** - 使用中位切分或八叉树量化算法优化调色板，支持透明度
3. **APNG** - 高质量动画PNG导出
4. **Sprite Sheet** - 精灵表，支持行列配置与帧间距

颜色量化算法：
- 中位切分算法 (Median Cut) - 用于GIF调色板优化
- 八叉树量化 (Octree Quantization) - 高质量颜色缩减
- 支持透明度保留与抖动处理

### 3.6 撤销重做系统

**文件位置**：`src/utils/UndoManager.ts`

设计特点：
- 按像素操作粒度记录，每次绘制操作生成一个快照
- 大面积填充操作采用差异快照压缩，仅存储变更区域
- 对称绘制操作合并为单一历史记录
- 最大历史记录数可配置，默认50步

```typescript
interface HistoryAction {
  type: 'pixel' | 'fill' | 'layer' | 'frame'
  layerId: string
  frameId: string
  previousData: DiffPatch
  newData: DiffPatch
}

class UndoManager {
  push(action: HistoryAction): void
  undo(): HistoryAction | null
  redo(): HistoryAction | null
  canUndo(): boolean
  canRedo(): boolean
}
```

## 4. 路由定义

| 路由 | 页面 | 组件 | 说明 |
|------|------|------|------|
| `/` | 项目启动页 | `ProjectListPage` | 项目列表、新建/导入入口 |
| `/project/:id` | 主工作区 | `WorkspacePage` | 核心创作界面 |
| `*` | 404页面 | `NotFoundPage` | 路由回退 |

## 5. 状态管理设计

使用Zustand创建多个状态切片：

```typescript
// src/store/useProjectStore.ts
interface ProjectState {
  projects: Project[]
  currentProjectId: string | null
  createProject: (config: ProjectConfig) => Project
  deleteProject: (id: string) => void
  saveProject: (id: string) => Promise<void>
  loadProject: (id: string) => Promise<void>
}

// src/store/useCanvasStore.ts
interface CanvasState {
  width: number
  height: number
  zoom: number
  panX: number
  panY: number
  showGrid: boolean
  currentTool: ToolType
  currentColor: RGBA
  brush: Brush
  symmetryMode: SymmetryMode
}

// src/store/useAnimationStore.ts
interface AnimationState {
  frames: Frame[]
  currentFrameIndex: number
  isPlaying: boolean
  fps: number
  onionSkin: OnionSkinConfig
  addFrame: (afterIndex?: number) => void
  deleteFrame: (index: number) => void
  duplicateFrame: (index: number) => void
  setFrameDuration: (index: number, duration: number) => void
  reverseFrames: (startIndex: number, endIndex: number) => void
}

// src/store/useLayerStore.ts
interface LayerState {
  layers: Layer[]
  currentLayerId: string | null
  addLayer: () => void
  deleteLayer: (id: string) => void
  reorderLayer: (fromIndex: number, toIndex: number) => void
  mergeLayers: (sourceId: string, targetId: string) => void
  setLayerOpacity: (id: string, opacity: number) => void
  setLayerBlendMode: (id: string, mode: GlobalCompositeOperation) => void
  setLayerLocked: (id: string, locked: boolean) => void
  setLayerVisible: (id: string, visible: boolean) => void
  applyToAllFrames: (layerChange: LayerChange) => void
}
```

## 6. 数据模型

### 6.1 IndexedDB 存储结构

```mermaid
erDiagram
    PROJECT ||--o{ FRAME : contains
    PROJECT ||--o{ PALETTE : has
    FRAME ||--o{ LAYER : contains
    LAYER ||--|| PIXEL_DATA : has
    
    PROJECT {
        string id PK
        string name
        number width
        number height
        string thumbnail
        number createdAt
        number updatedAt
        string activePaletteId
    }
    
    FRAME {
        string id PK
        string projectId FK
        number index
        number duration
        string thumbnail
    }
    
    LAYER {
        string id PK
        string frameId FK
        string name
        boolean visible
        boolean locked
        number opacity
        string blendMode
        number order
    }
    
    PIXEL_DATA {
        string layerId PK
        Uint8ClampedArray data
        number width
        number height
    }
    
    PALETTE {
        string id PK
        string name
        string type
        string[] colors
        boolean isBuiltIn
    }
```

### 6.2 数据压缩策略

- 像素数据使用 `Uint8ClampedArray` 原始存储，不额外压缩以保证读取性能
- 项目缩略图使用 `toDataURL('image/png', 0.8)` 压缩存储
- 撤销栈的差异快照使用 RLE (Run-Length Encoding) 压缩连续相同像素

### 6.3 自动保存机制

- 使用防抖函数包装保存操作，延迟500ms后触发
- 保存前进行数据完整性校验
- 保存失败时保留本地缓存并提示用户
- 每10分钟强制全量保存一次

## 7. 性能优化策略

### 7.1 画布渲染优化

1. **分层Canvas**：使用5层Canvas叠加
   - 背景层：棋盘格透明背景，预渲染缓存
   - 网格层：像素网格线，缩放变更时重绘
   - 图层栈：离屏Canvas缓存每个静态图层
   - 洋葱皮层：单独渲染前后帧叠加
   - 预览层：绘制当前笔触实时预览

2. **局部重绘**：仅重绘变更区域的bounding box

3. **requestAnimationFrame**：所有绘制操作进入渲染队列，避免频繁重绘

### 7.2 内存优化

1. **图层缓存**：不可见图层释放Canvas资源，仅保留ImageData
2. **撤销栈压缩**：填充操作使用差异快照，而非完整ImageData拷贝
3. **缩略图复用**：帧缩略图延迟生成，仅在时间轴可见时创建
4. **ImageData池**：复用ImageData对象，减少GC压力

### 7.3 大画布处理

- 画布尺寸 ≥ 64×64 时自动启用离屏缓存
- 笔刷尺寸 > 4px 时使用 Bresenham 直线算法优化描边
- 油漆桶填充使用扫描线算法，避免递归栈溢出

## 8. 目录结构

```
src/
├── components/          # React UI组件
│   ├── layout/         # 布局组件
│   ├── toolbar/        # 工具栏组件
│   ├── canvas/         # 画布相关组件
│   ├── layers/         # 图层面板组件
│   ├── timeline/       # 时间轴组件
│   ├── color/          # 颜色面板组件
│   ├── dialogs/        # 对话框组件
│   └── ui/             # 通用UI组件
├── engine/             # 核心引擎
│   ├── CanvasEngine.ts
│   ├── AnimationEngine.ts
│   └── ExportEngine.ts
├── tools/              # 绘制工具实现
│   ├── BaseTool.ts
│   ├── PencilTool.ts
│   ├── EraserTool.ts
│   ├── FillTool.ts
│   ├── EyedropperTool.ts
│   └── MarqueeTool.ts
├── store/              # Zustand状态管理
│   ├── useProjectStore.ts
│   ├── useCanvasStore.ts
│   ├── useAnimationStore.ts
│   └── useLayerStore.ts
├── utils/              # 工具函数
│   ├── color.ts
│   ├── UndoManager.ts
│   ├── db.ts          # IndexedDB封装
│   ├── quantize.ts    # 颜色量化算法
│   └── symmetry.ts
├── data/               # 静态数据
│   └── palettes/       # 内置调色板
├── types/              # TypeScript类型定义
│   └── index.ts
├── hooks/              # 自定义Hooks
│   ├── useCanvas.ts
│   ├── useKeyboard.ts
│   └── useAutoSave.ts
├── App.tsx
├── main.tsx
└── index.css
```

## 9. 关键算法说明

### 9.1 扫描线填充算法 (油漆桶)

```
1. 找到种子点的目标颜色
2. 初始化扫描线栈，压入种子点
3. 弹出扫描线区间，向左向右填充至边界
4. 检查上下相邻扫描线，找到新的填充区间压入栈
5. 重复直到栈为空
```

### 9.2 中位切分颜色量化

```
1. 将所有像素颜色放入一个箱子
2. 递归分裂箱子：
   a. 找到颜色范围最大的通道
   b. 按该通道排序
   c. 从中位切分为两个箱子
3. 直到箱子数等于目标调色板大小
4. 每个箱子的平均颜色即为调色板颜色
```

### 9.3 抖动描边算法

```
对于笔刷路径上的每个点：
1. 根据jitter参数生成随机偏移量
2. 偏移量范围 = jitter * brushSize
3. 在偏移后的位置绘制笔刷图案
4. 使用Bresenham算法确保路径连续
```
