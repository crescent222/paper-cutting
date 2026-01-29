
import React, { useState, useRef, useEffect, useCallback } from 'react';
import PaperCanvas, { PaperCanvasHandle } from './components/PaperCanvas';
import { PaperShape, FoldingPattern, ViewMode, Point, CutPath, Stencil } from './types';
import { generateTemplateIdea } from './services/gemini';

const App: React.FC = () => {
  const [color, setColor] = useState('#e62e2d');
  const [shape, setShape] = useState<PaperShape>(PaperShape.CIRCLE);
  const [folding, setFolding] = useState<FoldingPattern>(FoldingPattern.CIRCLE_8);
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.FOLDED);
  const [cuts, setCuts] = useState<CutPath[]>([]);
  const [history, setHistory] = useState<CutPath[][]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [aiIdea, setAiIdea] = useState<any>(null);
  
  // Stencil state
  const [stencil, setStencil] = useState<Stencil | null>(null);
  
  const canvasRef = useRef<PaperCanvasHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAddCut = (points: Point[]) => {
    const newCut: CutPath = { points, id: Date.now().toString() };
    setHistory(prev => [...prev, cuts]);
    setCuts(prev => [...prev, newCut]);
  };

  const handleAddBatchCuts = (paths: Point[][]) => {
    const newCuts: CutPath[] = paths.map((points, idx) => ({
      points,
      id: `${Date.now()}-${idx}`
    }));
    setHistory(prev => [...prev, cuts]);
    setCuts(prev => [...prev, ...newCuts]);
  };

  const handleUndo = useCallback(() => {
    if (history.length > 0) {
      const last = history[history.length - 1];
      setCuts(last);
      setHistory(prev => prev.slice(0, -1));
    }
  }, [history]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo]);

  const handleSaveImage = () => {
    if (canvasRef.current) {
      const dataUrl = canvasRef.current.exportExpandedImage();
      if (dataUrl) {
        const link = document.createElement('a');
        link.download = `jianzhi_art_${Date.now()}.png`;
        link.href = dataUrl;
        link.click();
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 120;
        const scale = maxDim / Math.max(img.width, img.height);
        setStencil({
          image: img,
          x: 230 + 60, 
          y: 230,
          scale: scale,
          rotation: 0
        });
        setViewMode(ViewMode.FOLDED);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const confirmStencilCut = () => {
    if (canvasRef.current && stencil) {
      canvasRef.current.applyStencilAsCut();
      setStencil(null);
    }
  };

  const askGemini = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    const result = await generateTemplateIdea(prompt);
    setAiIdea(result);
    setIsLoading(false);
  };

  const traditionalColors = [
    { name: 'Red', hex: '#e62e2d' },
    { name: 'Gold', hex: '#ffcc00' },
    { name: 'Crimson', hex: '#b31b1b' },
    { name: 'Vermilion', hex: '#ff4d00' },
    { name: 'Deep Purple', hex: '#6b1c6b' }
  ];

  const getFoldingOptions = () => {
    if (shape === PaperShape.RECTANGLE) return [FoldingPattern.NONE, FoldingPattern.RECT_2, FoldingPattern.RECT_4];
    if (shape === PaperShape.CIRCLE) return [FoldingPattern.NONE, FoldingPattern.CIRCLE_4, FoldingPattern.CIRCLE_6, FoldingPattern.CIRCLE_8];
    if (shape === PaperShape.HEXAGON) return [FoldingPattern.NONE, FoldingPattern.HEX_6];
    if (shape === PaperShape.PENTAGON) return [FoldingPattern.NONE, FoldingPattern.PENT_5];
    return [FoldingPattern.NONE];
  };

  return (
    <div className="h-screen flex flex-col md:flex-row bg-[#f5f2ed] text-[#333] overflow-hidden">
      <aside className="w-full md:w-64 bg-white border-r border-gray-100 p-4 flex flex-col z-50 shadow-sm overflow-y-auto shrink-0">
        <header className="mb-4">
          <h1 className="text-xl font-bold text-[#e62e2d] tracking-widest mb-0.5">纸上芳华</h1>
          <p className="text-[8px] text-gray-400 uppercase tracking-widest">Digital Jianzhi Art</p>
        </header>

        <section className="space-y-4 flex-1">
          <div>
            <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">纸张形状</label>
            <div className="grid grid-cols-2 gap-1">
              {Object.values(PaperShape).map(s => (
                <button
                  key={s}
                  onClick={() => { setShape(s); setCuts([]); setHistory([]); setFolding(s === PaperShape.RECTANGLE ? FoldingPattern.RECT_2 : (s === PaperShape.HEXAGON ? FoldingPattern.HEX_6 : (s === PaperShape.PENTAGON ? FoldingPattern.PENT_5 : FoldingPattern.CIRCLE_8))); setViewMode(ViewMode.FOLDED); }}
                  className={`py-1.5 text-[10px] font-bold border rounded transition-all ${shape === s ? 'bg-[#e62e2d] text-white border-[#e62e2d]' : 'bg-gray-50'}`}
                >
                  {s === PaperShape.RECTANGLE ? '长方形' : (s === PaperShape.CIRCLE ? '圆形' : (s === PaperShape.HEXAGON ? '六边形' : '五瓣花'))}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">折叠方式</label>
            <div className="grid grid-cols-2 gap-1">
              {getFoldingOptions().map(f => (
                <button
                  key={f}
                  onClick={() => { setFolding(f); setViewMode(ViewMode.FOLDED); }}
                  className={`py-1.5 text-[8px] font-bold border rounded transition-all ${folding === f ? 'bg-[#e62e2d] text-white border-[#e62e2d]' : 'bg-gray-50'}`}
                >
                  {f === FoldingPattern.NONE ? '不折叠' : '折叠'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">材质色彩</label>
            <div className="flex flex-wrap gap-1.5">
              {traditionalColors.map(c => (
                <button key={c.hex} onClick={() => setColor(c.hex)} className={`w-5 h-5 rounded-full border-2 transition-all ${color === c.hex ? 'border-[#e62e2d] scale-110 shadow-sm' : 'border-transparent'}`} style={{ backgroundColor: c.hex }} />
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-gray-50">
            <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1 block flex items-center gap-1">
              <span className="text-[#e62e2d]">🖼️</span> 图样提取
            </label>
            <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-1.5 bg-gray-50 border border-dashed border-gray-200 rounded text-[9px] font-bold hover:bg-gray-100 transition-colors"
            >
              上传照片生成剪纸
            </button>
          </div>

          <div className="pt-2 border-t border-gray-50">
            <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1 block flex items-center gap-1">
              <span className="text-[#e62e2d]">🏮</span> 图案灵感
            </label>
            <div className="flex gap-1">
              <input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="莲花, 兔子..." className="flex-1 px-2 py-1 text-[9px] border border-gray-100 rounded bg-gray-50 focus:outline-none" />
              <button onClick={askGemini} disabled={isLoading} className="px-2 bg-[#e62e2d] text-white text-[8px] rounded">
                {isLoading ? '...' : '咨询'}
              </button>
            </div>
            {aiIdea && (
              <div className="mt-1 p-2 bg-orange-50/30 rounded border border-orange-100/30 text-[8px] leading-tight">
                <p className="font-bold text-[#e62e2d] mb-0.5">{aiIdea.title}</p>
                <p className="text-gray-600 line-clamp-2">{aiIdea.meaning}</p>
              </div>
            )}
          </div>
        </section>

        <div className="pt-3 mt-auto space-y-1.5">
          <div className="flex gap-1">
            <button onClick={handleUndo} className="flex-1 py-1.5 text-[8px] font-bold border rounded hover:bg-gray-50 disabled:opacity-30" disabled={history.length === 0}>撤销</button>
            <button onClick={() => { setCuts([]); setHistory([]); }} className="flex-1 py-1.5 text-[8px] font-bold border rounded hover:bg-gray-50">清空</button>
          </div>
          <button onClick={handleSaveImage} className="w-full py-1.5 text-[9px] font-bold border border-gray-200 rounded hover:bg-gray-50 flex items-center justify-center gap-1">
            💾 保存展开图
          </button>
          <button onClick={() => setViewMode(viewMode === ViewMode.FOLDED ? ViewMode.EXPANDED : ViewMode.FOLDED)} className={`w-full py-2.5 rounded text-[10px] font-bold uppercase tracking-widest shadow-md transition-all ${viewMode === ViewMode.FOLDED ? 'bg-green-600 text-white' : 'bg-[#e62e2d] text-white'}`}>
            {viewMode === ViewMode.FOLDED ? '🏮 展开成品 🏮' : '✂️ 返回折叠 ✂️'}
          </button>
        </div>
      </aside>

      <main className="flex-1 relative bg-[#e0e0e0] overflow-hidden flex flex-col items-center justify-center min-h-0">
        <div className="w-full h-full flex items-center justify-center p-4">
           <PaperCanvas 
             ref={canvasRef} color={color} shape={shape} folding={folding} viewMode={viewMode} cuts={cuts} 
             onAddCut={handleAddCut} 
             onAddBatchCuts={handleAddBatchCuts}
             stencil={stencil} onUpdateStencil={(s) => setStencil(prev => prev ? { ...prev, ...s } : null)}
           />
        </div>

        {stencil && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-64 flex gap-4 z-50">
            <button onClick={confirmStencilCut} className="px-6 py-2 bg-green-600 text-white rounded-full text-sm font-bold shadow-lg hover:scale-105 transition-transform">确认生成剪裁</button>
            <button onClick={() => setStencil(null)} className="px-6 py-2 bg-gray-500 text-white rounded-full text-sm font-bold shadow-lg hover:scale-105 transition-transform">取消</button>
          </div>
        )}

        <div className="absolute top-4 right-4 bg-white/70 backdrop-blur-sm p-2 rounded shadow-sm border border-white/40 max-w-[120px] pointer-events-none">
          <p className="text-[8px] text-gray-400 font-bold mb-1 uppercase tracking-tighter flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${viewMode === ViewMode.FOLDED ? 'bg-[#e62e2d]' : 'bg-green-500'}`}></span>
            {stencil ? '图样定位中' : (viewMode === ViewMode.FOLDED ? '剪裁中' : '欣赏模式')}
          </p>
          <p className="text-[8px] text-gray-500 leading-tight">
            {stencil ? "双指缩放或拖拽。点击红色圆圈旋转。确认后提取轮廓。" : (viewMode === ViewMode.FOLDED ? "绘制闭合路径即可剪下。" : "观察对称之美。")}
          </p>
        </div>
        <div className="absolute bottom-2 left-4 pointer-events-none opacity-10">
           <h3 className="text-[8px] font-bold uppercase tracking-[0.6em] text-gray-500 italic">千刻不离 · 万剪不断</h3>
        </div>
      </main>
    </div>
  );
};

export default App;
