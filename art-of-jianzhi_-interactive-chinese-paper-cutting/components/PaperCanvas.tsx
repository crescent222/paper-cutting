
import React, { useRef, useEffect, useState, useMemo, useImperativeHandle, forwardRef } from 'react';
import { PaperShape, FoldingPattern, ViewMode, Point, CutPath, Stencil } from '../types';

interface PaperCanvasProps {
  color: string;
  shape: PaperShape;
  folding: FoldingPattern;
  viewMode: ViewMode;
  cuts: CutPath[];
  onAddCut: (path: Point[]) => void;
  onAddBatchCuts: (paths: Point[][]) => void;
  stencil: Stencil | null;
  onUpdateStencil: (s: Partial<Stencil>) => void;
}

export interface PaperCanvasHandle {
  exportExpandedImage: () => string | null;
  applyStencilAsCut: () => void;
}

const PaperCanvas = forwardRef<PaperCanvasHandle, PaperCanvasProps>(({ color, shape, folding, viewMode, cuts, onAddCut, onAddBatchCuts, stencil, onUpdateStencil }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [currentPath, setCurrentPath] = useState<Point[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isDraggingStencil, setIsDraggingStencil] = useState(false);
  const [isResizingStencil, setIsResizingStencil] = useState(false);
  const [isRotatingStencil, setIsRotatingStencil] = useState(false);
  const [dragOffset, setDragOffset] = useState<Point>({ x: 0, y: 0 });

  const CANVAS_SIZE = 460;
  const HANDLE_SIZE = 12;

  const paperBounds = useMemo(() => {
    const margin = 30; 
    const size = CANVAS_SIZE - margin * 2;
    const center = CANVAS_SIZE / 2;
    return { size, center, margin };
  }, [CANVAS_SIZE]);

  const getCanvasCoordinates = (clientX: number, clientY: number): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / CANVAS_SIZE;
    const scaleY = rect.height / CANVAS_SIZE;
    return { x: (clientX - rect.left) / scaleX, y: (clientY - rect.top) / scaleY };
  };

  const drawSmoothPath = (ctx: CanvasRenderingContext2D | Path2D, points: Point[], closePath: boolean = true) => {
    if (points.length < 2) return;
    ctx.moveTo(points[0].x, points[0].y);
    if (points.length === 2) {
      ctx.lineTo(points[1].x, points[1].y);
    } else {
      for (let i = 1; i < points.length - 1; i++) {
        const xc = (points[i].x + points[i + 1].x) / 2;
        const yc = (points[i].y + points[i + 1].y) / 2;
        if ('quadraticCurveTo' in ctx) (ctx as CanvasRenderingContext2D).quadraticCurveTo(points[i].x, points[i].y, xc, yc);
        else (ctx as Path2D).quadraticCurveTo(points[i].x, points[i].y, xc, yc);
      }
      ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    }
    if (closePath) ctx.closePath();
  };

  const getFoldWedge = (ctx: CanvasRenderingContext2D | Path2D) => {
    const { center, size } = paperBounds;
    if ('beginPath' in ctx) (ctx as CanvasRenderingContext2D).beginPath();
    
    if (shape === PaperShape.RECTANGLE) {
      if (folding === FoldingPattern.RECT_2) ctx.rect(center, center - size / 2, size / 2, size);
      else if (folding === FoldingPattern.RECT_4) ctx.rect(center, center - size / 2, size / 2, size / 2);
      else ctx.rect(center - size / 2, center - size / 2, size, size);
    } else if (shape === PaperShape.CIRCLE) {
      let angle = Math.PI * 2;
      if (folding === FoldingPattern.CIRCLE_4) angle = Math.PI / 2;
      if (folding === FoldingPattern.CIRCLE_6) angle = Math.PI / 3;
      if (folding === FoldingPattern.CIRCLE_8) angle = Math.PI / 4;
      if (folding === FoldingPattern.NONE) ctx.arc(center, center, size / 2, 0, Math.PI * 2);
      else { ctx.moveTo(center, center); ctx.arc(center, center, size / 2, -angle / 2, angle / 2); ctx.closePath(); }
    } else if (shape === PaperShape.HEXAGON) {
      if (folding === FoldingPattern.HEX_6) {
        ctx.moveTo(center, center);
        const angle = Math.PI / 3;
        ctx.lineTo(center + Math.cos(-angle/2) * size/2, center + Math.sin(-angle/2) * size/2);
        ctx.lineTo(center + size/2, center);
        ctx.lineTo(center + Math.cos(angle/2) * size/2, center + Math.sin(angle/2) * size/2);
        ctx.closePath();
      } else { drawPaperBase(ctx); }
    } else if (shape === PaperShape.PENTAGON) {
      if (folding === FoldingPattern.PENT_5) {
        ctx.moveTo(center, center);
        const angleStep = (Math.PI * 2) / 5;
        for (let a = -angleStep/2; a <= angleStep/2; a += 0.02) {
          const r = (size / 2) * (0.72 + 0.28 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.6));
          ctx.lineTo(center + Math.cos(a) * r, center + Math.sin(a) * r);
        }
        ctx.closePath();
      } else { drawPaperBase(ctx); }
    }
    return ctx;
  };

  const drawPaperBase = (ctx: CanvasRenderingContext2D | Path2D) => {
    const { center, size } = paperBounds;
    if ('beginPath' in ctx) (ctx as CanvasRenderingContext2D).beginPath();
    if (shape === PaperShape.RECTANGLE) ctx.rect(center - size / 2, center - size / 2, size, size);
    else if (shape === PaperShape.CIRCLE) ctx.arc(center, center, size / 2, 0, Math.PI * 2);
    else if (shape === PaperShape.HEXAGON) {
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        ctx.lineTo(center + Math.cos(angle) * (size / 2), center + Math.sin(angle) * (size / 2));
      }
      ctx.closePath();
    } else if (shape === PaperShape.PENTAGON) {
      for (let i = 0; i <= 360; i++) {
        const angle = (i * Math.PI) / 180;
        const r = (size / 2) * (0.72 + 0.28 * Math.pow(Math.abs(Math.cos(2.5 * angle)), 0.6));
        ctx.lineTo(center + Math.cos(angle) * r, center + Math.sin(angle) * r);
      }
      ctx.closePath();
    }
  };

  const applySymmetry = (ctx: CanvasRenderingContext2D, targetViewMode: ViewMode, drawFn: () => void) => {
    const { center } = paperBounds;
    if (targetViewMode === ViewMode.FOLDED || folding === FoldingPattern.NONE) {
      drawFn(); return;
    }
    ctx.save();
    if (shape === PaperShape.RECTANGLE) {
      if (folding === FoldingPattern.RECT_2) {
        drawFn(); ctx.translate(center * 2, 0); ctx.scale(-1, 1); drawFn();
      } else if (folding === FoldingPattern.RECT_4) {
        for (let x = 0; x < 2; x++) {
          for (let y = 0; y < 2; y++) {
            ctx.save(); ctx.translate(center, center); ctx.scale(x === 0 ? 1 : -1, y === 0 ? 1 : -1); ctx.translate(-center, -center); drawFn(); ctx.restore();
          }
        }
      }
    } else {
      let count = 1;
      if (folding === FoldingPattern.CIRCLE_4) count = 4;
      else if (folding === FoldingPattern.CIRCLE_6 || folding === FoldingPattern.HEX_6) count = 6;
      else if (folding === FoldingPattern.CIRCLE_8) count = 8;
      else if (folding === FoldingPattern.PENT_5) count = 5;
      for (let i = 0; i < count; i++) {
        ctx.save(); ctx.translate(center, center); ctx.rotate((Math.PI * 2 / count) * i); ctx.translate(-center, -center); drawFn(); ctx.restore();
      }
    }
    ctx.restore();
  };

  const renderScene = (ctx: CanvasRenderingContext2D, targetViewMode: ViewMode, isExport: boolean = false) => {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.save();
    ctx.shadowBlur = 15; ctx.shadowColor = 'rgba(0,0,0,0.12)'; ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'white'; 
    if (targetViewMode === ViewMode.FOLDED) getFoldWedge(ctx); else drawPaperBase(ctx);
    ctx.fill();
    ctx.restore();

    ctx.save();
    if (targetViewMode === ViewMode.FOLDED) {
      const clipPath = new Path2D(); getFoldWedge(clipPath); ctx.clip(clipPath);
    }
    ctx.fillStyle = color;
    drawPaperBase(ctx);
    ctx.fill();

    ctx.globalCompositeOperation = 'destination-out';
    applySymmetry(ctx, targetViewMode, () => {
      cuts.forEach(cut => {
        if (cut.points.length < 2) return;
        ctx.beginPath(); drawSmoothPath(ctx, cut.points, true); ctx.fill();
      });
    });
    ctx.restore();

    if (!isExport && stencil && targetViewMode === ViewMode.FOLDED) {
      const sw = stencil.image.width * stencil.scale;
      const sh = stencil.image.height * stencil.scale;
      ctx.save();
      const clipPath = new Path2D(); getFoldWedge(clipPath); ctx.clip(clipPath);
      
      // Transform stencil
      ctx.translate(stencil.x, stencil.y);
      ctx.rotate(stencil.rotation);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(stencil.image, -sw / 2, -sh / 2, sw, sh);
      ctx.restore();

      // Draw bounding box and handles
      ctx.save();
      ctx.translate(stencil.x, stencil.y);
      ctx.rotate(stencil.rotation);
      ctx.setLineDash([5, 5]); ctx.strokeStyle = '#e62e2d'; ctx.lineWidth = 1;
      ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
      
      // Scale Handle (Bottom Right)
      ctx.setLineDash([]); ctx.fillStyle = 'white'; ctx.strokeStyle = '#e62e2d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sw / 2, sh / 2, HANDLE_SIZE / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      
      // Rotation Handle (Top Center)
      ctx.fillStyle = '#e62e2d';
      ctx.beginPath(); ctx.arc(0, -sh / 2 - 20, HANDLE_SIZE / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -sh / 2); ctx.lineTo(0, -sh / 2 - 20); ctx.stroke();
      ctx.restore();
    }

    if (!isExport && isDrawing && currentPath.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); drawSmoothPath(ctx, currentPath, false); ctx.stroke();
      if (currentPath.length > 2) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(currentPath[currentPath.length-1].x, currentPath[currentPath.length-1].y);
        ctx.lineTo(currentPath[0].x, currentPath[0].y); ctx.stroke();
      }
      ctx.restore();
    }

    if (!isExport && targetViewMode === ViewMode.EXPANDED && folding !== FoldingPattern.NONE) {
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(0,0,0,0.04)'; ctx.lineWidth = 1;
      const { center, size } = paperBounds;
      applySymmetry(ctx, ViewMode.EXPANDED, () => {
        ctx.beginPath(); ctx.moveTo(center, center); ctx.lineTo(center + size/2, center); ctx.stroke();
      });
      ctx.restore();
    }
  };

  useImperativeHandle(ref, () => {
    const traceUltraRefinedContour = (mask: Uint8Array, w: number, h: number, sx: number, sy: number, visited: Uint8Array) => {
        const points: Point[] = [];
        let cx = sx;
        let cy = sy;
        const neighbors: [number, number][] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
        const getVal = (x: number, y: number) => (x < 0 || x >= w || y < 0 || y >= h) ? 0 : mask[y * w + x];
        const target = getVal(sx, sy);
        let backX = sx - 1;
        let backY = sy;
        let iter = 0;
        const maxIter = w * h * 3;

        while (iter < maxIter) {
            let tx = 0, ty = 0, count = 0;
            const kernelSize = 1;
            for (let dy = -kernelSize; dy <= kernelSize; dy++) {
                for (let dx = -kernelSize; dx <= kernelSize; dx++) {
                    if (getVal(cx + dx, cy + dy) === target) {
                        tx += dx; ty += dy; count++;
                    }
                }
            }
            const subX = cx + (tx / count) * 0.28;
            const subY = cy + (ty / count) * 0.28;
            points.push({ x: subX, y: subY });
            
            visited[cy * w + cx] = 1;

            let startAngle = 0;
            for (let i = 0; i < 8; i++) {
                if (cx + neighbors[i]![0] === backX && cy + neighbors[i]![1] === backY) {
                    startAngle = i; break;
                }
            }

            let found = false;
            for (let i = 1; i <= 8; i++) {
                const idx = (startAngle + i) % 8;
                const nx = cx + neighbors[idx]![0];
                const ny = cy + neighbors[idx]![1];
                if (getVal(nx, ny) === target) {
                    backX = cx + neighbors[(idx + 7) % 8]![0];
                    backY = cy + neighbors[(idx + 7) % 8]![1];
                    cx = nx; cy = ny; found = true; break;
                }
            }
            if (!found || (cx === sx && cy === sy)) break;
            iter++;
        }
        if (points.length < 5) return null;
        const simplified: Point[] = [points[0]!];
        for (let i = 1; i < points.length - 1; i++) {
            const prev = simplified[simplified.length - 1]!;
            const curr = points[i]!;
            const next = points[i+1]!;
            const v1 = { x: curr.x - prev.x, y: curr.y - prev.y };
            const v2 = { x: next.x - curr.x, y: next.y - curr.y };
            const len1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
            const len2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);
            const dot = (v1.x * v2.x + v1.y * v2.y) / (len1 * len2 || 1);
            if (dot < 0.999 || len1 > 2.0) {
              simplified.push(curr);
            }
        }
        simplified.push(points[points.length-1]!);
        return simplified;
    };

    const applyStencilAsCut = () => {
      if (!stencil) return;
      const sw = Math.floor(stencil.image.width * stencil.scale);
      const sh = Math.floor(stencil.image.height * stencil.scale);
      if (sw < 4 || sh < 4) return;

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = sw; tempCanvas.height = sh;
      const tctx = tempCanvas.getContext('2d', { willReadFrequently: true });
      if (!tctx) return;
      tctx.drawImage(stencil.image, 0, 0, sw, sh);
      const pixels = tctx.getImageData(0, 0, sw, sh).data;
      
      const lumMap = new Float32Array(sw * sh);
      for (let i = 0; i < sw * sh; i++) {
        const idx = i * 4;
        lumMap[i] = (pixels[idx]! * 0.299 + pixels[idx+1]! * 0.587 + pixels[idx+2]! * 0.114);
      }

      const mask = new Uint8Array(sw * sh);
      const radius = 2; 
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          let sum = 0, count = 0;
          for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
              const nx = x + dx, ny = y + dy;
              if (nx >= 0 && nx < sw && ny >= 0 && ny < sh) {
                sum += lumMap[ny * sw + nx]!;
                count++;
              }
            }
          }
          const localAvg = sum / count;
          const idx = y * sw + x;
          const alpha = pixels[idx * 4 + 3]!;
          mask[idx] = (alpha > 70 && (lumMap[idx]! < localAvg * 0.92 || lumMap[idx]! < 170)) ? 1 : 0;
        }
      }

      const visited = new Uint8Array(sw * sh);
      const cosR = Math.cos(stencil.rotation);
      const sinR = Math.sin(stencil.rotation);
      const batch: Point[][] = [];

      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const idx = y * sw + x;
          const val = mask[idx];
          const prevX = x > 0 ? mask[idx - 1] : 0;
          if (val !== prevX && visited[idx] === 0) {
            const contour = traceUltraRefinedContour(mask, sw, sh, x, y, visited);
            if (contour && contour.length > 5) {
              const worldPoints = contour.map(p => {
                const cx = p.x - sw / 2;
                const cy = p.y - sh / 2;
                const rx = cx * cosR - cy * sinR;
                const ry = cx * sinR + cy * cosR;
                return { x: rx + stencil.x, y: ry + stencil.y };
              });
              batch.push(worldPoints);
            }
          }
        }
      }
      if (batch.length > 0) {
        onAddBatchCuts(batch);
      }
    };

    return {
      exportExpandedImage: () => {
        const offscreen = document.createElement('canvas');
        offscreen.width = CANVAS_SIZE; offscreen.height = CANVAS_SIZE;
        const octx = offscreen.getContext('2d');
        if (!octx) return null;
        renderScene(octx, ViewMode.EXPANDED, true);
        return offscreen.toDataURL('image/png');
      },
      applyStencilAsCut
    };
  }, [stencil, color, shape, folding, cuts, onAddCut, onAddBatchCuts, paperBounds]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (viewMode === ViewMode.EXPANDED) return;
    const pos = getCanvasCoordinates(e.clientX, e.clientY);
    if (stencil) {
      const sw = stencil.image.width * stencil.scale;
      const sh = stencil.image.height * stencil.scale;
      const cosR = Math.cos(stencil.rotation);
      const sinR = Math.sin(stencil.rotation);

      const rotRelX = 0;
      const rotRelY = -sh / 2 - 20;
      const rotWorldX = rotRelX * cosR - rotRelY * sinR + stencil.x;
      const rotWorldY = rotRelX * sinR + rotRelY * cosR + stencil.y;
      if (Math.hypot(pos.x - rotWorldX, pos.y - rotWorldY) <= HANDLE_SIZE) {
        setIsRotatingStencil(true); return;
      }

      const scaleRelX = sw / 2;
      const scaleRelY = sh / 2;
      const scaleWorldX = scaleRelX * cosR - scaleRelY * sinR + stencil.x;
      const scaleWorldY = scaleRelX * sinR + scaleRelY * cosR + stencil.y;
      if (Math.hypot(pos.x - scaleWorldX, pos.y - scaleWorldY) <= HANDLE_SIZE) {
        setIsResizingStencil(true); return;
      }

      const dx = pos.x - stencil.x;
      const dy = pos.y - stencil.y;
      const localX = dx * cosR + dy * sinR;
      const localY = -dx * sinR + dy * cosR;
      if (localX >= -sw / 2 && localX <= sw / 2 && localY >= -sh / 2 && localY <= sh / 2) {
        setIsDraggingStencil(true);
        setDragOffset({ x: pos.x - stencil.x, y: pos.y - stencil.y });
        return;
      }
    }
    setIsDrawing(true); setCurrentPath([pos]);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const pos = getCanvasCoordinates(e.clientX, e.clientY);
    if (isRotatingStencil && stencil) {
      const angle = Math.atan2(pos.y - stencil.y, pos.x - stencil.x);
      onUpdateStencil({ rotation: angle + Math.PI / 2 });
      return;
    }
    if (isResizingStencil && stencil) {
      const dist = Math.hypot(pos.x - stencil.x, pos.y - stencil.y);
      const originalDiagonal = Math.hypot(stencil.image.width / 2, stencil.image.height / 2);
      onUpdateStencil({ scale: Math.max(0.05, dist / originalDiagonal) });
      return;
    }
    if (isDraggingStencil && stencil) {
      onUpdateStencil({ x: pos.x - dragOffset.x, y: pos.y - dragOffset.y }); return;
    }
    if (isDrawing) {
      const last = currentPath[currentPath.length - 1];
      if (last && Math.hypot(pos.x - last.x, pos.y - last.y) > 1.2) setCurrentPath(prev => [...prev, pos]);
    }
  };

  const handlePointerUp = () => {
    setIsDraggingStencil(false);
    setIsResizingStencil(false);
    setIsRotatingStencil(false);
    if (isDrawing && currentPath.length > 2) onAddCut(currentPath);
    setIsDrawing(false); setCurrentPath([]);
  };

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) renderScene(ctx, viewMode);
  }, [color, shape, folding, viewMode, cuts, currentPath, isDrawing, paperBounds, stencil]);

  const getCursorStyle = () => {
    if (viewMode === ViewMode.EXPANDED) return 'cursor-default';
    if (isRotatingStencil) return 'cursor-crosshair';
    if (isResizingStencil) return 'cursor-nwse-resize';
    if (isDraggingStencil) return 'cursor-grabbing';
    if (stencil) return 'cursor-move';
    return 'cursor-crosshair';
  };

  return (
    <div className="relative flex flex-col items-center justify-center p-1">
      <div className="relative shadow-2xl rounded-sm overflow-hidden bg-[#f0f0f0]" style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}>
        <canvas
          ref={canvasRef} width={CANVAS_SIZE} height={CANVAS_SIZE}
          onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}
          className={`touch-none ${getCursorStyle()}`}
        />
        <div className="absolute inset-0 texture-overlay opacity-10 pointer-events-none mix-blend-multiply"></div>
      </div>
    </div>
  );
});

export default PaperCanvas;
